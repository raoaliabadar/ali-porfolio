import gsap from "gsap";
import portraitDots from "./portrait-dots.json";
import { createField, drawDots, HEIGHT as ART_H, INTRO_SECONDS, WIDTH as ART_W, type DotGrid as FieldGrid } from "./particles";

/**
 * THE DOT REEL ENGINE.
 *
 * One master GSAP timeline (paused) holds every scene. A ticker moves its playhead: autoplay
 * advances it in real time; wheel / swipe / arrow keys scrub the same playhead forward and back,
 * and autoplay resumes after 3 s of no input.
 *
 * The dot is one element for the whole reel. Its state (D) is written only by timeline tweens on
 * proxy objects whose value at progress 0 and 1 is the dot's state before and after, so scrubbing
 * in either direction always lands in the right place. Canvas effects (sand, bursts, the dot
 * grid, the portrait, the paper plane) are drawn every frame from proxy values in the same way.
 *
 * All positions are measured from the real letters (getBoundingClientRect + canvas font metrics)
 * and rebuilt on resize and after fonts load.
 */

type Pt = { x: number; y: number };
type Anchor = Pt & { s: number; fs: number };
type DotState = { x: number; y: number; size: number };

const ACCENT = "#fb3a20";
const PAPER = "#f5f5f5";
const LIGHT = "#f0eeea";
const DARK = "#0a0a0a";
/**
 * Ali's halftone portrait: one byte per dot on a staggered grid, in a 720 × 768 artboard
 * (from his halftone-portrait-nextjs project). "balanced" has 28,667 dots, "bold" 14,241.
 */
const ART = { w: 720, h: 768, eyeX: 320.45, eyeY: 224.8 };
/** The part of the artboard shown: the empty band above the hair is cut off. */
const CROP = { x: 0, y: 58, w: 720, h: 710 };
const PORTRAIT_AR = CROP.w / CROP.h;
type DotGrid = { step: number; columns: number; rows: number; originRow: number; originCol: number; radii: string };
/** Decode a grid into artboard positions and radii (zero bytes are skipped). */
const decodeDots = (g: DotGrid) => {
  const sizes = atob(g.radii);
  const vstep = (g.step * Math.sqrt(3)) / 2;
  const maxR = g.step * 0.477;
  const xs: number[] = [], ys: number[] = [], rs: number[] = [];
  for (let row = 0; row < g.rows; row++) {
    const y = ART.eyeY + (row - g.originRow) * vstep;
    const stagger = ((row - g.originRow) % 2) / 2;
    for (let col = 0; col < g.columns; col++) {
      const v = sizes.charCodeAt(row * g.columns + col);
      if (!v) continue;
      xs.push(ART.eyeX + (col - g.originCol + stagger) * g.step);
      ys.push(y);
      rs.push((maxR * v) / 255);
    }
  }
  return { xs: Float32Array.from(xs), ys: Float32Array.from(ys), rs: Float32Array.from(rs) };
};

const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const hash = (n: number) => {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
};

export function startReel(root: HTMLElement): () => void {
  const q = <T extends Element = HTMLElement>(s: string, r: ParentNode = root) => r.querySelector(s) as T;
  const qa = <T extends Element = HTMLElement>(s: string, r: ParentNode = root) => Array.from(r.querySelectorAll(s)) as T[];

  /* ------------------------------------------------------------ split letters */
  const mk = (cls: string, text?: string) => {
    const s = document.createElement("span");
    s.className = cls;
    if (text !== undefined) s.textContent = text;
    return s;
  };
  /** Letters go in .c spans; each word (with its full stop) in one .w mask. */
  const splitInto = (node: Node) => {
    for (const k of Array.from(node.childNodes)) {
      const p = k.previousSibling;
      const prevW = p instanceof HTMLElement && p.classList.contains("w") ? p : null;
      if (k.nodeType === 3) {
        const frag = document.createDocumentFragment();
        let glue = prevW;
        (k.textContent || "").split(/(\s+)/).forEach((part) => {
          if (!part) return;
          if (/^\s+$/.test(part)) {
            glue = null;
            frag.appendChild(mk("c", " "));
            return;
          }
          const w = glue ?? mk("w");
          for (const ch of part) {
            const c = mk("c", ch);
            if (ch === "ı") c.classList.add("tt");
            w.appendChild(c);
          }
          if (w !== glue) frag.appendChild(w);
          glue = null;
        });
        node.replaceChild(frag, k);
      } else if (k instanceof HTMLElement) {
        if (k.matches(".stop, .ring-o, .s11-val")) {
          k.classList.add("c");
          if (prevW) prevW.appendChild(k);
          else {
            const w = mk("w");
            node.replaceChild(w, k);
            w.appendChild(k);
          }
        } else splitInto(k);
      }
    }
  };
  qa(".hl .ln").forEach((ln) => {
    if (ln.dataset.split) return;
    ln.dataset.split = "1";
    splitInto(ln);
    // keep a full stop on the same line as its word
    qa(".stop", ln).forEach((s) => {
      const prev = s.previousElementSibling;
      if (prev && prev.classList.contains("w")) prev.appendChild(s);
    });
  });

  /* ------------------------------------------------------------ elements */
  const el = {
    bg: q(".r-bg"),
    cover: q(".r-cover"),
    arc: q<SVGSVGElement>(".r-arc"),
    back: q<HTMLCanvasElement>(".r-fx-back"),
    front: q<HTMLCanvasElement>(".r-fx-front"),
    dot: q(".dot"),
    dotC: q(".dot-c"),
    dotB: q(".dot-b"),
    prog: q(".r-prog i"),
    play: q<HTMLButtonElement>(".r-play"),
  };
  const bctx = el.back.getContext("2d")!;
  const fctx = el.front.getContext("2d")!;
  const mctx = document.createElement("canvas").getContext("2d")!;

  /* ------------------------------------------------------------ portrait data */
  const DOTS_BOLD = decodeDots(portraitDots.bold as DotGrid);
  /** The animated portrait (particles.ts from Ali's animated-halftone-nextjs): one field per density, drawn into .r-portrait. */
  const pCanvas = q<HTMLCanvasElement>(".r-portrait");
  const pctx = pCanvas.getContext("2d")!;
  const PSCALE = 2;
  pCanvas.width = ART_W * PSCALE;
  pCanvas.height = ART_H * PSCALE;
  const pImage = pctx.createImageData(pCanvas.width, pCanvas.height);
  const pPixels = new Uint32Array(pImage.data.buffer);
  const pInk = (() => {
    pctx.fillStyle = PAPER;
    pctx.fillRect(0, 0, 1, 1);
    const c = pctx.getImageData(0, 0, 1, 1).data;
    c[3] = 0;
    pctx.clearRect(0, 0, 1, 1);
    return new Uint32Array(c.buffer)[0];
  })();
  const fields: Partial<Record<"balanced" | "bold", ReturnType<typeof createField>>> = {};
  let field: ReturnType<typeof createField> | null = null;
  const SCATTER = 87;
  type PSample = { x: number; y: number; at: number; press: boolean };
  let pPrev: PSample | null = null, pPending: PSample | null = null;
  let pLastT = -1, pMoving = false;

  /* ------------------------------------------------------------ live state */
  const D = { x: 0, y: 0, size: 0, st: 1, ang: 0, sq: 0 };
  type Burst = { x: number; y: number; r: number; o: { u: number } };
  let bursts: Burst[] = [];
  const S = {
    sand: { alpha: 0, flow: 0, fill: 0, zoom: 1, fx: 0, fy: 0 },
    grid: { split: 0, wave: 0, pull: 0 },
    plane: { p: 0, fade: 0 },
    portrait: { on: 0, t: 0 },
  };
  // geometry filled by build()
  type Geo = {
    W: number;
    H: number;
    dpr: number;
    phone: boolean;
    sand: { box: { x: number; y: number; w: number; h: number }; gx: number; mask: HTMLCanvasElement; fill: HTMLCanvasElement; n: number };
    grid: { sp: number; xs: Float32Array; ys: Float32Array; order: Uint32Array; dist: Float32Array; val: Float32Array; g0: number; maxD: number; r0: number };

    pr: { x: number; y: number; w: number; h: number };
    plane: Pt[];
  };
  let G: Geo = null as unknown as Geo;

  let tl: gsap.core.Timeline | null = null;
  let dur = 32;
  let loopTo = 0.5;
  let holds: { t: number; d: number }[] = [];
  let jumps: Record<string, number> = {};
  /** Where each nav link's scene sits on the timeline, for the active highlight. */
  let navRanges: { name: string; from: number; to: number }[] = [];

  /* ------------------------------------------------------------ measuring */
  const fontOf = (e: Element) => {
    const cs = getComputedStyle(e);
    return { fs: parseFloat(cs.fontSize), font: `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}` };
  };
  const baseline = (e: Element) => {
    const { fs, font } = fontOf(e);
    mctx.font = font;
    const m = mctx.measureText("Hxg");
    const fA = m.fontBoundingBoxAscent ?? fs * 0.95;
    const fD = m.fontBoundingBoxDescent ?? fs * 0.25;
    const r = e.getBoundingClientRect();
    return { r, fs, base: r.top + (r.height - (fA + fD)) / 2 + fA };
  };
  /** Where the dot sits to play a letter's tittle ("tt") or a full stop ("stop"). */
  const anchor = (e: Element, kind: "tt" | "stop"): Anchor => {
    const { r, fs, base } = baseline(e);
    if (kind === "stop") {
      const m = mctx.measureText(".");
      const w = m.actualBoundingBoxRight + m.actualBoundingBoxLeft;
      return {
        x: r.left + (m.actualBoundingBoxRight - m.actualBoundingBoxLeft) / 2,
        y: base - (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2,
        s: w * 1.12,
        fs,
      };
    }
    const mi = mctx.measureText("i");
    const md = mctx.measureText("ı");
    const stem = md.actualBoundingBoxRight + md.actualBoundingBoxLeft;
    const top = mi.actualBoundingBoxAscent;
    const xh = md.actualBoundingBoxAscent;
    return {
      x: r.left + (md.actualBoundingBoxRight - md.actualBoundingBoxLeft) / 2,
      y: base - (top + xh) / 2 - (top - xh) * 0.04,
      s: Math.max(stem * 1.25, (top - xh) * 0.95),
      fs,
    };
  };
  /** Top centre of a letter (cap height), for hops along a word. */
  const letterTop = (e: Element, size: number): Pt => {
    const { r, base } = baseline(e);
    const m = mctx.measureText(e.textContent || "H");
    return { x: r.left + (m.actualBoundingBoxRight - m.actualBoundingBoxLeft) / 2, y: base - m.actualBoundingBoxAscent - size * 0.5 };
  };
  const centre = (e: Element): Pt => {
    const r = e.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  };

  /* ================================================================ BUILD */
  function build() {
    const W = root.clientWidth;
    const H = root.clientHeight;
    const phone = W < 760;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    for (const c of [el.back, el.front]) {
      c.width = Math.round(W * dpr);
      c.height = Math.round(H * dpr);
    }
    const C: Pt = { x: W / 2, y: H / 2 };
    const DS = phone ? 14 : 18;

    const T = gsap.timeline({ paused: true });
    let skillHops: { tile: HTMLElement; name: HTMLElement; p: Pt }[] = [];
    let skillStop: Anchor | null = null;
    tl = T;
    bursts = [];
    const cur: DotState = { x: C.x, y: C.y, size: 0 };
    Object.assign(D, { x: C.x, y: C.y, size: 0, st: 1, ang: 0, sq: 0 });
    Object.assign(S.sand, { alpha: 0, flow: 0, fill: 0, zoom: 1 });
    Object.assign(S.grid, { split: 0, wave: 0, pull: 0 });
    Object.assign(S.plane, { p: 0, fade: 0 });
    Object.assign(S.portrait, { on: 0, t: 0 });
    pLastT = -1;

    /* ---------------- helpers */
    const prox = (t0: number, d: number, fn: (u: number) => void, ease = "none") => {
      const o = { u: 0 };
      T.fromTo(o, { u: 0 }, { u: 1, duration: d, ease, immediateRender: false, onUpdate: () => fn(o.u) }, t0);
    };
    /** Curved flight: quadratic arc, stretched along the direction of travel. */
    const fly = (t0: number, d: number, to: Pt & { size?: number; s?: number }, o: { lift?: number; ease?: string } = {}) => {
      const a = { ...cur };
      const b = { x: to.x, y: to.y, size: to.size ?? to.s ?? a.size };
      const dist = Math.hypot(b.x - a.x, b.y - a.y);
      const c = { x: (a.x + b.x) / 2, y: Math.min(a.y, b.y) - dist * (o.lift ?? 0.35) };
      const ez = gsap.parseEase(o.ease ?? "power3.inOut");
      prox(t0, d, (u) => {
        const e = ez(u);
        const k = 1 - e;
        D.x = k * k * a.x + 2 * k * e * c.x + e * e * b.x;
        D.y = k * k * a.y + 2 * k * e * c.y + e * e * b.y;
        D.size = lerp(a.size, b.size, e);
        if (u <= 0 || u >= 1) {
          D.st = 1;
          return;
        }
        const h = 0.01;
        const u1 = Math.max(0, u - h), u2 = Math.min(1, u + h);
        const de = (ez(u2) - ez(u1)) / (u2 - u1);
        const tx = 2 * k * (c.x - a.x) + 2 * e * (b.x - c.x);
        const ty = 2 * k * (c.y - a.y) + 2 * e * (b.y - c.y);
        const speed = (Math.hypot(tx, ty) * de) / d;
        D.st = 1 + Math.min(0.9, speed / 2400);
        D.ang = Math.atan2(ty, tx);
      });
      Object.assign(cur, b);
    };
    /** Straight move without stretch (the dot riding on something). */
    const ride = (t0: number, d: number, to: Pt & { size?: number }, ease = "power2.inOut") => {
      const a = { ...cur };
      const b = { x: to.x, y: to.y, size: to.size ?? a.size };
      const ez = gsap.parseEase(ease);
      prox(t0, d, (u) => {
        const e = ez(u);
        D.x = lerp(a.x, b.x, e);
        D.y = lerp(a.y, b.y, e);
        D.size = lerp(a.size, b.size, e);
        D.st = 1;
      });
      Object.assign(cur, b);
    };
    const grow = (t0: number, d: number, size: number, ease = "back.out(2)") => {
      const a = cur.size;
      const ez = gsap.parseEase(ease);
      prox(t0, d, (u) => (D.size = lerp(a, size, ez(u))));
      cur.size = size;
    };
    /** Landing squash with a slight wobble; neutral at both ends. */
    const squash = (t0: number, amt = 1, d = 0.5) =>
      prox(t0, d, (u) => {
        if (u <= 0 || u >= 1) return void (D.sq = 0);
        const p = 0.14;
        D.sq = amt * 0.42 * (u < p ? u / p : Math.exp(-6 * (u - p)) * Math.cos(11 * (u - p)));
      });
    const burst = (t0: number, p: Pt, r: number) => {
      const o = { u: 0 };
      bursts.push({ x: p.x, y: p.y, r, o });
      T.fromTo(o, { u: 0 }, { u: 1, duration: 0.5, ease: "power2.out", immediateRender: false }, t0);
    };
    const land = (t0: number, p: Pt, size: number, withBurst = true) => {
      squash(t0);
      if (withBurst) burst(t0, p, Math.max(size, 10) * 1.6);
    };
    const chars = (e: Element | null) => (e ? qa(".c", e) : []);
    const inn = (els: Element[], t0: number, o: { d?: number; s?: number } = {}) => {
      if (!els.length) return;
      T.fromTo(
        els,
        { yPercent: 140, rotation: 7, scaleY: 1.5, transformOrigin: "50% 100%" },
        { yPercent: 0, rotation: 0, scaleY: 1, duration: o.d ?? 0.8, ease: "expo.out", stagger: o.s ?? 0.03, immediateRender: false },
        t0,
      );
    };
    const out = (els: Element[], t0: number, o: { d?: number; s?: number; down?: boolean } = {}) => {
      if (!els.length) return;
      T.fromTo(
        els,
        { yPercent: 0, rotation: 0, scaleY: 1 },
        {
          yPercent: o.down ? 140 : -140,
          rotation: o.down ? 6 : -6,
          scaleY: 1.5,
          transformOrigin: o.down ? "50% 0%" : "50% 100%",
          duration: o.d ?? 0.42,
          ease: "expo.in",
          stagger: o.s ?? 0.012,
          immediateRender: false,
        },
        t0,
      );
    };
    const fin = (els: Element[], t0: number, o: { d?: number; y?: number; s?: number } = {}) => {
      if (!els.length) return;
      T.fromTo(els, { autoAlpha: 0, y: o.y ?? 22 }, { autoAlpha: 1, y: 0, duration: o.d ?? 0.7, ease: "expo.out", stagger: o.s ?? 0.07, immediateRender: false }, t0);
    };
    const fout = (els: Element[], t0: number, o: { d?: number; y?: number } = {}) => {
      if (!els.length) return;
      T.fromTo(els, { autoAlpha: 1, y: 0 }, { autoAlpha: 0, y: o.y ?? -18, duration: o.d ?? 0.4, ease: "expo.in", immediateRender: false }, t0);
    };


    /* ============ 0 · the dot (0 – 1 s) */
    grow(0.05, 0.45, DS, "back.out(2.6)");
    loopTo = 0.5;
    grow(0.55, 0.14, DS * 1.5, "power2.out");
    grow(0.69, 0.24, DS, "power2.in");

    /* ============ 1 · count with sand (1 – 3.5 s) */
    const s1 = q(".s1");
    const numChars = chars(q(".s1-num"));
    const sixEl = numChars.find((c) => /[0689]/.test(c.textContent || "")) ?? numChars[numChars.length - 2] ?? numChars[0];
    {
      const { r, base } = baseline(sixEl);
      const m = mctx.measureText(sixEl.textContent || "0");
      const box = {
        x: r.left - m.actualBoundingBoxLeft - 3,
        y: base - m.actualBoundingBoxAscent - 3,
        w: m.actualBoundingBoxLeft + m.actualBoundingBoxRight + 6,
        h: m.actualBoundingBoxAscent + m.actualBoundingBoxDescent + 6,
      };
      const mask = document.createElement("canvas");
      mask.width = Math.max(1, Math.round(box.w * dpr));
      mask.height = Math.max(1, Math.round(box.h * dpr));
      const mx = mask.getContext("2d")!;
      mx.scale(dpr, dpr);
      mx.font = mctx.font;
      mx.fillStyle = "#000";
      mx.fillText(sixEl.textContent || "0", r.left - box.x, base - box.y);
      const fill = document.createElement("canvas");
      fill.width = mask.width;
      fill.height = mask.height;
      const gx = box.x + box.w / 2;
      G = {
        W, H, dpr, phone,
        sand: { box, gx, mask, fill, n: phone ? 70 : 150 },
        grid: (G ? G.grid : undefined) as Geo["grid"],
        pr: { x: 0, y: 0, w: 0, h: 0 },
        plane: [],
      };
    }
    const GS = phone ? 3.2 : 4;
    const grainStart = { x: G.sand.gx, y: G.sand.box.y + G.sand.box.h * 0.06 };
    // the dot drops into the digit and becomes one grain of the sand
    fly(0.9, 0.42, { x: grainStart.x, y: grainStart.y, size: GS }, { lift: 0.05, ease: "power2.in" });
    inn(numChars, 1.0, { s: 0.06, d: 0.9 });
    fin([q(".s1-cap")], 1.25);
    T.set(S.sand, { alpha: 1 }, 1.1);
    T.fromTo(S.sand, { flow: 0 }, { flow: 2.4, duration: 2.4, ease: "none", immediateRender: false }, 1.1);
    T.fromTo(S.sand, { fill: 0 }, { fill: 0.6, duration: 2.1, ease: "power1.inOut", immediateRender: false }, 1.25);
    const focus = { x: grainStart.x, y: grainStart.y + G.sand.box.h * 0.2 };
    ride(1.35, 1.35, { x: focus.x, y: focus.y }, "sine.inOut");
    const zoomEl = q(".s1-zoom");
    {
      const zr = zoomEl.getBoundingClientRect();
      zoomEl.style.transformOrigin = `${focus.x - zr.left}px ${focus.y - zr.top}px`;
      S.sand.fx = focus.x;
      S.sand.fy = focus.y;
      const zmax = DS / GS;
      const ez = gsap.parseEase("power3.in");
      prox(2.7, 0.75, (u) => {
        const z = lerp(1, zmax * 1.0, ez(u));
        S.sand.zoom = z;
        zoomEl.style.transform = u > 0 ? `scale(${z})` : "";
        const fade = clamp((u - 0.55) / 0.45);
        zoomEl.style.opacity = String(1 - fade);
        S.sand.alpha = u >= 1 ? 0 : 1 - fade;
        D.size = GS * z;
      });
      cur.size = DS;
    }

    /* ============ 2 · Hi (3.5 – 4.2 s) */
    const s2hl = q(".s2-hi");
    const s2c = chars(s2hl);
    const ttHi = anchor(q(".tt", s2hl), "tt");
    inn(s2c, 3.45, { s: 0.06 });
    fly(3.55, 0.45, { ...ttHi, size: ttHi.s }, { lift: 0.55 });
    land(4.0, ttHi, ttHi.s);

    /* ============ 3 · Hi, I'm Rao Ali Badar. (4.2 – 6 s) */
    const s3 = q(".s3-hl");
    const s3l1 = q(".s3-l1");
    const s3l1c = chars(s3l1);
    const s3l2c = chars(s3.children[1]);
    {
      const hA = s2c[0].getBoundingClientRect();
      const hB = s3l1c[0].getBoundingClientRect();
      const k = fontOf(s3l1c[0]).fs / fontOf(s2c[0]).fs;
      const hr = s2hl.getBoundingClientRect();
      T.fromTo(
        s2hl,
        { x: 0, y: 0, scale: 1, transformOrigin: `${hA.left - hr.left}px ${hA.top - hr.top}px` },
        { x: hB.left - hA.left, y: hB.top - hA.top, scale: k, duration: 0.55, ease: "expo.inOut", immediateRender: false },
        4.2,
      );
      const tt3 = anchor(q(".tt", s3l1), "tt");
      ride(4.2, 0.55, { x: tt3.x, y: tt3.y, size: tt3.s }, "expo.inOut");
      T.set(s2hl, { autoAlpha: 0 }, 4.75);
      T.set(s3l1c.slice(0, 2), { yPercent: 0, rotation: 0, scaleY: 1 }, 4.75);
      inn(s3l1c.slice(2), 4.72, { s: 0.035 });
      inn(s3l2c, 4.85, { s: 0.03 });
      // the dot hops along the name and lands as its full stop
      const letters = s3l2c.filter((c) => /\S/.test(c.textContent || "") && !c.classList.contains("stop"));
      const pick = [0, Math.floor(letters.length * 0.33), Math.floor(letters.length * 0.62), letters.length - 2].filter((v, i, a) => v >= 0 && a.indexOf(v) === i);
      let t = 5.0;
      pick.forEach((i) => {
        const p = letterTop(letters[i], tt3.s);
        fly(t, 0.2, { x: p.x, y: p.y, size: tt3.s }, { lift: 0.9, ease: "power2.inOut" });
        squash(t + 0.2, 0.7, 0.3);
        t += 0.21;
      });
      const stop3 = anchor(q(".stop", s3), "stop");
      fly(t + 0.02, 0.28, { ...stop3, size: stop3.s }, { lift: 0.9 });
      land(t + 0.3, stop3, stop3.s);
      out(s3l1c.concat(s3l2c), 6.0);
    }

    /* ============ 4 · I balance the books. (6 – 7.2 s) */
    {
      const outl = chars(q(".s4-outline"));
      const fill = chars(q(".s4-fill"));
      const l2 = chars(q(".s4-hl").children[1]);
      inn(outl, 6.05, { s: 0.025 });
      inn(l2, 6.25, { s: 0.03 });
      const letters = outl.filter((c) => /\S/.test(c.textContent || ""));
      const step = Math.max(1, Math.round(letters.length / 4));
      const hops: number[] = [];
      for (let i = 0; i < letters.length; i += step) hops.push(i);
      if (hops[hops.length - 1] !== letters.length - 1) hops.push(letters.length - 1);
      const sz = anchor(q(".stop", q(".s4-hl")), "stop").s;
      let t = 6.2;
      const first = letterTop(letters[0], sz);
      fly(t, 0.25, { ...first, size: sz }, { lift: 0.5 });
      t += 0.25;
      const t0 = t;
      hops.slice(1).forEach((i) => {
        const p = letterTop(letters[i], sz);
        fly(t, 0.13, { ...p, size: sz }, { lift: 0.7, ease: "power1.inOut" });
        squash(t + 0.13, 0.5, 0.25);
        t += 0.135;
      });
      // the outline fills black where the dot has passed
      const span = t - t0;
      const fillLetters = fill.filter((c) => /\S/.test(c.textContent || ""));
      T.fromTo(fillLetters, { opacity: 0 }, { opacity: 1, duration: 0.1, ease: "none", stagger: span / Math.max(1, fillLetters.length), immediateRender: false }, t0 - 0.05);
      const stop4 = anchor(q(".stop", q(".s4-hl")), "stop");
      fly(t + 0.02, 0.3, { ...stop4, size: stop4.s }, { lift: 0.5 });
      land(t + 0.32, stop4, stop4.s);
      out(outl.concat(l2), 7.2);
      T.fromTo(fill, { opacity: 1 }, { opacity: 0, duration: 0.3, ease: "expo.in", immediateRender: false }, 7.2);
    }

    /* ============ 5 · project 1 (7.2 – 9.4 s) */
    {
      const s5 = q(".s5");
      const vis = q(".s5-vis");
      const vr = vis.getBoundingClientRect();
      const vc = { x: vr.left + vr.width / 2, y: vr.top + vr.height / 2 };
      const BIG = Math.min(vr.width, vr.height) * 0.62;
      T.fromTo(vis, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.01, immediateRender: false }, 7.7);
      fly(7.25, 0.5, { x: vc.x, y: vc.y, size: BIG }, { lift: 0.25, ease: "expo.inOut" });
      squash(7.75, 0.35, 0.5);
      T.fromTo(el.dotC, { opacity: 0 }, { opacity: 1, duration: 0.3, ease: "expo.out", immediateRender: false }, 7.6);
      fin([q(".kick", s5)], 7.4);
      inn(chars(q(".s5-hl")), 7.45, { s: 0.022 });
      fin([q(".desc", s5), q(".tools", s5)], 7.6);
      // blueprint guides, then the circle sinks behind the shot and rises as it is scanned in
      T.fromTo(qa(".gh", vis), { scaleX: 0 }, { scaleX: 1, duration: 0.5, ease: "expo.out", stagger: 0.06, immediateRender: false }, 7.75);
      T.fromTo(qa(".gv", vis), { scaleY: 0 }, { scaleY: 1, duration: 0.5, ease: "expo.out", stagger: 0.06, immediateRender: false }, 7.8);
      T.fromTo(el.dotC, { opacity: 1 }, { opacity: 0, duration: 0.15, immediateRender: false }, 7.85);
      ride(7.88, 0.12, { x: vc.x, y: vr.bottom, size: BIG * 0.9 }, "power2.in");
      T.set(el.dot, { zIndex: 4 }, 7.95);
      T.fromTo(q(".s5-cover", vis), { scaleY: 1 }, { scaleY: 0, duration: 0.7, ease: "power2.inOut", immediateRender: false }, 7.98);
      T.fromTo(q(".s5-scan", vis), { autoAlpha: 1, y: 0 }, { y: -vr.height, duration: 0.7, ease: "power2.inOut", immediateRender: false }, 7.98);
      T.to(q(".s5-scan", vis), { autoAlpha: 0, duration: 0.1 }, 8.68);
      ride(8.0, 0.8, { x: vc.x + vr.width * 0.12, y: vr.top + BIG * (phone ? 0.32 : 0.08), size: phone ? BIG * 0.8 : BIG }, "power2.out");
      // the lens opens on the second screen
      const R = vr.width * 0.27;
      const lx = 0.62, ly = 0.52;
      const ring = q(".lens-ring", vis);
      Object.assign(ring.style, { width: `${R * 2}px`, height: `${R * 2}px`, left: `${vr.width * lx - R}px`, top: `${vr.height * ly - R}px` });
      T.fromTo(
        q(".lens", vis),
        { clipPath: `circle(0px at ${lx * 100}% ${ly * 100}%)` },
        { clipPath: `circle(${R}px at ${lx * 100}% ${ly * 100}%)`, duration: 0.55, ease: "expo.out", immediateRender: false },
        8.8,
      );
      T.fromTo(ring, { scale: 0 }, { scale: 1, duration: 0.55, ease: "expo.out", immediateRender: false }, 8.8);
      // leave
      out(chars(q(".s5-hl")), 9.35);
      fout(qa(".fade", s5), 9.35);
      T.fromTo(vis, { autoAlpha: 1, y: 0 }, { autoAlpha: 0, y: -40, duration: 0.45, ease: "expo.in", immediateRender: false }, 9.35);
      T.set(el.dot, { zIndex: 7 }, 9.5);
    }

    /* ============ 6 · project 2 (9.4 – 11.2 s) */
    {
      const s6 = q(".s6");
      const vis = q(".s6-vis");
      const vr = vis.getBoundingClientRect();
      const vc = { x: vr.left + vr.width / 2, y: vr.top + vr.height / 2 };
      const BIG = Math.min(vr.width, vr.height) * 0.5;
      fly(9.5, 0.45, { x: vc.x, y: vc.y, size: BIG }, { lift: 0.3, ease: "expo.inOut" });
      squash(9.95, 0.35, 0.45);
      T.fromTo(el.dotB, { opacity: 0 }, { opacity: 1, duration: 0.3, ease: "expo.out", immediateRender: false }, 9.8);
      fin([q(".kick", s6)], 9.6);
      inn(chars(q(".s6-hl")), 9.65, { s: 0.022 });
      fin([q(".desc", s6), q(".tools", s6)], 9.8);
      // the circle turns into three posters that fan out
      const posters = qa(".poster", vis);
      const pw = vr.width * (phone ? 0.34 : 0.4);
      const ph = (pw * 4) / 3;
      const fan = [
        { x: -pw * 0.92, y: ph * 0.05, r: -9 },
        { x: 0, y: -ph * 0.04, r: 0 },
        { x: pw * 0.92, y: ph * 0.05, r: 9 },
      ];
      T.fromTo(el.dotB, { opacity: 1 }, { opacity: 0, duration: 0.15, immediateRender: false }, 10.1);
      const perch = { x: vc.x, y: vc.y - ph * 0.54 - DS * 1.4 };
      ride(10.12, 0.4, { ...perch, size: DS }, "expo.out");
      posters.forEach((p, i) => {
        T.fromTo(
          p,
          { xPercent: -50, yPercent: -50, x: 0, y: 0, rotation: 0, scale: 0.25, autoAlpha: 0 },
          { x: fan[i].x, y: fan[i].y, rotation: fan[i].r, scale: 1, autoAlpha: 1, duration: 0.6, ease: "expo.out", immediateRender: false },
          10.12 + i * 0.05,
        );
        T.to(p, { x: 0, y: perch.y - vc.y, rotation: 0, scale: 0, duration: 0.32, ease: "expo.in" }, 10.85 + (2 - i) * 0.03);
      });
      squash(11.2, 0.6, 0.4);
      out(chars(q(".s6-hl")), 10.95);
      fout(qa(".fade", s6), 10.95);
    }

    /* ============ 7 · toggle → dark (11.2 – 12.35 s) */
    {
      const K = phone ? 26 : 34;
      const tw = K * 2 + 10;
      const th = K + 10;
      const off = { x: C.x - K / 2 - 2, y: C.y };
      const on = { x: C.x + K / 2 + 2, y: C.y };
      const tog = q(".toggle");
      Object.assign(tog.style, { width: `${tw}px`, height: `${th}px`, left: `${C.x - tw / 2}px`, top: `${C.y - th / 2}px` });
      fly(11.25, 0.35, { ...off, size: K }, { lift: 0.3 });
      T.fromTo(tog, { autoAlpha: 0, scaleX: 0.5 }, { autoAlpha: 1, scaleX: 1, duration: 0.35, ease: "expo.out", immediateRender: false }, 11.45);
      ride(11.62, 0.22, { ...on, size: K }, "expo.inOut");
      squash(11.84, 0.4, 0.35);
      const reach = Math.hypot(Math.max(on.x, W - on.x), Math.max(on.y, H - on.y)) + 20;
      T.set(el.cover, { x: on.x, y: on.y }, 11.8);
      T.fromTo(el.cover, { scale: 0 }, { scale: (reach * 2) / 100, duration: 0.5, ease: "power3.in", immediateRender: false }, 11.85);
      T.fromTo(tog, { autoAlpha: 1 }, { autoAlpha: 0, duration: 0.2, immediateRender: false }, 12.2);
      T.set(el.bg, { backgroundColor: DARK }, 12.35);
      T.set(root, { attr: { "data-theme": "dark" } }, 12.05);
    }

    /* ============ 8 · I reconcile accounts + the card (12.35 – 14.8 s) */
    const s8vis = q(".s8-vis");
    const ui = q(".ui");
    const vr8 = s8vis.getBoundingClientRect();
    {
      inn(chars(q(".s8-hl")), 12.35, { s: 0.028 });
      fin([ui], 12.45, { y: 30 });
      const track = q(".ui-track").getBoundingClientRect();
      const ks = phone ? 13 : 16;
      const a = { x: track.left, y: track.top + track.height / 2 };
      const b = { x: track.right, y: a.y };
      fly(12.55, 0.38, { ...a, size: ks }, { lift: 0.4 });
      squash(12.93, 0.5, 0.3);
      const fillEl = q(".ui-fill"), ledger = q(".ui-ledger");
      const matched = q(".ui-matched"), diff = q(".ui-diff");
      const total = Number(matched.textContent?.split("/")[1]) || 8;
      const start = Number((diff.textContent || "0").replace(/[^\d.]/g, "")) || 0;
      const ez = gsap.parseEase("power2.inOut");
      prox(13.0, 0.6, (u) => {
        const e = ez(u);
        D.x = lerp(a.x, b.x, e);
        D.y = a.y;
        D.size = ks;
        D.st = 1;
        fillEl.style.transform = `scaleX(${e})`;
        ledger.style.transform = `scaleX(${0.7 + 0.3 * e})`;
        matched.textContent = `${Math.round(total * e)} / ${total}`;
        diff.textContent = (start * (1 - e)).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
      });
      Object.assign(cur, { x: b.x, y: b.y, size: ks });
      // the dot builds a bar chart: grid, axis labels, one bar per statement line rising as it passes, a line over the tops
      const svg = q<SVGSVGElement>(".ui-chart svg");
      const line = q<SVGPolylineElement>(".ui-line");
      const vals = [0.12, 0.25, 0.37, 0.43, 0.6, 0.71, 0.86, 1];
      const n = vals.length;
      // the svg is drawn in real pixels so the dash used to draw the line is not distorted
      const sr = svg.getBoundingClientRect();
      svg.setAttribute("viewBox", `0 0 ${sr.width} ${sr.height}`);
      const NS = "http://www.w3.org/2000/svg";
      const add = (tag: string, attrs: Record<string, string | number>, text?: string) => {
        const e = document.createElementNS(NS, tag);
        for (const k in attrs) e.setAttribute(k, String(attrs[k]));
        if (text) e.textContent = text;
        svg.insertBefore(e, line);
        return e;
      };
      svg.querySelectorAll(".ui-gen").forEach((e) => e.remove());
      const padL = 30, padB = 16, padT = 6;
      const cw = sr.width - padL, chh = sr.height - padB - padT;
      const baseY = padT + chh;
      [0, 0.5, 1].forEach((g) => {
        const y = baseY - g * chh;
        add("line", { class: "ui-gen ui-gl", x1: padL, x2: sr.width, y1: y, y2: y });
        add("text", { class: "ui-gen ui-ax", x: padL - 6, y: y + 3.5, "text-anchor": "end" }, `${g * 100}%`);
      });
      q(".ui-grid", svg).setAttribute("points", `${padL},${baseY} ${sr.width},${baseY}`);
      const slot = cw / n;
      const bw = Math.max(4, slot * 0.5);
      const bars = vals.map((_, i) => add("rect", { class: "ui-gen ui-bar-r", x: padL + slot * (i + 0.5) - bw / 2, y: baseY, width: bw, height: 0 }));
      vals.forEach((_, i) => add("text", { class: "ui-gen ui-ax", x: padL + slot * (i + 0.5), y: sr.height - 2, "text-anchor": "middle" }, String(i + 1)));
      const pts = vals.map((v, i) => ({ x: padL + slot * (i + 0.5), y: baseY - v * chh }));
      line.setAttribute("points", pts.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(" "));
      line.setAttribute("pathLength", "1");
      const sp = pts.map((p) => ({ x: sr.left + p.x, y: sr.top + p.y }));
      const segs = sp.slice(1).map((p, i) => Math.hypot(p.x - sp[i].x, p.y - sp[i].y));
      const len = segs.reduce((s, v) => s + v, 0);
      fly(13.65, 0.22, { ...sp[0], size: ks }, { lift: 0.5 });
      const pct = q(".ui-pct");
      const ezb = gsap.parseEase("back.out(2)");
      prox(13.88, 0.6, (u) => {
        let dd = u * len;
        let i = 0;
        while (i < segs.length - 1 && dd > segs[i]) dd -= segs[i++];
        const f = segs[i] ? clamp(dd / segs[i]) : 0;
        D.x = lerp(sp[i].x, sp[i + 1].x, f);
        D.y = lerp(sp[i].y, sp[i + 1].y, f);
        D.size = ks;
        D.st = 1;
        line.style.strokeDashoffset = String(1 - u);
        pct.textContent = `${Math.round(u * 100)}%`;
        // bar k rises as the dot reaches it
        const reach = u * (n - 1);
        bars.forEach((b, k) => {
          const g = u <= 0 ? 0 : ezb(clamp((reach - k) / 0.9 + 1));
          const h = vals[k] * chh * g;
          b.setAttribute("y", String(baseY - h));
          b.setAttribute("height", String(Math.max(0, h)));
        });
      }, "power1.inOut");
      Object.assign(cur, { ...sp[sp.length - 1], size: ks });
      // press the button
      const btn = q(".ui-btn");
      const bc = centre(btn);
      fly(14.5, 0.25, { ...bc, size: ks * 1.2 }, { lift: 0.6 });
      squash(14.75, 0.8, 0.4);
      T.fromTo(btn, { scale: 1 }, { keyframes: [{ scale: 0.94, duration: 0.07 }, { scale: 1, duration: 0.25, ease: "back.out(3)" }], immediateRender: false }, 14.75);
      T.fromTo(q(".ui-btn-b"), { opacity: 0 }, { opacity: 1, duration: 0.15, immediateRender: false }, 14.78);
      burst(14.78, bc, ks * 2);
      out(chars(q(".s8-hl")), 14.95);
    }

    /* ============ 9 · the card is one tile of the wall (14.95 – 16.5 s) */
    {
      const tilesAll = qa(".tile");
      const cols = phone ? 5 : 7;
      const rows = phone ? 5 : 7;
      const gap = Math.max(12, vr8.width * 0.06);
      const used: HTMLElement[] = [];
      const dists: number[] = [];
      let k = 0;
      for (let r = 0; r < rows; r++)
        for (let c = 0; c < cols; c++) {
          const dc = c - (cols - 1) / 2, dr = r - (rows - 1) / 2;
          if (!dc && !dr) continue;
          const t = tilesAll[k++];
          if (!t) continue;
          t.style.left = `${dc * (vr8.width + gap)}px`;
          t.style.top = `${dr * (vr8.height + gap)}px`;
          used.push(t);
          dists.push(Math.hypot(dc, dr));
        }
      tilesAll.slice(k).forEach((t) => (t.style.display = "none"));
      const vc = { x: vr8.left + vr8.width / 2, y: vr8.top + vr8.height / 2 };
      const fit = Math.min(W / (cols * (vr8.width + gap)), H / (rows * (vr8.height + gap)));
      T.fromTo(used, { opacity: 0 }, { opacity: 1, duration: 0.35, ease: "power2.out", stagger: (i: number) => dists[i] * 0.05, immediateRender: false }, 15.0);
      T.fromTo(
        s8vis,
        { x: 0, y: 0, scale: 1, rotationX: 0, rotationZ: 0 },
        { x: C.x - vc.x, y: C.y - vc.y, scale: fit * 1.5, rotationX: 24, rotationZ: -12, duration: 0.85, ease: "expo.inOut", immediateRender: false },
        14.95,
      );
      const lab = q(".s9-hl");
      inn(chars(lab), 15.35, { s: 0.03 });
      const stop9 = anchor(q(".stop", lab), "stop");
      fly(15.15, 0.55, { ...stop9, size: stop9.s }, { lift: 0.4 });
      land(15.7, stop9, stop9.s);
      // where the skill tiles sit once the wall has pulled back, for the dot's hops
      gsap.set(s8vis, { x: C.x - vc.x, y: C.y - vc.y, scale: fit * 1.5, rotationX: 24, rotationZ: -12 });
      const m = 50;
      const cand = used
        .filter((t) => (t.querySelector("small")?.textContent || "") === "Skill")
        .map((t) => ({ tile: t, name: t.querySelector("b") as HTMLElement, p: centre(t) }))
        .filter(({ p }) => p.x > m && p.x < W - m && p.y > m + 40 && p.y < H - m - 40)
        .filter(({ p }) => Math.abs(p.x - C.x) > W * 0.16 || Math.abs(p.y - C.y) > H * 0.14);
      gsap.set(s8vis, { clearProps: "transform" });
      // up to five, spread round the screen: take them in angle order around the centre
      cand.sort((a, b) => Math.atan2(a.p.y - C.y, a.p.x - C.x) - Math.atan2(b.p.y - C.y, b.p.x - C.x));
      const want = Math.min(phone ? 4 : 5, cand.length);
      skillHops = Array.from({ length: want }, (_, i) => cand[Math.floor((i * cand.length) / want)]);
      skillStop = stop9;
      out(chars(lab), 16.0);
      // every tile shrinks to a red dot and they all merge into the one dot
      T.to(qa(".tile-face", s8vis), { opacity: 0, duration: 0.2 }, 16.0);
      T.fromTo(qa(".tile-dot", s8vis), { opacity: 0 }, { opacity: 1, duration: 0.2, immediateRender: false }, 16.0);
      T.to(ui, { opacity: 0, duration: 0.2 }, 16.0);
      used.forEach((t) => {
        T.to(t, { x: -parseFloat(t.style.left), y: -parseFloat(t.style.top), scale: 0.15, duration: 0.45, ease: "expo.in" }, 16.12);
      });
      T.to(s8vis, { rotationX: 0, rotationZ: 0, duration: 0.45, ease: "expo.in" }, 16.12);
      fly(16.05, 0.4, { ...C, size: DS * 1.2 }, { lift: 0.3 });
      T.to(s8vis, { autoAlpha: 0, duration: 0.05 }, 16.55);
      squash(16.57, 0.9, 0.45);
      burst(16.57, C, DS * 2);
    }

    /* ============ Experience (16.6 – 19.6 s, holds on autoplay) */
    {
      const sx = q(".sx");
      inn(chars(q(".sx-hl")), 16.6, { s: 0.03 });
      const roles = qa(".role", sx);
      fin(roles, 16.75, { s: 0.15 });
      fin([q(".edu", sx)], 16.95);
      const marks = qa(".role-mark", sx);
      const ms = phone ? 9 : 11;
      marks.forEach((m, i) => {
        const mc = centre(m);
        const t0 = 16.8 + i * 0.55;
        fly(t0, 0.4, { ...mc, size: ms }, { lift: i ? 0.8 : 0.3 });
        land(t0 + 0.4, mc, ms, i === 0);
      });
      holds.push({ t: 18.1, d: 3 });
      out(chars(q(".sx-hl")), 18.5);
      fout(roles.concat([q(".edu", sx)]), 18.5);
    }

    /* ============ 10 · I make numbers move + four words (18.6 – 24.4 s) */
    {
      const hl = q(".s10-hl");
      const l1 = chars(hl.children[0]), l2 = chars(hl.children[1]);
      inn(l1, 18.65, { s: 0.03 });
      inn(l2, 18.8, { s: 0.03 });
      const stop10 = anchor(q(".stop", hl), "stop");
      fly(18.75, 0.45, { ...stop10, size: stop10.s }, { lift: 0.5 });
      land(19.2, stop10, stop10.s);
      out(l1.concat(l2), 19.7);

      const words = qa(".word", q(".s10"));
      const wc = words.map((w) => chars(w));
      const tts = words.map((w) => q(".tt", w));
      // Close: the dot runs round the grey "o" like a spinner and paints it white
      const o = q(".ring-o", words[0]);
      const { r: or, fs: ofs, base: ob } = baseline(o);
      const om = mctx.measureText("o");
      const sw = ofs * 0.1;
      const oc = { x: or.left + (om.actualBoundingBoxRight - om.actualBoundingBoxLeft) / 2, y: ob - (om.actualBoundingBoxAscent - om.actualBoundingBoxDescent) / 2 };
      const oR = (om.actualBoundingBoxAscent + om.actualBoundingBoxDescent) / 2 - sw / 2;
      const ringSvg = q<SVGSVGElement>(".ring-svg");
      const paint = q<SVGCircleElement>(".ring-paint");
      const box = oR + sw * 2;
      Object.assign(ringSvg.style, { left: `${oc.x - box}px`, top: `${oc.y - box}px`, width: `${box * 2}px`, height: `${box * 2}px` });
      paint.setAttribute("cx", String(box));
      paint.setAttribute("cy", String(box));
      paint.setAttribute("r", String(oR));
      paint.setAttribute("pathLength", "1");
      paint.setAttribute("transform", `rotate(-90 ${box} ${box})`);
      paint.style.strokeWidth = `${sw}px`;
      const air = { x: C.x, y: oc.y - ofs * 0.62 };
      const ds = sw * 1.25;
      inn(wc[0], 19.85, { s: 0.035 });
      fly(19.95, 0.3, { x: oc.x, y: oc.y - oR, size: ds }, { lift: 0.4 });
      const ezr = gsap.parseEase("power1.inOut");
      prox(20.25, 0.6, (u) => {
        const a = -Math.PI / 2 + ezr(u) * Math.PI * 2;
        D.x = oc.x + Math.cos(a) * oR;
        D.y = oc.y + Math.sin(a) * oR;
        D.size = ds;
        D.st = 1;
        paint.style.strokeDashoffset = String(1 - ezr(u));
      });
      Object.assign(cur, { x: oc.x, y: oc.y - oR, size: ds });
      T.fromTo(ringSvg, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.01, immediateRender: false }, 20.2);
      T.fromTo(ringSvg, { autoAlpha: 1 }, { autoAlpha: 0, duration: 0.25, immediateRender: false }, 20.95);
      fly(20.92, 0.3, { ...air, size: DS }, { lift: 0.2, ease: "expo.out" });
      out(wc[0], 20.95, { down: true, d: 0.3, s: 0.01 });

      // Bill: the dot drops onto the i and bounces
      const ttB = anchor(tts[1], "tt");
      inn(wc[1], 21.15, { s: 0.04 });
      fly(21.25, 0.24, { ...ttB, size: ttB.s }, { lift: 0, ease: "power2.in" });
      land(21.49, ttB, ttB.s);
      fly(21.52, 0.16, { x: ttB.x, y: ttB.y - ttB.fs * 0.28, size: ttB.s }, { lift: 0, ease: "power2.out" });
      fly(21.68, 0.16, { ...ttB, size: ttB.s }, { lift: 0, ease: "power2.in" });
      squash(21.84, 0.6, 0.3);
      fly(21.86, 0.1, { x: ttB.x, y: ttB.y - ttB.fs * 0.1, size: ttB.s }, { lift: 0, ease: "power2.out" });
      fly(21.96, 0.1, { ...ttB, size: ttB.s }, { lift: 0, ease: "power2.in" });
      fly(22.15, 0.25, { ...air, size: DS }, { lift: 0.1, ease: "expo.out" });
      out(wc[1], 22.05, { down: true, d: 0.3, s: 0.01 });

      // Audit: a cursor clicks the dot on the i
      const ttA = anchor(tts[2], "tt");
      inn(wc[2], 22.32, { s: 0.035 });
      fly(22.45, 0.28, { ...ttA, size: ttA.s }, { lift: 0, ease: "power2.inOut" });
      const cursor = q<SVGSVGElement>(".cursor");
      // the cursor tip touches the lower-right edge of the dot, so the dot never hides it
      const cw = Math.max(34, ttA.s * 0.95);
      cursor.style.width = cursor.style.height = `${cw}px`;
      const tip = { x: ttA.x + ttA.s * 0.3, y: ttA.y + ttA.s * 0.3 };
      T.fromTo(cursor, { autoAlpha: 0, x: ttA.x + W * 0.28, y: ttA.y + H * 0.3, scale: 1 }, { autoAlpha: 1, x: tip.x - cw * 0.12, y: tip.y - cw * 0.08, duration: 0.42, ease: "expo.out", immediateRender: false }, 22.5);
      T.to(cursor, { keyframes: [{ scale: 0.8, duration: 0.07 }, { scale: 1, duration: 0.18 }] }, 22.95);
      squash(23.0, 0.9, 0.4);
      burst(23.0, ttA, ttA.s * 2.2);
      T.to(cursor, { autoAlpha: 0, x: ttA.x + W * 0.12, y: ttA.y + H * 0.18, duration: 0.3, ease: "expo.in" }, 23.2);
      fly(23.3, 0.25, { ...air, size: DS }, { lift: 0.1, ease: "expo.out" });
      out(wc[2], 23.2, { down: true, d: 0.3, s: 0.01 });

      // Send: a paper plane leaves the dot along a dashed path
      const stopS = anchor(q(".stop", words[3]), "stop");
      inn(wc[3], 23.47, { s: 0.04 });
      fly(23.6, 0.3, { ...stopS, size: stopS.s }, { lift: 0.3 });
      land(23.9, stopS, stopS.s, false);
      G.plane = [
        { x: stopS.x, y: stopS.y },
        { x: stopS.x + W * 0.12, y: stopS.y - H * 0.04 },
        { x: Math.min(W - 30, stopS.x + W * 0.28), y: stopS.y - H * 0.42 },
        { x: W + 80, y: -80 },
      ];
      squash(24.0, 0.7, 0.35);
      T.fromTo(S.plane, { p: 0 }, { p: 1, duration: 0.75, ease: "power2.in", immediateRender: false }, 24.0);
      T.set(S.plane, { fade: 1 }, 24.0);
      T.fromTo(S.plane, { fade: 1 }, { fade: 0, duration: 0.25, immediateRender: false }, 24.6);
      out(wc[3], 24.55, { down: true });
    }

    /* ============ 11 · split into a grid, shockwave, portrait (24.7 – 27.6 s) */
    {
      const sp = phone ? Math.max(9, Math.round(Math.sqrt((W * H) / 2600))) : Math.max(11, Math.round(Math.sqrt((W * H) / 7000)));
      const cols = Math.ceil(W / sp) + 1;
      const rows = Math.ceil(H / sp) + 1;
      const ox = (W - (cols - 1) * sp) / 2;
      const oy = (H - (rows - 1) * sp) / 2;
      const N = cols * rows;
      const xs = new Float32Array(N), ys = new Float32Array(N);
      for (let r = 0, i = 0; r < rows; r++) for (let c = 0; c < cols; c++, i++) {
        xs[i] = ox + c * sp;
        ys[i] = oy + r * sp;
      }
      let g0 = 0, best = Infinity;
      for (let i = 0; i < N; i++) {
        const d = (xs[i] - C.x) ** 2 + (ys[i] - C.y) ** 2;
        if (d < best) { best = d; g0 = i; }
      }
      const idx = Array.from({ length: N }, (_, i) => i);
      const dd = idx.map((i) => Math.hypot(xs[i] - xs[g0], ys[i] - ys[g0]));
      idx.sort((a, b) => dd[a] - dd[b]);
      const order = Uint32Array.from(idx);
      const dist = Float32Array.from(dd);
      // portrait placement: right half on desktop, under the text on phones
      const ar = PORTRAIT_AR;
      let pw: number, ph: number, px: number, py: number;
      if (phone) {
        pw = Math.max(180, Math.min(W - 32, (H - 420) * ar));
        ph = pw / ar;
        px = (W - pw) / 2;
        py = H - ph - 44;
      } else {
        ph = H * 0.8;
        pw = ph * ar;
        if (pw > W * 0.42) { pw = W * 0.42; ph = pw / ar; }
        const gx = parseFloat(getComputedStyle(root).getPropertyValue("--gx")) || W * 0.06;
        px = W - Math.min(gx, W * 0.07) - pw;
        py = (H - ph) / 2 + 6;
      }
      G.pr = { x: px, y: py, w: pw, h: ph };
      {
        const kind = phone ? "bold" : "balanced";
        field = fields[kind] ?? (fields[kind] = createField(portraitDots[kind] as FieldGrid));
        const k = pw / CROP.w;
        Object.assign(pCanvas.style, { left: `${px - CROP.x * k}px`, top: `${py - CROP.y * k}px`, width: `${ART_W * k}px`, height: `${ART_H * k}px` });
      }
      G.grid = { sp, xs, ys, order, dist, val: new Float32Array(N), g0, maxD: dd[order[N - 1]], r0: sp * 0.17 };

      const red = { x: xs[g0], y: ys[g0] };
      fly(24.7, 0.4, { ...red, size: sp * 0.62 }, { lift: 0.25 });
      squash(25.1, 0.6, 0.35);
      const val = q(".s11-val");
      const target = Number((q(".s12-a").textContent || "").replace(/[^0-9]/g, "")) || 0;
      inn(chars(q(".s11-num")), 24.85);
      fin([q(".s11-cap")], 25.0);
      const ezs = gsap.parseEase("power1.in");
      prox(25.1, 1.6, (u) => {
        S.grid.split = ezs(u);
        val.textContent = String(Math.round(target * clamp(u * 1.08)));
      });
      // shockwave from the red dot
      burst(26.75, red, sp * 2.4);
      squash(26.75, 1, 0.5);
      T.fromTo(S.grid, { wave: 0 }, { wave: 1, duration: 1.0, ease: "power1.out", immediateRender: false }, 26.75);
      T.set(S.portrait, { on: 1 }, 26.75);
      T.fromTo(S.portrait, { t: 0 }, { t: INTRO_SECONDS, duration: INTRO_SECONDS, ease: "none", immediateRender: false }, 26.75);
      out(chars(q(".s11-num")), 26.7);
      fout([q(".s11-cap")], 26.7);
    }

    /* ============ 12 · Let's balance your books. (27.6 – 29.5 s) */
    {
      const a = chars(q(".s12-a"));
      const bl = q(".s12-b");
      const b1 = chars(bl.children[0]), b2 = chars(bl.children[1]);
      inn(a, 27.55, { s: 0.03 });
      inn(b1, 27.7, { s: 0.028 });
      inn(b2, 27.9, { s: 0.045 });
      const stop12 = anchor(q(".stop", bl), "stop");
      fly(28.0, 0.45, { ...stop12, size: stop12.s }, { lift: 0.35 });
      land(28.45, stop12, stop12.s);
      const word = q(".serif", bl).getBoundingClientRect();
      const txt = q(".s12 .txt").getBoundingClientRect();
      const ul = q<SVGSVGElement>(".uline");
      const uw = stop12.x - word.left + 8;
      const uh = Math.max(14, word.height * 0.16);
      Object.assign(ul.style, { left: `${word.left - txt.left - 4}px`, top: `${word.bottom - txt.top - word.height * 0.16}px`, width: `${uw}px`, height: `${uh}px` });
      ul.setAttribute("viewBox", `0 0 ${uw} ${uh}`);
      const path = q<SVGPathElement>(".uline path");
      path.setAttribute(
        "d",
        `M3 ${uh * 0.62} C ${uw * 0.2} ${uh * 0.25}, ${uw * 0.4} ${uh * 0.85}, ${uw * 0.6} ${uh * 0.46} S ${uw * 0.9} ${uh * 0.3}, ${uw - 3} ${uh * 0.55}`,
      );
      T.fromTo(path, { strokeDashoffset: 1 }, { strokeDashoffset: 0, duration: 0.5, ease: "power2.inOut", immediateRender: false }, 28.5);
      out(a.concat(b1, b2), 29.45);
      T.fromTo(ul, { opacity: 1 }, { opacity: 0, duration: 0.3, immediateRender: false }, 29.45);
    }

    /* ============ 13 · contact (29.6 – 31.2 s, holds 6 s on autoplay) */
    {
      const s13 = q(".s13");
      T.set(s13, { visibility: "visible" }, 29.5);
      fin([q(".kick", s13)], 29.6);
      const hl = q(".s13-hl");
      inn(chars(hl), 29.65, { s: 0.03 });
      const stop13 = anchor(q(".stop", hl), "stop");
      fly(29.75, 0.45, { ...stop13, size: stop13.s }, { lift: 0.35 });
      land(30.2, stop13, stop13.s);
      fin(qa(".links li", s13), 29.95, { s: 0.05, y: 14 });
      const pr = G.pr;
      const size = Math.max(pr.w, pr.h) * 1.12;
      Object.assign(el.arc.style, { left: `${pr.x + pr.w / 2 - size / 2}px`, top: `${pr.y + pr.h / 2 - size / 2}px`, width: `${size}px`, height: `${size}px` });
      T.fromTo(el.arc, { opacity: 0 }, { opacity: 0.9, duration: 0.6, immediateRender: false }, 29.9);
      holds.push({ t: 30.6, d: 6 });
      // 14 · everything leaves into the dot
      out(chars(hl), 31.0);
      fout(qa(".links li", s13).concat([q(".kick", s13)]), 31.0);
      T.set(s13, { visibility: "hidden" }, 31.45);
      T.fromTo(el.arc, { opacity: 0.9 }, { opacity: 0, duration: 0.3, immediateRender: false }, 31.0);
      T.fromTo(S.grid, { pull: 0 }, { pull: 1, duration: 0.8, ease: "power2.in", immediateRender: false }, 31.1);
      T.set(S.portrait, { on: 0 }, 31.1);
      fly(31.15, 0.5, { x: pr.x + pr.w * 0.5, y: pr.y + pr.h * 0.45, size: DS * 1.3 }, { lift: 0.2 });
      squash(31.9, 0.8, 0.4);
      // the black ground shrinks back into the dot: light again
      ride(31.95, 0.55, { ...C, size: DS }, "expo.inOut");
      T.set(el.cover, { x: pr.x + pr.w * 0.5, y: pr.y + pr.h * 0.45, scale: (Math.hypot(W, H) * 2.2) / 100 }, 31.9);
      T.set(el.bg, { backgroundColor: LIGHT }, 31.92);
      const cs = (Math.hypot(W, H) * 2.2) / 100;
      T.fromTo(
        el.cover,
        { x: pr.x + pr.w * 0.5, y: pr.y + pr.h * 0.45, scale: cs },
        { x: C.x, y: C.y, scale: 0, duration: 0.55, ease: "expo.inOut", immediateRender: false },
        31.95,
      );
      T.set(root, { attr: { "data-theme": "light" } }, 32.2);
    }

    /* ============ footer: the reel ends here (no loop) and the dot becomes the full stop of the name */
    {
      const sf = q(".sf");
      T.set(sf, { visibility: "visible" }, 32.5);
      const fh = q(".sf-hl");
      inn(chars(fh), 32.5, { s: 0.03 });
      fin(qa(".sf .fade"), 32.65, { s: 0.06, y: 16 });
      const stopF = anchor(q(".stop", fh), "stop");
      fly(32.6, 0.45, { ...stopF, size: stopF.s }, { lift: 0.4 });
      land(33.05, stopF, stopF.s);
    }

    /* ---------------- initial state, set after measuring (everything hidden) */
    gsap.set(qa(".hl .c"), { yPercent: 140 });
    gsap.set(qa(".s4-fill .c"), { yPercent: 0, opacity: 0 });
    gsap.set(qa(".fade, .cap, .links li, .ui, .s5-scan, .s5-vis, .ring-svg"), { autoAlpha: 0 });
    gsap.set(qa(".gh"), { scaleX: 0 });
    gsap.set(qa(".gv"), { scaleY: 0 });

    const AT = 15.95;
    const SH = skillHops.length && skillStop ? 0.24 * skillHops.length + 0.3 : 0;
    if (SH && skillStop) {
      T.shiftChildren(SH, true, AT);
      holds = holds.map((h) => (h.t > AT ? { ...h, t: h.t + SH } : h));
      // the dot leaves the full stop, bounces on skill after skill, and comes back to be the full stop
      Object.assign(cur, { x: skillStop.x, y: skillStop.y, size: skillStop.s });
      const hs = DS * 1.1;
      let th = AT;
      skillHops.forEach(({ tile, name, p }) => {
        fly(th, 0.17, { ...p, size: hs }, { lift: 0.5, ease: "power2.inOut" });
        squash(th + 0.17, 0.9, 0.26);
        burst(th + 0.17, p, hs * 1.8);
        T.fromTo(tile, { scale: 1 }, { keyframes: [{ scale: 1.14, duration: 0.07 }, { scale: 1, duration: 0.22, ease: "back.out(3)" }], immediateRender: false }, th + 0.17);
        T.fromTo(name, { color: PAPER }, { color: ACCENT, duration: 0.1, immediateRender: false }, th + 0.17);
        th += 0.24;
      });
      fly(th, 0.22, { ...skillStop, size: skillStop.s }, { lift: 0.5 });
      land(th + 0.22, skillStop, skillStop.s, false);
    }
    dur = 33.6 + SH;
    T.set({}, {}, dur);
    jumps = { work: 8.6, about: 5.9, experience: 17.9 + SH, contact: 30.4 + SH };
    navRanges = [
      { name: "about", from: 3.4, to: 7.2 },
      { name: "work", from: 7.2, to: 11.2 },
      { name: "experience", from: 16.55 + SH, to: 18.6 + SH },
      { name: "contact", from: 29.5 + SH, to: 31.45 + SH },
    ];
  }

  /* ================================================================ RENDER */
  function drawDot() {
    const { x, y, size, st, ang, sq } = D;
    const s = size / 200;
    el.dot.style.transform =
      `translate3d(${x.toFixed(2)}px,${y.toFixed(2)}px,0) rotate(${ang}rad) scale(${st},${1 / st}) rotate(${-ang}rad) ` +
      `scale(${(s * (1 + sq)).toFixed(5)},${(s * (1 - sq)).toFixed(5)})`;
  }

  function drawFront() {
    const g = G;
    fctx.setTransform(g.dpr, 0, 0, g.dpr, 0, 0);
    fctx.clearRect(0, 0, g.W, g.H);
    // sand
    const sd = S.sand;
    if (sd.alpha > 0.001) {
      const { box, gx, mask, fill, n } = g.sand;
      fctx.save();
      fctx.globalAlpha = sd.alpha;
      fctx.translate(sd.fx, sd.fy);
      fctx.scale(sd.zoom, sd.zoom);
      fctx.translate(-sd.fx, -sd.fy);
      const fx = fill.getContext("2d")!;
      fx.globalCompositeOperation = "source-over";
      fx.clearRect(0, 0, fill.width, fill.height);
      fx.drawImage(mask, 0, 0);
      fx.globalCompositeOperation = "source-in";
      fx.fillStyle = ACCENT;
      const lvl = fill.height * (1 - sd.fill * 0.96);
      fx.fillRect(0, lvl, fill.width, fill.height - lvl);
      fctx.drawImage(fill, box.x, box.y, box.w, box.h);
      // falling grains
      const levelY = box.y + box.h * (1 - sd.fill * 0.96);
      const top = -20;
      fctx.fillStyle = ACCENT;
      for (let i = 0; i < n; i++) {
        const off = hash(i + 1);
        const t = sd.flow * 0.9 - off;
        if (t < 0) continue;
        const f = t % 1;
        const y = top + f * f * (levelY - top);
        if (y > levelY) continue;
        const x = gx + (hash(i * 7.3) - 0.5) * box.w * 0.16 + Math.sin(f * 6 + i) * 1.5;
        const r = 1.2 + hash(i * 3.1) * 1.6;
        fctx.fillRect(x - r, y - r, r * 2, r * 2);
      }
      fctx.restore();
    }
    // impact bursts: 12 short radiating lines
    for (const b of bursts) {
      const u = b.o.u;
      if (u <= 0 || u >= 1) continue;
      fctx.save();
      fctx.strokeStyle = ACCENT;
      fctx.globalAlpha = 1 - u * 0.7;
      fctx.lineWidth = 2.2 * (1 - u) + 0.4;
      fctx.lineCap = "round";
      fctx.beginPath();
      for (let k = 0; k < 12; k++) {
        const a = (k / 12) * Math.PI * 2 + 0.26;
        const r1 = b.r * (0.55 + 0.9 * u);
        const r2 = r1 + b.r * 0.6 * (1 - u) + 1;
        fctx.moveTo(b.x + Math.cos(a) * r1, b.y + Math.sin(a) * r1);
        fctx.lineTo(b.x + Math.cos(a) * r2, b.y + Math.sin(a) * r2);
      }
      fctx.stroke();
      fctx.restore();
    }
    // paper plane on a dashed path
    const pl = S.plane;
    if (pl.fade > 0.001 && pl.p > 0 && g.plane.length === 4) {
      const [p0, p1, p2, p3] = g.plane;
      const at = (t: number) => {
        const k = 1 - t;
        return {
          x: k * k * k * p0.x + 3 * k * k * t * p1.x + 3 * k * t * t * p2.x + t * t * t * p3.x,
          y: k * k * k * p0.y + 3 * k * k * t * p1.y + 3 * k * t * t * p2.y + t * t * t * p3.y,
        };
      };
      fctx.save();
      fctx.globalAlpha = pl.fade;
      fctx.strokeStyle = PAPER;
      fctx.lineWidth = 1.5;
      fctx.setLineDash([6, 7]);
      fctx.beginPath();
      const steps = 60;
      for (let i = 0; i <= steps; i++) {
        const p = at((i / steps) * pl.p);
        if (i) fctx.lineTo(p.x, p.y);
        else fctx.moveTo(p.x, p.y);
      }
      fctx.stroke();
      fctx.setLineDash([]);
      const h = at(pl.p);
      const h2 = at(Math.max(0, pl.p - 0.01));
      const a = Math.atan2(h.y - h2.y, h.x - h2.x);
      fctx.translate(h.x, h.y);
      fctx.rotate(a);
      const s = g.phone ? 14 : 20;
      fctx.fillStyle = PAPER;
      fctx.beginPath();
      fctx.moveTo(s, 0);
      fctx.lineTo(-s * 0.7, -s * 0.55);
      fctx.lineTo(-s * 0.35, 0);
      fctx.lineTo(-s * 0.7, s * 0.55);
      fctx.closePath();
      fctx.fill();
      fctx.restore();
    }
  }

  function drawBack() {
    const g = G;
    bctx.setTransform(g.dpr, 0, 0, g.dpr, 0, 0);
    bctx.clearRect(0, 0, g.W, g.H);
    const gr = S.grid;
    if (gr.split <= 0 || gr.pull >= 1 || !g.grid) return;
    const { xs, ys, order, dist, val, g0, maxD, r0, sp } = g.grid;
    const N = order.length;
    const L = gr.split * Math.log2(N);
    const R = gr.wave * (maxD + sp * 8);
    const gx0 = xs[g0], gy0 = ys[g0];
    const grey = new Path2D();
    const white = new Path2D();
    const TAU = Math.PI * 2;
    for (let k = 1; k < N; k++) {
      const a = clamp((L - Math.log2(k + 1)) / 1.2);
      if (a <= 0) break;
      const i = order[k];
      const e = 1 - (1 - a) ** 3;
      let x = lerp(gx0, xs[i], e);
      let y = lerp(gy0, ys[i], e);
      let r = r0 * e;
      let lit = false;
      if (R > 0) {
        const d = dist[i];
        const t = clamp((R - d) / (sp * 6));
        const target = sp * 0.5 * val[i];
        r = lerp(r, target, t);
        const bump = Math.exp(-(((d - R) / (sp * 2.4)) ** 2));
        r += bump * sp * 0.34 * (1 - gr.wave * 0.5);
        lit = t > 0.3 || bump > 0.35;
      }
      if (r < 0.25) continue;
      const p = lit ? white : grey;
      p.moveTo(x + r, y);
      p.arc(x, y, r, 0, TAU);
    }
    bctx.fillStyle = "#6a6a6a";
    bctx.fill(grey);
    bctx.fillStyle = PAPER;
    bctx.fill(white);
    const pr = g.pr;
    // at the end every dot of the portrait is pulled into the red dot, nearest first
    if (gr.pull > 0) {
      const src = DOTS_BOLD;
      const k = pr.w / CROP.w;
      const every = g.phone ? 2 : 1;
      const pulled = new Path2D();
      const reach = Math.hypot(Math.max(pr.x + pr.w - D.x, D.x - pr.x), Math.max(pr.y + pr.h - D.y, D.y - pr.y)) || 1;
      for (let i = 0; i < src.xs.length; i += every) {
        let x = pr.x + (src.xs[i] - CROP.x) * k, y = pr.y + (src.ys[i] - CROP.y) * k;
        // keep the pulled dots inside the same feathered crop
        const fu = (src.xs[i] - CROP.x) / CROP.w, fv = (src.ys[i] - CROP.y) / CROP.h;
        if (fv < 0 || fu < 0.03 || fu > 0.97 || fv > 0.97) continue;
        let r = src.rs[i] * k * (every === 2 ? 1.25 : 1);
        const delay = clamp(Math.hypot(x - D.x, y - D.y) / reach) * 0.45;
        const qn = clamp((gr.pull - delay) / 0.55);
        const qe = qn * qn;
        x = lerp(x, D.x, qe);
        y = lerp(y, D.y, qe);
        r *= 1 - qe;
        if (r < 0.25) continue;
        pulled.moveTo(x + r, y);
        pulled.arc(x, y, r, 0, TAU);
      }
      bctx.fillStyle = PAPER;
      bctx.fill(pulled);
    }
  }

  /* ================================================================ PLAYHEAD */
  let t = 0;
  let target = 0;
  // the reel moves only when the visitor scrolls (owner's request); the play button starts autoplay on demand
  let playing = false;
  let mode: "auto" | "scrub" = "scrub";
  let lastInput = -1e9;
  let holdUntil = 0;
  const held = new Set<number>();
  let lastRendered = -1;
  let ready = false;

  const navLinks = qa<HTMLAnchorElement>(".r-nav a");
  let navOn = "-";
  /** One frame of the animated portrait, as in animate.ts: intro time from the playhead, real dt for the spring. */
  let pFrameAt = 0;
  const drawPortrait = () => {
    const on = S.portrait.on > 0 && !!field;
    pCanvas.style.visibility = on ? "visible" : "hidden";
    const now = performance.now();
    let dt = pFrameAt ? Math.max(0, now - pFrameAt) / 1000 : 1 / 60;
    pFrameAt = now;
    if (!on || !field) {
      pPending = pPrev = null;
      return;
    }
    const time = S.portrait.t;
    if (pPending) {
      if (dt > 0.06) {
        field.update(time - 1 / 60, dt - 1 / 60);
        dt = 1 / 60;
      }
      const point = pPending;
      pPending = null;
      const fresh = !pPrev || point.press || point.at - pPrev.at > 155;
      const start = fresh || !pPrev ? point : pPrev;
      const travel = Math.hypot(point.x - start.x, point.y - start.y);
      const gain = fresh ? 1 : Math.min(1, travel / 58);
      if (gain > 0) field.scatter(start.x, start.y, point.x, point.y, SCATTER, gain);
      pPrev = point;
      pMoving = true;
    }
    if (time === pLastT && !pMoving) return;
    // update() reports "still moving" for the whole intro, so in the intro only a scatter keeps frames coming
    const running = field.update(time, dt);
    pMoving = running && (time >= INTRO_SECONDS || pMoving);
    pLastT = time;
    drawDots(field, pImage.data, PSCALE, pPixels, pInk);
    pctx.putImageData(pImage, 0, 0);
  };
  const portraitPoint = (e: PointerEvent): PSample | null => {
    if (!e.isPrimary || S.portrait.on <= 0) return null;
    const box = pCanvas.getBoundingClientRect();
    if (!box.width || !box.height) return null;
    const x = ((e.clientX - box.left) * ART_W) / box.width;
    const y = ((e.clientY - box.top) * ART_H) / box.height;
    if (x < -SCATTER || y < -SCATTER || x > ART_W + SCATTER || y > ART_H + SCATTER) return null;
    return { x, y, at: performance.now(), press: e.type === "pointerdown" || Boolean(pPending?.press) };
  };
  const onPortraitPointer = (e: PointerEvent) => {
    const p = portraitPoint(e);
    if (p) pPending = p;
  };
  const onPortraitLeave = () => (pPrev = null);
  const render = (force = false) => {
    if (!tl) return;
    if (force || t !== lastRendered) {
      tl.time(t, false);
      lastRendered = t;
    }
    drawDot();
    drawBack();
    drawPortrait();
    drawFront();
    el.prog.style.transform = `scaleX(${(t / dur).toFixed(4)})`;
    const on = navRanges.find((r) => t >= r.from && t < r.to)?.name ?? "";
    if (on !== navOn) {
      navOn = on;
      navLinks.forEach((a) => {
        const hit = a.dataset.jump === on;
        a.classList.toggle("on", hit);
        if (hit) a.setAttribute("aria-current", "true");
        else a.removeAttribute("aria-current");
      });
    }
  };

  const tick = (_time: number, deltaMs: number) => {
    if (!ready) return;
    const dt = Math.min(0.05, deltaMs / 1000);
    const now = performance.now();
    if (mode === "scrub" && playing && now - lastInput > 3000) mode = "auto";
    if (mode === "auto" && playing) {
      if (now >= holdUntil) {
        let nt = t + dt;
        for (const h of holds) {
          if (t < h.t && nt >= h.t && !held.has(h.t)) {
            nt = h.t;
            holdUntil = now + h.d * 1000;
            held.add(h.t);
            break;
          }
        }
        t = nt;
      }
      target = t;
    } else {
      const diff = target - t;
      t = Math.abs(diff) < 0.0004 ? target : t + diff * Math.min(1, dt * 7);
    }
    // the reel ends on the footer: it never loops back to the start
    if (t >= dur) {
      t = target = dur;
      if (playing) setPlaying(false);
    }
    for (const h of holds) if (t < h.t - 0.5) held.delete(h.t);
    render();
  };

  const nudge = (d: number) => {
    if (mode === "auto") target = t;
    mode = "scrub";
    lastInput = performance.now();
    holdUntil = 0;
    target += d;
    if (target < 0) target = 0;
    if (target > dur) target = dur;
  };

  /* ------------------------------------------------------------ input */
  const onWheel = (e: WheelEvent) => {
    e.preventDefault();
    const k = e.deltaMode === 1 ? 32 : e.deltaMode === 2 ? root.clientHeight : 1;
    nudge(clamp(e.deltaY * k, -240, 240) * 0.0034);
  };
  let ty = 0;
  let touching = false;
  let onPortrait = false;
  const onTouchStart = (e: TouchEvent) => {
    touching = true;
    ty = e.touches[0].clientY;
    const b = pCanvas.getBoundingClientRect();
    const tx = e.touches[0].clientX;
    onPortrait = S.portrait.on > 0 && tx > b.left && tx < b.right && ty > b.top && ty < b.bottom;
  };
  const onTouchMove = (e: TouchEvent) => {
    if (!touching) return;
    const y = e.touches[0].clientY;
    if (!onPortrait) nudge((ty - y) * 0.012);
    ty = y;
  };
  const onTouchEnd = () => (touching = false);
  const onKey = (e: KeyboardEvent) => {
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    const fwd = ["ArrowDown", "ArrowRight", "PageDown"];
    const back = ["ArrowUp", "ArrowLeft", "PageUp"];
    if (fwd.includes(e.key)) nudge(1);
    else if (back.includes(e.key)) nudge(-1);
    else if (e.key === "Home") nudge(-t);
    else return;
    e.preventDefault();
  };
  const jump = (name: string) => {
    const to = jumps[name];
    if (to === undefined) return;
    nudge(to - (mode === "auto" ? t : target));
  };
  const onNav = (e: Event) => {
    if ((e.target as Element).closest(".sf-top")) {
      e.preventDefault();
      held.clear();
      nudge(loopTo - (mode === "auto" ? t : target));
      return;
    }
    const a = (e.target as Element).closest<HTMLAnchorElement>("[data-jump]");
    if (!a) return;
    e.preventDefault();
    jump(a.dataset.jump || "");
  };
  const setPlaying = (v: boolean) => {
    playing = v;
    el.play.setAttribute("aria-pressed", String(!v));
    el.play.setAttribute("aria-label", v ? "Pause" : "Play");
    if (v) {
      mode = "auto";
      holdUntil = 0;
    } else {
      target = t;
      mode = "scrub";
    }
  };
  const onPlay = () => setPlaying(!playing);

  /* ------------------------------------------------------------ (re)build */
  const originals = new Map<Element, string>();
  qa(".ui-matched, .ui-diff, .ui-pct, .s11-val").forEach((n) => originals.set(n, n.textContent || ""));
  const rebuild = () => {
    const keep = t;
    tl?.kill();
    holds = [];
    gsap.set(qa("*"), { clearProps: "all" });
    root.setAttribute("data-theme", "light");
    gsap.set([el.bg], { backgroundColor: LIGHT });
    originals.forEach((v, n) => (n.textContent = v));
    build();
    lastRendered = -1;
    // render forward from 0 so every tween records its start state in order
    tl!.time(0, false);
    t = keep;
    target = keep;
    render(true);
  };

  let resizeTimer = 0;
  const onResize = () => {
    clearTimeout(resizeTimer);
    resizeTimer = window.setTimeout(rebuild, 180);
  };

  window.addEventListener("wheel", onWheel, { passive: false });
  root.addEventListener("touchstart", onTouchStart, { passive: true });
  root.addEventListener("touchmove", onTouchMove, { passive: true });
  root.addEventListener("touchend", onTouchEnd);
  window.addEventListener("keydown", onKey);
  root.addEventListener("pointermove", onPortraitPointer);
  root.addEventListener("pointerdown", onPortraitPointer);
  root.addEventListener("pointerleave", onPortraitLeave);
  root.addEventListener("pointercancel", onPortraitLeave);
  window.addEventListener("resize", onResize);
  root.addEventListener("click", onNav);
  el.play.addEventListener("click", onPlay);
  gsap.ticker.add(tick);

  let alive = true;
  const fontsReady = document.fonts?.ready ?? Promise.resolve();
  Promise.race([fontsReady, new Promise((r) => setTimeout(r, 2500))]).then(() => {
    if (!alive) return;
    rebuild();
    root.classList.add("ready");
    ready = true;
    // test hook: window.__reel.seek(seconds) freezes the reel at a moment (used for screenshots)
    (window as unknown as { __reel: object }).__reel = {
      dur,
      seek: (v: number) => {
        setPlaying(false);
        t = target = v;
        render(true);
      },
    };
    // deep link: /#contact etc. starts at that scene
    const h = location.hash.replace("#", "");
    // open on the dot itself (it has grown in by loopTo), since nothing moves until the visitor scrolls
    t = target = h && jumps[h] !== undefined ? jumps[h] : loopTo;
    render(true);
  });
  document.fonts?.addEventListener?.("loadingdone", onResize);

  return () => {
    alive = false;
    gsap.ticker.remove(tick);
    tl?.kill();
    window.removeEventListener("wheel", onWheel);
    root.removeEventListener("touchstart", onTouchStart);
    root.removeEventListener("touchmove", onTouchMove);
    root.removeEventListener("touchend", onTouchEnd);
    window.removeEventListener("keydown", onKey);
    root.removeEventListener("pointermove", onPortraitPointer);
    root.removeEventListener("pointerdown", onPortraitPointer);
    root.removeEventListener("pointerleave", onPortraitLeave);
    root.removeEventListener("pointercancel", onPortraitLeave);
    window.removeEventListener("resize", onResize);
    root.removeEventListener("click", onNav);
    el.play.removeEventListener("click", onPlay);
    document.fonts?.removeEventListener?.("loadingdone", onResize);
    clearTimeout(resizeTimer);
  };
}
