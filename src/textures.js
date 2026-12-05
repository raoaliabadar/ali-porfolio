import * as THREE from 'three';

export function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return [c, c.getContext('2d')];
}
export function canvasTex(c, srgb = true) {
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}
export function rr(g, x, y, w, h, r) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}

// repeatable pseudo-random number in 0..1 for a pair of numbers
const hash = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };

const C = {
  ink: '#1f1b16', mut: '#7a7166', green: '#8a6a3d', green2: '#a8834f', terra: '#c4a272', gold: '#e2d2b2',
  paper: '#fdfbf7', card: '#ffffff', line: '#ece5d9',
};
// same faces as the page, so the laptop screen reads as part of the site
const SANS = 'Inter, "Helvetica Neue", Arial, sans-serif';
const SERIF = '"Inter Tight", "Helvetica Neue", Arial, sans-serif';

// ---------- small text label texture ----------
export function labelTexture(text, { color = '#f2f2f2', size = 54, weight = 600, w = 128, h = 128, font = SANS } = {}) {
  const [c, g] = makeCanvas(w, h);
  g.fillStyle = color;
  g.font = `${weight} ${size}px ${font}`;
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(text, w / 2, h / 2 + 3);
  return canvasTex(c);
}

// ---------- speaker grille (dots) ----------
export function grilleTexture() {
  const [c, g] = makeCanvas(64, 512);
  g.clearRect(0, 0, 64, 512);
  g.fillStyle = 'rgba(20,20,22,0.75)';
  for (let y = 6; y < 512; y += 9) for (let x = 6; x < 64; x += 9) {
    g.beginPath(); g.arc(x + ((y / 9) % 2) * 4, y, 1.7, 0, 7); g.fill();
  }
  return canvasTex(c);
}

// ---------- brushed metal roughness/colour noise ----------
export function brushedTexture(base = '#c8cbd0') {
  const [c, g] = makeCanvas(512, 512);
  g.fillStyle = base; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 2200; i++) {
    const y = Math.random() * 512;
    const a = Math.random() * 0.06;
    g.strokeStyle = Math.random() < 0.5 ? `rgba(255,255,255,${a})` : `rgba(0,0,0,${a})`;
    g.lineWidth = Math.random() * 1.2;
    g.beginPath(); g.moveTo(0, y); g.lineTo(512, y + (Math.random() - 0.5) * 2); g.stroke();
  }
  const t = canvasTex(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

// ---------- Laptop screen: workbook views (all figures are labelled sample data) ----------
export function createScreen() {
  const W = 1280, H = 832;
  const [c, g] = makeCanvas(W, H);
  const tex = canvasTex(c);
  const invoices = [
    ['INV-001', 'Client A', 'Paid'], ['INV-002', 'Client B', 'Paid'], ['INV-003', 'Client C', 'Sent'],
    ['INV-004', 'Client D', 'Overdue'], ['INV-005', 'Client E', 'Draft'],
  ];
  const flow = [
    'Agreement signed', 'Client record created in CRM', 'Billing details added',
    'Project space set up', 'First invoice drafted', 'Welcome email sent',
  ];
  const series = Array.from({ length: 26 }, (_, i) =>
    0.3 + 0.2 * Math.sin(i * 0.5) + i * 0.019 + Math.sin(i * 1.7) * 0.04);
  const ease = (x) => 1 - Math.pow(1 - Math.min(1, Math.max(0, x)), 3);

  function wrap(text, maxW) {
    const words = text.split(' '); const out = []; let cur = '';
    for (const w of words) {
      const t = cur ? cur + ' ' + w : w;
      if (g.measureText(t).width > maxW && cur) { out.push(cur); cur = w; } else cur = t;
    }
    if (cur) out.push(cur);
    return out.length ? out : [''];
  }

  // ---------- portal: the next section (Toolkit) opens inside the screen as the view dives in ----------
  // p (0..1, scroll-driven): a cream page opens from the centre over the dashboard, then its heading, the
  // skills line and the four cards rise in. Same copy as the HTML #skills section, so the page carries on.
  // On phones only a tall strip in the middle of the screen is in view, so the page is laid out in that column.
  let portal = 0, narrow = false;
  const setPortal = (v, phone = false) => { portal = v; narrow = phone; };
  const CREAM = '#f4ecdc';
  const SKILLS = 'Bank reconciliation  •  General ledger  •  Financial statement analysis  •  Cash flow management  •  Inventory accounting  •  Expense reports  •  ';
  const INTRO = 'The accounting skills on my CV, and the software I use at work, grouped by what it is for.';
  const CARDS = [
    ['3', 'CRM', 'HubSpot, Zoho CRM, GoHighLevel'], ['3', 'Billing & payments', 'Stripe, HoneyBook, Dubsado'],
    ['5', 'Projects & support', 'Jira, Confluence, Trello, Intercom, Slack'], ['5', 'Records & data', 'Microsoft Excel (advanced), Google Workspace, Baserow, Retool, Auth0'],
  ];
  // wide: four cards in a row (like the desktop page); narrow: a 330px column with a 2 × 2 grid (like the phone page)
  // (kept inside the part of the screen still in view once it covers the window, below the nav)
  const WIDE = {
    head: [110, 252, 120], intro: [800, 190, 360, 19, 28], band: [268, 358, 336, 66],
    card: (i) => { const cw = (W - 220 - 66) / 4; return [110 + i * (cw + 22), 396, cw, 222]; },
    cardType: { r: 24, pad: 24, n: [56, 74], tools: 22, title: [20, 118], list: [15, 150, 22] },
  };
  const NX = W / 2 - 165;
  const NARROW = {
    head: [NX, 160, 64], intro: [NX, 196, 330, 15, 22], band: [292, 352, 336, 40],
    card: (i) => [NX + (i % 2) * 171, 380 + Math.floor(i / 2) * 186, 159, 172],
    cardType: { r: 18, pad: 14, n: [42, 52], tools: 16, title: [14, 86], list: [12, 108, 17] },
  };
  // ---------- spreadsheet tunnel: the dive flies down a corridor whose walls are worksheet cells ----------
  // Walls are drawn in one-point perspective: a point at depth d sits at scale s = 0.5 / d from the centre
  // (s = 1 is the edge of the screen). Only words, cell names and signs: no figures, so nothing reads as a claim.
  const TUN_WORDS = ['Debit', 'Credit', 'Balance', '=SUM(B2:B9)', 'Ledger', 'Journal', 'Reconciled ✓', 'Invoice', 'Paid', 'Cash flow',
    'Accrual', 'Opening', 'Closing', 'Bank', 'Matched ✓', 'Expense', 'Payable', '=B4-C4', 'Receivable', 'Budget', 'Month-end', 'Posted'];
  const SIGNS = ['Σ', '%', '+', '=', 'Dr', 'Cr', '✓', '÷', '×', '−'];
  const COLS = 8, ROWS = 5, SP = 0.55, NEAR = 0.5;
  // a point on wall w (0 top, 1 bottom, 2 left, 3 right); t runs -1..1 across the wall, s is the depth scale
  const wallPt = (w, t, s, cx, cy) => {
    const hw = W / 2, hh = H / 2;
    if (w < 2) return [cx + t * hw * s, cy + (w ? 1 : -1) * hh * s];
    return [cx + (w === 3 ? 1 : -1) * hw * s, cy + t * hh * s];
  };
  // words are rendered once at 64px and then drawn scaled: fillText at a new size every frame was the slow part
  const glyphs = new Map();
  document.fonts?.addEventListener('loadingdone', () => glyphs.clear()); // re-render once the web fonts arrive
  function glyph(text, weight, face, color) {
    const key = text + weight + face + color;
    let c = glyphs.get(key);
    if (!c) {
      if (glyphs.size > 400) glyphs.clear();
      const f = `${weight} 64px ${face}`;
      g.font = f;
      const w = Math.ceil(g.measureText(text).width) + 8;
      const [cv, cg] = makeCanvas(w, 84);
      cg.font = f; cg.fillStyle = color; cg.textAlign = 'center'; cg.textBaseline = 'middle';
      cg.fillText(text, w / 2, 44);
      glyphs.set(key, c = cv);
    }
    return c;
  }
  // draw a cached word centred at the current origin, `size` px tall (as a font size)
  const stamp = (c, size) => { const k = size / 64; g.drawImage(c, (-c.width / 2) * k, -42 * k, c.width * k, 84 * k); };
  function drawTunnel(z, time) {
    const cx = W / 2 + Math.sin(time * 0.6) * 10, cy = H / 2 + Math.cos(time * 0.5) * 6; // a slight drift, like flying
    // depth fog: paper near the viewer, glowing cream at the far end
    const bg = g.createRadialGradient(cx, cy, 8, cx, cy, W * 0.62);
    bg.addColorStop(0, '#fffaf0'); bg.addColorStop(0.16, '#f4ecdc'); bg.addColorStop(0.55, '#f7f1e6'); bg.addColorStop(1, '#fdfbf7');
    g.fillStyle = bg; g.fillRect(0, 0, W, H);
    const f = ((z % SP) + SP) % SP, base = Math.floor(z / SP);
    const ring = (i) => NEAR + i * SP - f; // depth of the i-th row line ahead
    // cells, far to near, so the near ones sit on top: selected cells, then their words
    g.textAlign = 'center'; g.textBaseline = 'middle';
    for (let i = 14; i >= 0; i--) {
      const d0 = Math.max(NEAR, ring(i)), d1 = ring(i + 1);
      if (d1 <= NEAR) continue;
      const s0 = NEAR / d0, s1 = NEAR / d1, sm = NEAR / ((d0 + d1) / 2), row = base + i;
      for (let w = 0; w < 4; w++) {
        const n = w < 2 ? COLS : ROWS;
        for (let j = 0; j < n; j++) {
          const h = hash(row * 1.3 + w * 17.1, j * 3.7 + w);
          const t0 = -1 + (2 * j) / n, t1 = t0 + 2 / n;
          if (h > 0.9) { // a selected cell, as in a worksheet: caramel tint and a firm border
            const a = wallPt(w, t0, s0, cx, cy), b = wallPt(w, t1, s0, cx, cy), c = wallPt(w, t1, s1, cx, cy), e = wallPt(w, t0, s1, cx, cy);
            g.beginPath(); g.moveTo(...a); g.lineTo(...b); g.lineTo(...c); g.lineTo(...e); g.closePath();
            g.fillStyle = `rgba(168,131,79,${0.2 * Math.min(1, sm * 1.4)})`; g.fill();
            g.strokeStyle = `rgba(138,106,61,${0.85 * Math.min(1, sm * 1.4)})`; g.lineWidth = 3 * sm; g.stroke();
          }
          const fs = 30 * sm;
          if (fs < (narrow ? 13 : 10) || h < 0.45) continue; // words too small to read are skipped (text is the costly part)
          // the word lies on its wall: squashed across the depth direction
          const [mx, my] = wallPt(w, (t0 + t1) / 2, sm, cx, cy);
          if (narrow && Math.abs(mx - W / 2) > 300) continue; // phones only see a middle strip of the screen
          const along = Math.abs(w < 2 ? (s0 - s1) * H / 2 : (s0 - s1) * W / 2);
          const sq = Math.max(0.25, Math.min(1, along / (fs * 2)));
          // some cells show their own reference (column letter + row), the rest a word from the books
          const ref = h > 0.45 && h < 0.6;
          const word = ref ? String.fromCharCode(65 + ((j + w * 3) % 8)) + row : TUN_WORDS[Math.floor(h * 997) % TUN_WORDS.length];
          g.save(); g.translate(mx, my);
          if (w < 2) g.scale(1, sq); else g.scale(sq, 1);
          g.globalAlpha = Math.min(1, sm * 1.6) * (h > 0.9 ? 1 : 0.75);
          stamp(glyph(word, h > 0.9 ? 700 : 500, ref ? SANS : SERIF, h > 0.9 ? C.green : ref ? C.mut : C.ink), fs);
          g.restore();
        }
      }
    }
    g.globalAlpha = 1;
    // grid: the row lines (rings) and the column lines running into the distance
    g.lineWidth = 1.5;
    for (let i = 0; i < 16; i++) {
      const d = ring(i); if (d <= NEAR) continue;
      const s = NEAR / d;
      g.strokeStyle = `rgba(110,98,84,${Math.min(0.6, s * 0.9)})`;
      g.strokeRect(cx - (W / 2) * s, cy - (H / 2) * s, W * s, H * s);
    }
    const far = NEAR / ring(16);
    g.strokeStyle = 'rgba(110,98,84,0.4)';
    g.beginPath();
    for (let w = 0; w < 4; w++) {
      const n = w < 2 ? COLS : ROWS;
      for (let j = 0; j <= n; j++) {
        const t = -1 + (2 * j) / n;
        g.moveTo(...wallPt(w, t, 1.2, cx, cy)); g.lineTo(...wallPt(w, t, far, cx, cy));
      }
    }
    g.stroke();
    // signs stream out of the far end and fly past
    for (let i = 0; i < 22; i++) {
      const r = (time * 0.32 + z * 0.06 + hash(i, 4.2)) % 1, ang = hash(i, 9.1) * Math.PI * 2;
      const dist = 18 * Math.pow(45, r), sz = 0.35 + r * 2.2;
      g.save();
      g.translate(cx + Math.cos(ang) * dist, cy + Math.sin(ang) * dist * 0.72); g.scale(sz, sz);
      g.globalAlpha = Math.sin(Math.PI * r) * 0.55;
      stamp(glyph(SIGNS[i % SIGNS.length], 600, SERIF, i % 3 ? C.ink : C.green), 40);
      g.restore();
    }
    g.globalAlpha = 1;
  }

  // cream cells flip in from the far end outwards and tile the next page
  const GC = 16, GR = 10;
  function drawCells(pa) {
    if (pa >= 1) { g.fillStyle = CREAM; g.fillRect(0, 0, W, H); return; } // every cell has landed
    const cw = W / GC, ch = H / GR;
    for (let r = 0; r < GR; r++) for (let c = 0; c < GC; c++) {
      const dx = (c + 0.5) / GC - 0.5, dy = (r + 0.5) / GR - 0.5;
      const dn = Math.min(1, Math.hypot(dx, dy * 0.75) / 0.6) * 0.62 + hash(c, r) * 0.08;
      const k = ease((pa - dn) / 0.3);
      if (k <= 0) continue;
      // each cell flips over on its horizontal axis (like a split-flap board), paper side first, then cream
      const x = c * cw, h = ch * Math.abs(Math.cos(Math.PI * (1 - k))), y = r * ch + (ch - h) / 2;
      g.fillStyle = k < 0.5 ? '#fdfbf7' : CREAM; g.fillRect(x, y, cw + 1, h + 1);
      if (k < 1) { g.strokeStyle = `rgba(110,98,84,${0.45 * (1 - k)})`; g.lineWidth = 1.5; g.strokeRect(x + 0.75, y, cw - 1.5, h); }
    }
  }

  function drawPortal(p, time) {
    const L = narrow ? NARROW : WIDE;
    // p 0 → 0.16: a window into the tunnel opens from the centre over the dashboard
    // p 0 → 0.62: flying down the tunnel (scrolling flies faster); p 0.4 → 0.68: cells tile the page; then the content
    const o = ease(p / 0.16), pa = (p - 0.4) / 0.26;
    if (pa < 1) {
      const w = 60 + W * o, h = 40 + H * o;
      g.save();
      g.fillStyle = `rgba(30,22,12,${0.25 * (1 - o)})`; g.fillRect(0, 0, W, H); // the dashboard dims behind it
      rr(g, (W - w) / 2, (H - h) / 2, w, h, 36 * (1 - o)); g.clip();
      drawTunnel(time * 0.45 + p * 10, time);
      g.restore();
    }
    if (pa > 0) drawCells(pa);
    if (pa < 1.15) return;
    const rise = (a, b) => { const k = ease((p - a) / (b - a)); return [k, (1 - k) * 46]; };
    g.textBaseline = 'alphabetic'; g.textAlign = 'left';
    // heading and intro line
    let [k, dy] = rise(0.7, 0.86);
    g.globalAlpha = k; g.fillStyle = C.ink; g.font = `600 ${L.head[2]}px ${SERIF}`;
    g.fillText('Toolkit.', L.head[0], L.head[1] + dy);
    const [ix, iy, iw, isz, ilh] = L.intro;
    g.font = `500 ${isz}px ${SANS}`; g.fillStyle = '#4a443b';
    wrap(INTRO, iw).forEach((ln, i) => g.fillText(ln, ix, iy + i * ilh + dy));
    // the skills line, sliding like the marquee on the page
    [k, dy] = rise(0.76, 0.92);
    const [b0, b1, by, bsz] = L.band;
    g.globalAlpha = k; g.strokeStyle = 'rgba(29,26,22,0.12)'; g.lineWidth = 1.5;
    g.beginPath(); g.moveTo(0, b0); g.lineTo(W, b0); g.moveTo(0, b1); g.lineTo(W, b1); g.stroke();
    g.font = `600 ${bsz}px ${SERIF}`; g.fillStyle = C.ink;
    const sw = g.measureText(SKILLS).width, sx = -((time * bsz) % sw);
    g.fillText(SKILLS + SKILLS, sx, by + dy);
    // the four cards
    const T = L.cardType;
    CARDS.forEach(([n, title, tools], i) => {
      [k, dy] = rise(0.8 + i * 0.04, 0.94 + i * 0.02);
      const [cx, cy0, cw, ch] = L.card(i), cy = cy0 + dy * 1.6, dark = i === 3;
      g.globalAlpha = k;
      // canvas shadow blur is slow on phones; the narrow layout gets a short one
      g.save(); g.shadowColor = 'rgba(40,30,16,0.18)'; g.shadowBlur = narrow ? 12 : 30; g.shadowOffsetY = narrow ? 6 : 14;
      g.fillStyle = dark ? '#1d1a16' : '#ffffff'; rr(g, cx, cy, cw, ch, T.r); g.fill(); g.restore();
      g.fillStyle = dark ? '#ffffff' : C.ink; g.font = `600 ${T.n[0]}px ${SERIF}`; g.fillText(n, cx + T.pad, cy + T.n[1]);
      const nw = g.measureText(n).width;
      g.font = `500 ${T.tools}px ${SANS}`; g.fillStyle = dark ? '#d6d0c8' : C.mut; g.fillText('tools', cx + T.pad + nw + 8, cy + T.n[1] - 2);
      g.font = `700 ${T.title[0]}px ${SANS}`; g.fillStyle = dark ? '#ffffff' : C.ink; g.fillText(title, cx + T.pad, cy + T.title[1]);
      g.font = `500 ${T.list[0]}px ${SANS}`; g.fillStyle = dark ? '#d6d0c8' : '#4a443b';
      wrap(tools, cw - T.pad * 2).forEach((ln, j) => g.fillText(ln, cx + T.pad, cy + T.list[1] + j * T.list[2]));
    });
    g.globalAlpha = 1;
  }
  function draw(time, power, bootT, mode, modeT) {
    // once the tunnel window has opened it covers the whole screen: don't draw the dashboard under it
    if (portal >= 0.17 && power && bootT > BOOT_END + BOOT_OUT) { drawPortal(portal, time); tex.needsUpdate = true; return; }
    drawBase(time, power, bootT, mode, modeT);
    if (portal > 0 && power) { drawPortal(portal, time); tex.needsUpdate = true; }
  }
  // ---------- boot screen: deep espresso, the monogram draws itself, the name rises letter by letter ----------
  const BOOT_END = 3.3, BOOT_OUT = 0.6;
  const NAME = 'Rao Ali Badar';
  const k01 = (x) => Math.min(1, Math.max(0, x));
  function drawBoot(bt) {
    // the panel lights from black into a deep warm glow
    g.fillStyle = '#040605'; g.fillRect(0, 0, W, H);
    g.globalAlpha = k01(bt / 0.5);
    const bg = g.createRadialGradient(W / 2, H * 0.42, 40, W / 2, H * 0.5, W * 0.75);
    bg.addColorStop(0, '#5a4631'); bg.addColorStop(0.45, '#382b1d'); bg.addColorStop(1, '#1a140d');
    g.fillStyle = bg; g.fillRect(0, 0, W, H);
    // a soft band of light passes across once
    const sweep = k01((bt - 0.2) / 1.6);
    if (sweep > 0 && sweep < 1) {
      const sx = -300 + sweep * (W + 600);
      const lg = g.createLinearGradient(sx - 220, 0, sx + 220, 0);
      lg.addColorStop(0, 'rgba(255,255,255,0)'); lg.addColorStop(0.5, 'rgba(250,242,226,0.10)'); lg.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = lg; g.fillRect(0, 0, W, H);
    }
    g.globalAlpha = 1;

    const cx = W / 2, cy = H / 2 - 110;
    // monogram: the rounded square is drawn as a line, then fills, then "RA" fades in
    const m = ease((bt - 0.25) / 0.9), S = 132, R = 34;
    if (m > 0) {
      g.save(); g.translate(cx, cy); g.scale(0.86 + 0.14 * m, 0.86 + 0.14 * m);
      const fillIn = k01((bt - 0.95) / 0.4);
      if (fillIn > 0) { g.fillStyle = `rgba(244,236,220,${0.16 * fillIn})`; rr(g, -S / 2, -S / 2, S, S, R); g.fill(); }
      const perim = 4 * (S - 2 * R) + 2 * Math.PI * R;
      g.setLineDash([perim]); g.lineDashOffset = perim * (1 - m);
      g.strokeStyle = '#f4ecdc'; g.lineWidth = 5; g.lineCap = 'round';
      rr(g, -S / 2, -S / 2, S, S, R); g.stroke();
      g.setLineDash([]);
      const ra = k01((bt - 0.8) / 0.4);
      g.globalAlpha = ra; g.fillStyle = '#ffffff'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.font = `600 58px ${SERIF}`; g.fillText('RA', 0, 4 + 10 * (1 - ra));
      g.globalAlpha = 1; g.restore();
    }

    // the name: each letter rises and fades in, left to right
    g.font = `600 74px ${SERIF}`; g.textBaseline = 'alphabetic'; g.textAlign = 'left';
    const widths = [...NAME].map((ch) => g.measureText(ch).width), total = widths.reduce((p, q) => p + q, 0) - 2 * (NAME.length - 1);
    let x = cx - total / 2;
    [...NAME].forEach((ch, i) => {
      const e = ease((bt - 1.05 - i * 0.045) / 0.4);
      g.globalAlpha = e; g.fillStyle = '#ffffff';
      g.fillText(ch, x, cy + 170 + 34 * (1 - e));
      x += widths[i] - 2;
    });
    // subtitle, letter-spaced
    const st = ease((bt - 1.75) / 0.5);
    g.globalAlpha = st; g.fillStyle = '#f4ecdc'; g.textAlign = 'center';
    g.font = `600 21px ${SANS}`;
    const sub = 'A C C O U N T I N G   &   F I N A N C E';
    g.fillText(sub, cx, cy + 222 + 10 * (1 - st));
    g.globalAlpha = 1;

    // loading bar with what it is opening, then "Ready"
    const lp = k01((bt - 1.6) / 1.4);
    if (bt > 1.5) {
      const bw = 300, by = cy + 300;
      g.globalAlpha = k01((bt - 1.5) / 0.3);
      g.fillStyle = 'rgba(255,255,255,0.14)'; rr(g, cx - bw / 2, by, bw, 6, 3); g.fill();
      g.fillStyle = '#f4ecdc'; rr(g, cx - bw / 2, by, Math.max(6, bw * ease(lp)), 6, 3); g.fill();
      const msgs = ['Opening general ledger', 'Loading bank statement', 'Loading billing tracker', 'Ready ✓'];
      g.fillStyle = lp >= 1 ? '#ffffff' : 'rgba(255,255,255,0.62)';
      g.font = `500 19px ${SANS}`; g.textBaseline = 'middle';
      g.fillText(msgs[lp >= 1 ? 3 : Math.min(2, Math.floor(lp * 3))], cx, by + 40);
      g.globalAlpha = 1;
    }
    g.textAlign = 'left'; g.textBaseline = 'middle';
  }

  function drawBase(time, power, bootT, mode, modeT) {
    g.clearRect(0, 0, W, H);
    if (!power) {
      const rg = g.createLinearGradient(0, 0, W, H);
      rg.addColorStop(0, '#16171a'); rg.addColorStop(0.45, '#0b0b0d'); rg.addColorStop(1, '#141518');
      g.fillStyle = rg; g.fillRect(0, 0, W, H);
      tex.needsUpdate = true; return;
    }
    if (bootT < BOOT_END) { drawBoot(bootT); tex.needsUpdate = true; return; }
    drawContent(bootT - BOOT_END, mode, modeT, time);
    // the boot screen slides up and away, uncovering the dashboard as it builds
    const k = (bootT - BOOT_END) / BOOT_OUT;
    if (k < 1) {
      const e = k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
      g.save(); g.translate(0, -H * e); drawBoot(BOOT_END); g.restore();
      g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(0, H * (1 - e) - 2, W, 4);
    }
    tex.needsUpdate = true;
  }
  function drawContent(t, mode, modeT, time) {
    g.fillStyle = '#fbf8f2'; g.fillRect(0, 0, W, H);
    if (mode === 'ledger' || mode === 'crm') {
      // shared chrome
      g.fillStyle = '#f4efe6'; g.fillRect(0, 0, W, 64);
      g.fillStyle = C.ink; g.font = `700 24px ${SANS}`; g.textAlign = 'left'; g.textBaseline = 'middle';
      g.fillText('Workbook', 32, 33);
      g.fillStyle = C.mut; g.font = `600 16px ${SANS}`;
      g.fillText(mode === 'ledger' ? 'Bank reconciliation' : 'CRM workflow  ·  New client', 190, 34);
      g.textAlign = 'right'; g.fillStyle = C.terra; g.fillText('Sample data', W - 32, 34); g.textAlign = 'left';
    }
    if (mode === 'ledger') {
      const rows = [
        ['01 Mar', 'Opening balance', '', '1,240,000'], ['03 Mar', 'Client payment · INV-001', '+', '185,500'],
        ['05 Mar', 'Office rent', '−', '96,000'], ['12 Mar', 'Client payment · INV-002', '+', '264,000'],
        ['15 Mar', 'Salaries', '−', '410,000'], ['22 Mar', 'Client payment · INV-003', '+', '120,000'],
        ['31 Mar', 'Closing balance', '=', '1,303,500'],
      ];
      g.fillStyle = C.mut; g.font = `700 15px ${SANS}`;
      ['DATE', 'DESCRIPTION', '', 'AMOUNT (Rs)', 'STATUS'].forEach((h, i) => g.fillText(h, [48, 190, 760, 860, 1080][i], 108));
      rows.forEach((r, i) => {
        const y = 158 + i * 82;
        const k = Math.min(1, Math.max(0, modeT * 2.2 - i * 0.35));
        g.globalAlpha = 0.25 + 0.75 * Math.min(1, modeT * 3 - i * 0.2 > 0 ? 1 : 0.3);
        g.fillStyle = i % 2 ? '#fdfbf7' : '#fff'; g.fillRect(28, y - 32, W - 56, 68);
        g.fillStyle = C.ink; g.font = `600 22px ${SANS}`;
        g.fillText(r[0], 48, y + 2); g.fillText(r[1], 190, y + 2);
        g.fillStyle = r[2] === '+' ? C.green2 : r[2] === '−' ? C.terra : C.ink; g.fillText(r[2], 760, y + 2);
        g.fillStyle = C.ink; g.font = `700 23px ${SANS}`; g.fillText(r[3], 860, y + 2);
        g.globalAlpha = 1;
        if (k > 0) {
          g.fillStyle = `rgba(138,106,61,${0.12 * k})`; rr(g, 1068, y - 16, 150, 34, 17); g.fill();
          g.fillStyle = C.green; g.font = `700 15px ${SANS}`; g.fillText(k >= 1 ? '✓ Matched' : 'Checking…', 1088, y + 2);
        }
      });
      const done = Math.min(rows.length, Math.max(0, Math.floor(modeT * 2.2 / 0.35)));
      g.fillStyle = C.ink; g.font = `700 20px ${SANS}`;
      g.fillText(`${done} of ${rows.length} lines matched to the ledger`, 48, 800);
      g.fillStyle = '#e9e1d3'; rr(g, 520, 790, 700, 12, 6); g.fill();
      if (done) { g.fillStyle = C.green; rr(g, 520, 790, 700 * (done / rows.length), 12, 6); g.fill(); }
      return;
    }
    if (mode === 'crm') {
      // onboarding automation: each step ticks off in order, like a workflow run
      const step = modeT / 0.45;
      flow.forEach((label, i) => {
        const y = 120 + i * 96, k = Math.min(1, Math.max(0, step - i));
        if (i) { g.fillStyle = k > 0 ? C.green : C.line; g.fillRect(105, y - 62, 4, 52); }
        g.fillStyle = k >= 1 ? C.green : '#fff'; g.beginPath(); g.arc(107, y, 22, 0, 7); g.fill();
        g.strokeStyle = k > 0 ? C.green : C.line; g.lineWidth = 3; g.stroke();
        if (k >= 1) { g.fillStyle = '#fff'; g.font = `700 20px ${SANS}`; g.textAlign = 'center'; g.fillText('✓', 107, y + 1); g.textAlign = 'left'; }
        g.globalAlpha = 0.35 + 0.65 * k;
        g.fillStyle = '#fff'; rr(g, 160, y - 32, 720, 64, 16); g.fill();
        g.strokeStyle = C.line; g.lineWidth = 2; g.stroke();
        g.fillStyle = C.ink; g.font = `600 22px ${SANS}`; g.fillText(label, 188, y + 1);
        g.fillStyle = k >= 1 ? C.green : C.mut; g.font = `700 16px ${SANS}`;
        g.textAlign = 'right'; g.fillText(k >= 1 ? 'Done' : k > 0 ? 'Running…' : 'Waiting', 856, y + 1); g.textAlign = 'left';
        g.globalAlpha = 1;
      });
      // trigger card on the right
      g.fillStyle = C.card; rr(g, 920, 88, 320, 300, 20); g.fill(); g.strokeStyle = C.line; g.stroke();
      g.fillStyle = C.mut; g.font = `600 15px ${SANS}`; g.fillText('Trigger', 948, 124);
      g.fillStyle = C.ink; g.font = `600 24px ${SERIF}`; g.fillText('Deal stage:', 948, 164); g.fillText('Closed won', 948, 196);
      g.fillStyle = C.mut; g.font = `600 15px ${SANS}`; g.fillText('Runs in', 948, 252);
      g.fillStyle = C.ink; g.font = `600 20px ${SANS}`; g.fillText('HubSpot → Dubsado', 948, 286);
      const allDone = step >= flow.length;
      g.fillStyle = allDone ? 'rgba(138,106,61,0.12)' : '#f6f1e8'; rr(g, 948, 322, 264, 40, 12); g.fill();
      g.fillStyle = allDone ? C.green : C.mut; g.font = `700 16px ${SANS}`;
      g.fillText(allDone ? '✓ Client ready to bill' : 'Workflow running…', 964, 343);
      return;
    }

    drawDash(t, time);
  }

  // ---------- dashboard: one sample business, numbers drift a little so it reads as live ----------
  const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const REV = [128, 134, 141, 138, 152, 160, 168, 163, 171, 178, 184, 190];
  const EXP = [96, 99, 104, 101, 108, 112, 116, 113, 118, 121, 124, 127];
  const MIX = [['Payroll', 0.46, C.green], ['Rent', 0.18, C.terra], ['Software', 0.12, C.gold], ['Other', 0.24, '#b9a88c']];
  const card = (x, y, w, h) => { g.fillStyle = C.card; rr(g, x, y, w, h, 18); g.fill(); g.strokeStyle = C.line; g.lineWidth = 2; g.stroke(); };
  const text = (s, x, y, size, col = C.mut, weight = 600, font = SANS) => { g.fillStyle = col; g.font = `${weight} ${size}px ${font}`; g.fillText(s, x, y); };
  const spark = (x, y, w, h, fn, col, prog) => {
    g.beginPath();
    for (let i = 0; i <= 20 * prog; i++) { const px = x + (i / 20) * w, py = y + h - fn(i) * h; i ? g.lineTo(px, py) : g.moveTo(px, py); }
    g.strokeStyle = col; g.lineWidth = 3; g.lineJoin = 'round'; g.stroke();
  };

  function drawDash(t, time) {
    g.textAlign = 'left'; g.textBaseline = 'middle';
    // top bar
    g.fillStyle = '#fdfbf7'; g.fillRect(0, 0, W, 66);
    g.fillStyle = C.line; g.fillRect(0, 65, W, 2);
    g.fillStyle = C.green; rr(g, 22, 13, 40, 40, 11); g.fill();
    g.textAlign = 'center'; text('RA', 42, 34, 17, '#fff', 700); g.textAlign = 'left';
    text('Dashboard', 80, 34, 24, C.ink, 600, SERIF);
    g.fillStyle = 'rgba(196,162,114,0.12)'; rr(g, W - 290, 18, 128, 32, 16); g.fill();
    text('Sample data', W - 274, 35, 15, C.terra, 700);
    const pulse = 0.5 + 0.5 * Math.sin(time * 4);
    g.fillStyle = `rgba(168,131,79,${0.25 * pulse})`; g.beginPath(); g.arc(W - 136, 34, 11, 0, 7); g.fill();
    g.fillStyle = C.green2; g.beginPath(); g.arc(W - 136, 34, 5, 0, 7); g.fill();
    text('Live', W - 120, 35, 16, C.ink, 700);
    g.fillStyle = '#e9e1d3'; g.beginPath(); g.arc(W - 44, 34, 18, 0, 7); g.fill();

    // icon rail (no labels)
    g.fillStyle = '#f4efe6'; g.fillRect(0, 67, 78, H - 67);
    for (let i = 0; i < 6; i++) {
      const y = 92 + i * 62;
      if (i === 0) { g.fillStyle = C.green; rr(g, 19, y, 40, 40, 11); g.fill(); }
      g.fillStyle = i === 0 ? '#fff' : '#b3a998';
      if (i % 3 === 0) [0, 1, 2].forEach((k) => g.fillRect(29 + k * 8, y + 28 - (k + 1) * 5, 5, (k + 1) * 5));
      else if (i % 3 === 1) [0, 1, 2].forEach((k) => g.fillRect(28, y + 12 + k * 7, 22 - k * 5, 3));
      else { g.beginPath(); g.arc(39, y + 20, 9, 0, 7); g.lineWidth = 3; g.strokeStyle = g.fillStyle; g.stroke(); }
    }

    const grow = ease(t / 1.4);
    // KPI tiles
    const kpis = [
      ['Revenue · Mar', 184, 'K', '+3.4%', C.green, (i) => 0.3 + i * 0.025 + Math.sin(i * 0.9 + time * 0.6) * 0.08],
      ['Expenses · Mar', 124, 'K', '+2.5%', C.terra, (i) => 0.35 + i * 0.015 + Math.sin(i * 1.3 + time * 0.5) * 0.07],
      ['Net profit · Mar', 60, 'K', '+5.3%', C.green, (i) => 0.25 + i * 0.03 + Math.sin(i * 0.7 + time * 0.7) * 0.08],
      ['Cash in bank', 1.30, 'M', 'reconciled', C.gold, (i) => 0.45 + Math.sin(i * 0.5 + time * 0.4) * 0.15],
    ];
    kpis.forEach(([l, v, unit, d, col, fn], i) => {
      const x = 100 + i * 292, y = 86, w = 274;
      card(x, y, w, 132);
      text(l, x + 20, y + 30, 16);
      const live = v * grow * (1 + Math.sin(time * 0.8 + i * 2) * 0.004);
      text('Rs ' + (unit === 'M' ? live.toFixed(2) : Math.round(live)) + unit, x + 20, y + 76, 38, C.ink, 600, SERIF);
      g.fillStyle = col === C.terra ? 'rgba(196,162,114,0.12)' : col === C.gold ? 'rgba(196,162,114,0.14)' : 'rgba(138,106,61,0.1)';
      rr(g, x + 20, y + 98, d.length * 9 + 22, 24, 12); g.fill();
      text(d, x + 31, y + 111, 14, col, 700);
      spark(x + w - 104, y + 70, 86, 46, fn, col, grow);
    });

    // revenue vs expenses
    const mx = 100, my = 238, mw = 744, mh = 334;
    card(mx, my, mw, mh);
    text('Revenue vs expenses', mx + 24, my + 34, 20, C.ink, 700);
    g.fillStyle = C.green; g.beginPath(); g.arc(mx + mw - 220, my + 34, 6, 0, 7); g.fill(); text('Revenue', mx + mw - 208, my + 35, 15);
    g.fillStyle = '#ddd0bb'; g.beginPath(); g.arc(mx + mw - 116, my + 34, 6, 0, 7); g.fill(); text('Expenses', mx + mw - 104, my + 35, 15);
    const base = my + mh - 46, top = my + 72, scale = (base - top) / 200;
    g.strokeStyle = '#f2ede4'; g.lineWidth = 1.5;
    for (let i = 0; i < 4; i++) { const y = base - i * 50 * scale; g.beginPath(); g.moveTo(mx + 24, y); g.lineTo(mx + mw - 24, y); g.stroke(); }
    const slot = (mw - 48) / 12, hi = t > 2.2 ? Math.floor((time / 1.8) % 12) : -1;
    const val = (arr, i) => arr[i] * ease(t / 1.4 - i * 0.05) * (1 + Math.sin(time * 0.9 + i) * 0.025);
    const pts = [];
    MON.forEach((m, i) => {
      const x = mx + 24 + i * slot;
      if (i === hi) { g.fillStyle = 'rgba(138,106,61,0.06)'; rr(g, x + 2, top - 6, slot - 4, base - top + 30, 10); g.fill(); }
      const r = val(REV, i) * scale, e = val(EXP, i) * scale;
      g.fillStyle = C.green; rr(g, x + slot / 2 - 17, base - r, 16, r, 5); g.fill();
      g.fillStyle = '#ddd0bb'; rr(g, x + slot / 2 + 1, base - e, 16, e, 5); g.fill();
      pts.push([x + slot / 2, base - (val(REV, i) - val(EXP, i)) * scale * 2.4]);
      g.textAlign = 'center'; text(m[0], x + slot / 2, base + 22, 14, i === hi ? C.ink : C.mut, i === hi ? 700 : 600); g.textAlign = 'left';
    });
    g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
    g.strokeStyle = C.terra; g.lineWidth = 3; g.setLineDash([2, 7]); g.lineCap = 'round'; g.stroke(); g.setLineDash([]); g.lineCap = 'butt';
    if (hi >= 0) {
      const x = mx + 24 + hi * slot + slot / 2, y = base - val(REV, hi) * scale;
      const tx = Math.min(mx + mw - 190, Math.max(mx + 30, x - 85)), ty = Math.max(top - 2, y - 104);
      g.fillStyle = C.ink; rr(g, tx, ty, 170, 84, 12); g.fill();
      text(MON[hi] + ' · sample', tx + 16, ty + 22, 14, '#d2c9bb', 600);
      text('In  Rs ' + REV[hi] + 'K', tx + 16, ty + 46, 17, '#f4ecdc', 700);
      text('Out Rs ' + EXP[hi] + 'K', tx + 16, ty + 68, 17, '#ece5d9', 700);
      // pointer glides to the hovered month
      const k = ease(((time % 1.8) / 1.8) * 3);
      const px0 = mx + 24 + ((hi + 11) % 12) * slot + slot / 2;
      const cx = px0 + (x - px0) * k, cy = y + 30;
      g.save(); g.translate(cx, cy); g.fillStyle = '#fff'; g.strokeStyle = C.ink; g.lineWidth = 2;
      g.beginPath(); g.moveTo(0, 0); g.lineTo(0, 24); g.lineTo(6, 18); g.lineTo(11, 28); g.lineTo(15, 26); g.lineTo(10, 16); g.lineTo(18, 16); g.closePath(); g.fill(); g.stroke(); g.restore();
    }

    // expense mix
    const dx = 862, dy = 238, dw = 394, dh = 334;
    card(dx, dy, dw, dh);
    text('Expense mix · Mar', dx + 24, dy + 34, 20, C.ink, 700);
    const ccx = dx + 112, ccy = dy + 192, sweep = ease(t / 1.6);
    let a0 = -Math.PI / 2 + Math.sin(time * 0.3) * 0.05;
    MIX.forEach(([name, p, col], i) => {
      const a1 = a0 + p * Math.PI * 2 * sweep;
      g.strokeStyle = col; g.lineWidth = 30; g.beginPath(); g.arc(ccx, ccy, 74, a0 + 0.03, a1 - 0.03); g.stroke();
      a0 = a1;
      const ly = dy + 118 + i * 46;
      g.fillStyle = col; rr(g, dx + 222, ly - 8, 16, 16, 4); g.fill();
      text(name, dx + 248, ly + 1, 16, C.ink, 600);
      g.textAlign = 'right'; text(Math.round(p * 100) + '%', dx + dw - 24, ly + 1, 16, C.mut, 700); g.textAlign = 'left';
    });
    g.textAlign = 'center'; text('Rs 124K', ccx, ccy - 2, 24, C.ink, 600, SERIF); text('total', ccx, ccy + 24, 14); g.textAlign = 'left';

    // month-end close checklist
    const by = 592, bh = 216;
    card(100, by, 372, bh);
    text('March close', 124, by + 34, 20, C.ink, 700);
    const tasks = ['Bank reconciliation', 'Accruals', 'Payroll', 'Management report'];
    const done = Math.min(4, 1 + Math.floor((time % 10) / 2.2));
    g.fillStyle = '#f4efe6'; rr(g, 270, by + 27, 178, 12, 6); g.fill();
    g.fillStyle = C.green; rr(g, 270, by + 27, 178 * (done / 4), 12, 6); g.fill();
    tasks.forEach((s, i) => {
      const y = by + 76 + i * 36, ok = i < done;
      g.fillStyle = ok ? C.green : '#fff'; g.strokeStyle = ok ? C.green : '#d9cfbf'; g.lineWidth = 2;
      rr(g, 124, y - 11, 22, 22, 6); g.fill(); g.stroke();
      if (ok) { g.strokeStyle = '#fff'; g.lineWidth = 3; g.beginPath(); g.moveTo(129, y); g.lineTo(134, y + 5); g.lineTo(141, y - 5); g.stroke(); }
      text(s, 160, y + 1, 17, ok ? C.ink : C.mut, 600);
    });

    // invoices
    card(490, by, 372, bh);
    text('Invoices', 514, by + 34, 20, C.ink, 700);
    const paid = (time % 8) > 5.2;
    [['INV-004', paid ? 'Paid' : 'Overdue'], ['INV-005', 'Sent'], ['INV-006', 'Draft']].forEach(([no, st], i) => {
      const y = by + 82 + i * 44;
      text(no, 514, y, 17, C.ink, 700);
      const col = { Paid: C.green, Sent: C.gold, Overdue: C.terra, Draft: C.mut }[st];
      g.fillStyle = col; g.globalAlpha = 0.13; rr(g, 744, y - 14, 94, 28, 14); g.fill(); g.globalAlpha = 1;
      g.textAlign = 'center'; text(st, 791, y + 1, 15, col, 700); g.textAlign = 'left';
    });

    // cash in bank: live line scrolling left
    card(880, by, 376, bh);
    text('Cash in bank', 904, by + 34, 20, C.ink, 700);
    const f = (x) => 0.5 + Math.sin(x * 0.55) * 0.18 + Math.sin(x * 1.7) * 0.07 + x * 0.004;
    const cx0 = 904, cw0 = 328, cy0 = by + 70, ch0 = 116, off = time * 0.8;
    const line = () => { g.beginPath(); for (let i = 0; i <= 40; i++) { const px = cx0 + (i / 40) * cw0, py = cy0 + ch0 - f(i * 0.35 + off) * ch0; i ? g.lineTo(px, py) : g.moveTo(px, py); } };
    const grad = g.createLinearGradient(0, cy0, 0, cy0 + ch0);
    grad.addColorStop(0, 'rgba(196,162,114,0.28)'); grad.addColorStop(1, 'rgba(196,162,114,0)');
    line(); g.lineTo(cx0 + cw0, cy0 + ch0); g.lineTo(cx0, cy0 + ch0); g.closePath(); g.fillStyle = grad; g.fill();
    line(); g.strokeStyle = C.gold; g.lineWidth = 3; g.stroke();
    const ey = cy0 + ch0 - f(40 * 0.35 + off) * ch0;
    g.fillStyle = C.gold; g.beginPath(); g.arc(cx0 + cw0, ey, 6, 0, 7); g.fill();

    // toast when the overdue invoice is paid
    const ph = time % 8;
    if (ph > 5.2 && ph < 7.6) {
      const k = ease((ph - 5.2) / 0.35) * (1 - ease((ph - 7.2) / 0.4));
      g.globalAlpha = k;
      const tx = W - 330, ty = 82 - (1 - k) * 20;
      g.fillStyle = C.ink; rr(g, tx, ty, 306, 52, 14); g.fill();
      g.fillStyle = C.green2; g.beginPath(); g.arc(tx + 28, ty + 26, 11, 0, 7); g.fill();
      g.strokeStyle = '#fff'; g.lineWidth = 3; g.beginPath(); g.moveTo(tx + 23, ty + 26); g.lineTo(tx + 27, ty + 30); g.lineTo(tx + 34, ty + 21); g.stroke();
      text('INV-004 marked as paid', tx + 50, ty + 27, 17, '#fff', 600);
      g.globalAlpha = 1;
    }
  }
  return { tex, draw, setPortal, W, H };
}

// ---------- chart cards for glass panels ----------
export function chartCardTexture(kind) {
  const [c, g] = makeCanvas(640, 400);
  g.clearRect(0, 0, 640, 400);
  g.textBaseline = 'middle'; g.textAlign = 'left';
  const title = { bars: 'Variance analysis', donut: 'Expense mix', line: 'DCF valuation' }[kind];
  g.fillStyle = C.ink; g.font = `600 34px ${SERIF}`; g.fillText(title, 36, 50);
  g.fillStyle = C.mut; g.font = `600 17px ${SANS}`; g.fillText('FY 2026 · auto-generated', 36, 86);
  if (kind === 'bars') {
    [0.5, 0.8, 0.35, 0.95, 0.6, 0.75, 0.45, 0.9].forEach((v, i) => {
      g.fillStyle = i % 3 === 2 ? C.terra : C.green;
      rr(g, 44 + i * 70, 360 - v * 220, 42, v * 220, 8); g.fill();
    });
  } else if (kind === 'donut') {
    const parts = [0.38, 0.24, 0.18, 0.2], cols = [C.green, C.terra, C.gold, '#b9a88c'];
    let a = -Math.PI / 2;
    parts.forEach((p, i) => {
      g.strokeStyle = cols[i]; g.lineWidth = 44; g.lineCap = 'butt';
      g.beginPath(); g.arc(170, 245, 100, a, a + p * Math.PI * 2 - 0.03); g.stroke();
      a += p * Math.PI * 2;
      g.fillStyle = cols[i]; rr(g, 360, 160 + i * 50, 22, 22, 5); g.fill();
      g.fillStyle = C.ink; g.font = `600 22px ${SANS}`;
      g.fillText(['Payroll', 'Operations', 'Marketing', 'R&D'][i], 396, 172 + i * 50);
    });
  } else {
    g.strokeStyle = C.green; g.lineWidth = 6; g.lineJoin = 'round';
    g.beginPath();
    for (let i = 0; i <= 20; i++) {
      const x = 40 + i * 28, y = 350 - (Math.pow(i / 20, 1.6) * 190 + Math.sin(i) * 12);
      i ? g.lineTo(x, y) : g.moveTo(x, y);
    }
    g.stroke();
    g.fillStyle = C.terra; g.font = `600 44px ${SERIF}`; g.fillText('NPV $4.6M', 330, 150);
  }
  return canvasTex(c);
}

// ---------- Calculator LCD with real 7-segment digits ----------
const SEG = {
  '0': 'abcdef', '1': 'bc', '2': 'abged', '3': 'abgcd', '4': 'fgbc', '5': 'afgcd', '6': 'afgedc',
  '7': 'abc', '8': 'abcdefg', '9': 'abcdfg', '-': 'g', 'E': 'afged', 'r': 'eg', 'o': 'cdeg',
};
function drawDigit(g, ch, x, y, w, h, on, off) {
  const t = w * 0.2, sk = 0.08, p = t * 0.55, L = h / 2 - 2 * p;
  const segs = {
    a: [x + p, y, w - 2 * p, t, 'h'], g: [x + p, y + h / 2 - t / 2, w - 2 * p, t, 'h'], d: [x + p, y + h - t, w - 2 * p, t, 'h'],
    f: [x, y + p, t, L, 'v'], b: [x + w - t, y + p, t, L, 'v'],
    e: [x, y + h / 2 + p, t, L, 'v'], c: [x + w - t, y + h / 2 + p, t, L, 'v'],
  };
  const lit = SEG[ch] || '';
  g.save(); g.transform(1, 0, -sk, 1, (y + h) * sk, 0);
  for (const [k, [sx, sy, sw, sh2, o]] of Object.entries(segs)) {
    g.fillStyle = lit.includes(k) ? on : off;
    g.beginPath();
    if (o === 'h') {
      const r = sh2 / 2;
      g.moveTo(sx + r, sy); g.lineTo(sx + sw - r, sy); g.lineTo(sx + sw, sy + r); g.lineTo(sx + sw - r, sy + sh2); g.lineTo(sx + r, sy + sh2); g.lineTo(sx, sy + r);
    } else {
      const r = sw / 2;
      g.moveTo(sx + r, sy); g.lineTo(sx + sw, sy + r); g.lineTo(sx + sw, sy + sh2 - r); g.lineTo(sx + r, sy + sh2); g.lineTo(sx, sy + sh2 - r); g.lineTo(sx, sy + r);
    }
    g.closePath(); g.fill();
  }
  g.restore();
}
export function createLCD() {
  const [c, g] = makeCanvas(768, 220);
  const tex = canvasTex(c);
  function draw(expr, value) {
    const bg = g.createLinearGradient(0, 0, 0, 220);
    bg.addColorStop(0, '#c3cbb6'); bg.addColorStop(1, '#aab49c');
    g.fillStyle = bg; g.fillRect(0, 0, 768, 220);
    // inner shadow
    const sh = g.createLinearGradient(0, 0, 0, 40);
    sh.addColorStop(0, 'rgba(0,0,0,0.22)'); sh.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = sh; g.fillRect(0, 0, 768, 40);
    g.fillStyle = 'rgba(30,36,28,0.55)'; g.font = `600 22px ${SANS}`; g.textAlign = 'left'; g.textBaseline = 'middle';
    g.fillText(expr ? expr.slice(-34) : '', 26, 30);
    // digits right aligned, 12 places
    const on = '#1d2219', off = 'rgba(40,50,35,0.07)';
    const s = value === 'Error' ? 'Error' : value;
    const chars = []; // {ch, dot, comma}
    for (const ch of s) {
      if (ch === '.') { if (chars.length) chars[chars.length - 1].dot = true; else chars.push({ ch: '0', dot: true }); }
      else if (ch === ',') { if (chars.length) chars[chars.length - 1].comma = true; }
      else chars.push({ ch: ch === 'E' ? 'E' : ch === 'r' ? 'r' : ch === 'o' ? 'o' : ch });
    }
    const N = 12, dw = 46, dh = 112, gap = 13, right = 744, top = 66;
    for (let i = 0; i < N; i++) {
      const idx = chars.length - N + i;
      const x = right - (N - i) * (dw + gap);
      const item = idx >= 0 ? chars[idx] : null;
      drawDigit(g, item ? item.ch : ' ', x, top, dw, dh, on, off);
      g.fillStyle = item && item.dot ? on : off;
      g.beginPath(); g.arc(x + dw + 5, top + dh - 4, 4.5, 0, 7); g.fill();
      if (item && item.comma) { g.fillStyle = on; g.beginPath(); g.moveTo(x + dw + 3, top + dh + 2); g.lineTo(x + dw + 9, top + dh + 2); g.lineTo(x + dw + 2, top + dh + 16); g.closePath(); g.fill(); }
    }
    tex.needsUpdate = true;
  }
  return { tex, draw };
}

// soft round sprite (steam / dust)
export function softSprite() {
  const [c, g] = makeCanvas(128, 128);
  const rg = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  rg.addColorStop(0, 'rgba(255,255,255,0.9)'); rg.addColorStop(0.4, 'rgba(255,255,255,0.35)'); rg.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = rg; g.fillRect(0, 0, 128, 128);
  return canvasTex(c);
}

// keyboard legends: one atlas texture + one merged mesh of quads, each quad sits on its key
// keyY: centre height of the key caps; per-key quad offsets are stored so keys can move independently
export function keyboardLegendMesh(keys, y, keyY = y) {
  const labeled = keys.filter((k) => k.label);
  const quads = [];
  const cols = 10, cell = 96, rows = Math.ceil(labeled.length / cols);
  const [c, g] = makeCanvas(cols * cell, rows * cell);
  g.clearRect(0, 0, c.width, c.height);
  g.fillStyle = 'rgba(238,238,240,0.95)';
  g.textBaseline = 'middle';
  const pos = [], uv = [], idx = [];
  labeled.forEach((k, i) => {
    const cx = (i % cols) * cell, cy = Math.floor(i / cols) * cell;
    const small = k.label.length > 1 && !/[▲▼◀▶]/.test(k.label);
    if (small) { g.font = `600 22px ${SANS}`; g.textAlign = 'left'; g.fillText(k.label, cx + 8, cy + cell - 18); }
    else { g.font = `500 ${k.label.length > 1 ? 26 : 40}px ${SANS}`; g.textAlign = 'center'; g.fillText(k.label, cx + cell / 2, cy + cell / 2 + 2); }
    // quad: square, side = key depth; small labels anchored bottom-left of key
    const s = k.d * 0.95;
    const qx = small ? k.x - k.w / 2 + s / 2 : k.x;
    const x0 = qx - s / 2, x1 = qx + s / 2, z0 = k.z - s / 2, z1 = k.z + s / 2;
    const b = pos.length / 3;
    pos.push(x0, y, z0, x1, y, z0, x1, y, z1, x0, y, z1);
    const dy = y - keyY;
    quads.push({ ki: keys.indexOf(k), b, off: [[x0, z0], [x1, z0], [x1, z1], [x0, z1]].map(([px, pz]) => new THREE.Vector3(px - k.x, dy, pz - k.z)) });
    const u0 = cx / c.width, u1 = (cx + cell) / c.width, v0 = 1 - cy / c.height, v1 = 1 - (cy + cell) / c.height;
    uv.push(u0, v0, u1, v0, u1, v1, u0, v1);
    idx.push(b, b + 2, b + 1, b, b + 3, b + 2);
  });
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  geo.userData.quads = quads;
  return new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: canvasTex(c), transparent: true, depthWrite: false }));
}
