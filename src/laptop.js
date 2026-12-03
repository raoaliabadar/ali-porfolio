import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { createScreen, makeCanvas, canvasTex } from './textures.js';
import { aoBlob, makeCoin } from './objects.js';

// ================= Laptop =================
// A modern 16" laptop modelled in code at real proportions (35.6 × 24.8 cm body, 1.7 cm thick),
// with a full keyboard of separate keys, so assemble(a) can place every part between a
// scattered "kit" of floating keys (a = 0) and the finished, open laptop (a = 1).

const clamp01 = (v) => Math.min(1, Math.max(0, v));
const seg = (a, s, e) => clamp01((a - s) / (e - s));
const easeIO = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const easeOut = (t) => 1 - Math.pow(1 - t, 3);

// seeded random, so the scattered layout is identical on every load
const seeded = (seed) => () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

// assembly timeline, as fractions of a
export const ASM = {
  keys: [0, 0.56], keyDur: 0.17,
  deck: [0.38, 0.62], pad: [0.5, 0.68], lid: [0.6, 0.8], open: [0.8, 1], coins: [0.78, 0.98],
};

// fades materials in/out; a material is only transparent while it is fading
function fader(mats) {
  const list = mats.map((m) => ({ m, o: m.opacity, tr: m.transparent }));
  return (f) => list.forEach((e) => {
    const want = e.tr || f < 0.999;
    if (e.m.transparent !== want) { e.m.transparent = want; e.m.needsUpdate = true; }
    e.m.opacity = e.o * f;
  });
}

// ---------- dimensions (laptop units: 3.4 wide; base from y = 0, centred on x / z) ----------
const W = 3.4, D = 2.36, BASE_H = 0.13, CORNER = 0.17;
const LID_L = 2.3, LID_T = 0.05;
const HINGE = new THREE.Vector3(0, BASE_H + 0.012, -D / 2 + 0.07);
const SCR_W = 3.2, SCR_H = SCR_W * 832 / 1280, SCR_TOP = 0.075; // the dashboard canvas is 1280 × 832

function roundedRect(w, h, r) {
  const s = new THREE.Shape(), x = -w / 2, y = -h / 2;
  s.moveTo(x + r, y);
  s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r);
  s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r);
  s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y);
  return s;
}
// a slab with rounded corners and softly rounded edges, from y = 0 to y = h, centred on x / z
function slab(w, d, h, r, bevel) {
  const g = new THREE.ExtrudeGeometry(roundedRect(w - bevel * 2, d - bevel * 2, r - bevel), {
    depth: h - bevel * 2, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 4, curveSegments: 10,
  });
  g.rotateX(-Math.PI / 2); g.translate(0, bevel, 0);
  g.computeVertexNormals();
  return g;
}
// a flat rounded panel lying in the xz plane, facing +y (or -y with down = true)
function panel(w, d, r, down = false) {
  const g = new THREE.ShapeGeometry(roundedRect(w, d, r), 10);
  g.rotateX(down ? Math.PI / 2 : -Math.PI / 2);
  return g;
}

// keyboard rows from the back: [label, width in key units, half height?]
const F = (n) => ['F' + n, 1, true];
const KB = [
  [['esc', 1.5, true], ...Array.from({ length: 12 }, (_, i) => F(i + 1)), ['', 1.5, true]],
  [['~\n`', 1], ['!\n1', 1], ['@\n2', 1], ['#\n3', 1], ['$\n4', 1], ['%\n5', 1], ['^\n6', 1], ['&\n7', 1], ['*\n8', 1], ['(\n9', 1], [')\n0', 1], ['_\n–', 1], ['+\n=', 1], ['delete', 2]],
  [['tab', 1.5], ...'QWERTYUIOP'.split('').map((c) => [c, 1]), ['{\n[', 1], ['}\n]', 1], ['|\n\\', 1.5]],
  [['caps lock', 1.75], ...'ASDFGHJKL'.split('').map((c) => [c, 1]), [':\n;', 1], ['"\n\'', 1], ['return', 2.25]],
  [['shift', 2.25], ...'ZXCVBNM'.split('').map((c) => [c, 1]), ['<\n,', 1], ['>\n.', 1], ['?\n/', 1], ['shift', 2.75]],
  [['fn', 1], ['control', 1], ['option', 1], ['command', 1.25], ['', 5.5], ['command', 1.25], ['option', 1], ['◀', 1, 'low'], ['▲▼', 1, 'arrows'], ['▶', 1, 'low']],
];
const KB_W = 2.72, PITCH = KB_W / 15, GAP = 0.024, KEY_H = 0.028;
const KB_BACK = -D / 2 + 0.2, KB_D = PITCH * 5.5;

function layoutKeys() {
  const out = [];
  let z = KB_BACK;
  KB.forEach((row, ri) => {
    const rowD = ri === 0 ? PITCH * 0.5 : PITCH;
    let x = -KB_W / 2;
    row.forEach(([label, u, kind], ci) => {
      const w = u * PITCH - GAP;
      const right = ci > row.length / 2;
      if (kind === 'arrows') {
        // up / down: two half-height keys stacked in one slot
        const hd = rowD / 2 - GAP * 0.75;
        out.push({ label: '▲', x: x + u * PITCH / 2, z: z + rowD / 4 + GAP * 0.1, w, d: hd, fn: true });
        out.push({ label: '▼', x: x + u * PITCH / 2, z: z + rowD * 3 / 4 - GAP * 0.1, w, d: hd, fn: true });
      } else if (kind === 'low') {
        const hd = rowD / 2 - GAP * 0.75;
        out.push({ label, x: x + u * PITCH / 2, z: z + rowD * 3 / 4 - GAP * 0.1, w, d: hd, fn: true });
      } else {
        out.push({ label, x: x + u * PITCH / 2, z: z + rowD / 2, w, d: rowD - GAP, fn: kind === true, right });
      }
      x += u * PITCH;
    });
    z += rowD;
  });
  return out;
}

// printed legends: one atlas canvas, one small plane on top of every key (a child, so it moves with the key)
function addLegends(keys) {
  const CH = 96, AW = 2048, cells = [];
  let x = 0, y = 0;
  keys.forEach((k) => {
    const w = Math.round(CH * (k.w / k.d));
    if (x + w > AW) { x = 0; y += CH; }
    cells.push({ k, x, y, w });
    x += w;
  });
  const AH = THREE.MathUtils.ceilPowerOfTwo(y + CH);
  const [cv, g] = makeCanvas(AW, AH);
  const font = 'Inter, "Helvetica Neue", Arial, sans-serif';
  g.fillStyle = '#e4e7ea'; g.textBaseline = 'middle';
  cells.forEach(({ k, x: cx, y: cy, w }) => {
    const { label } = k;
    if (!label) return;
    const lines = label.split('\n');
    if (k.fn) {
      g.textAlign = 'center'; g.font = `500 ${label.length === 1 ? 40 : 30}px ${font}`;
      g.fillText(label, cx + w / 2, cy + CH / 2 + 2);
    } else if (label.length === 1 || (lines.length === 2 && lines.every((l) => l.length === 1))) {
      g.textAlign = 'center';
      g.font = `500 ${lines.length === 2 ? 24 : 32}px ${font}`;
      lines.forEach((l, i) => g.fillText(l, cx + w / 2, cy + CH / 2 + (lines.length === 2 ? (i ? 16 : -16) : 1)));
    } else {
      // modifier words: small, in the bottom corner on the key's outer side
      g.textAlign = k.right ? 'right' : 'left';
      g.font = `500 16px ${font}`;
      g.fillText(label, k.right ? cx + w - 14 : cx + 14, cy + CH - 18);
    }
  });
  const mat = new THREE.MeshBasicMaterial({ map: canvasTex(cv), transparent: true, depthWrite: false, opacity: 0.9 });
  cells.forEach(({ k, x: cx, y: cy, w }) => {
    if (!k.label) return;
    const geo = new THREE.PlaneGeometry(k.w * 0.88, k.d * 0.88);
    const uv = geo.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, (cx + uv.getX(i) * w) / AW, 1 - (cy + (1 - uv.getY(i)) * CH) / AH);
    const lg = new THREE.Mesh(geo, mat);
    lg.rotation.x = -Math.PI / 2; lg.position.y = KEY_H / 2 + 0.0008;
    k.m.add(lg);
  });
  return mat;
}

// speaker grille: a field of fine holes either side of the keyboard
function grilleTex() {
  const [cv, g] = makeCanvas(128, 512);
  g.fillStyle = '#000';
  for (let y = 6; y < 512; y += 11) for (let x = 6 + ((y / 11) % 2) * 5.5; x < 124; x += 11) {
    g.beginPath(); g.arc(x, y, 2.6, 0, Math.PI * 2); g.fill();
  }
  return canvasTex(cv);
}

export function buildLaptop() {
  const group = new THREE.Group();
  // space black anodised aluminium
  const alu = new THREE.MeshPhysicalMaterial({ color: 0x202125, metalness: 0.65, roughness: 0.38, clearcoat: 0.25, clearcoatRoughness: 0.35, envMapIntensity: 0.8 });
  const aluLid = alu.clone();
  const keyMat = new THREE.MeshPhysicalMaterial({ color: 0x0d0d0f, roughness: 0.55, metalness: 0.05, clearcoat: 0.2, clearcoatRoughness: 0.6 });
  const wellMat = new THREE.MeshStandardMaterial({ color: 0x0a0a0c, roughness: 0.85 });
  const grillMat = new THREE.MeshBasicMaterial({ map: grilleTex(), transparent: true, opacity: 0.85, depthWrite: false });

  // the base: one rounded slab
  const base = new THREE.Mesh(slab(W, D, BASE_H, CORNER, 0.028), alu);
  base.geometry.computeBoundingBox();

  // soft contact shadow under the finished laptop
  const shadow = aoBlob(W * 1.3, D * 1.4, 0.55);
  shadow.position.y = -0.01;
  group.add(shadow);

  // deck: the base, the dark well under the keys, speaker grilles and the hinge barrel
  const deck = new THREE.Group();
  group.add(deck);
  deck.add(base);
  const kbCz = KB_BACK + KB_D / 2;
  const well = new THREE.Mesh(panel(KB_W + 0.05, KB_D + 0.05, 0.03), wellMat);
  well.position.set(0, BASE_H + 0.0008, kbCz);
  deck.add(well);
  [-1, 1].forEach((s) => {
    const g = new THREE.Mesh(new THREE.PlaneGeometry(0.17, KB_D), grillMat);
    g.rotation.x = -Math.PI / 2; g.position.set(s * (KB_W / 2 + 0.17), BASE_H + 0.001, kbCz);
    deck.add(g);
  });
  const hinge = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, W - 0.7, 24), wellMat);
  hinge.rotation.z = Math.PI / 2; hinge.position.set(0, BASE_H - 0.02, HINGE.z - 0.03);
  deck.add(hinge);
  // diamond-cut edge: a thin bright chamfer round the top of the deck
  const edgeMat = new THREE.MeshStandardMaterial({ color: 0x8a8e96, metalness: 1, roughness: 0.18 });
  const edgeTop = W - 0.056, edgeTopD = D - 0.056, edgeR = CORNER - 0.028;
  const edgeShape = roundedRect(edgeTop, edgeTopD, edgeR);
  edgeShape.holes.push(roundedRect(edgeTop - 0.022, edgeTopD - 0.022, edgeR - 0.011));
  const edge = new THREE.Mesh(new THREE.ShapeGeometry(edgeShape, 10).rotateX(-Math.PI / 2), edgeMat);
  edge.position.y = BASE_H + 0.0004;
  deck.add(edge);

  // ---------- keys: one rounded key per slot of a full keyboard ----------
  const keysGroup = new THREE.Group();
  group.add(keysGroup);
  const geoCache = new Map();
  const keys = layoutKeys().map((k) => {
    const id = `${k.w.toFixed(3)}x${k.d.toFixed(3)}`;
    if (!geoCache.has(id)) geoCache.set(id, new RoundedBoxGeometry(k.w, KEY_H, k.d, 2, 0.011));
    const m = new THREE.Mesh(geoCache.get(id), keyMat);
    keysGroup.add(m);
    return { ...k, m, y: BASE_H + KEY_H / 2 - 0.004 };
  });
  const legendMat = addLegends(keys);
  // keyboard backlight: legends brighten and a soft green glow shows between the keys once the laptop is on
  const legendOff = new THREE.Color(0x9ba1a6), legendOn = new THREE.Color(0xffffff);
  wellMat.emissive = new THREE.Color(0x2f8a63);
  function setBacklight(v) {
    legendMat.color.lerpColors(legendOff, legendOn, v);
    wellMat.emissiveIntensity = 0.55 * v;
  }
  setBacklight(0);

  // scattered start pose for every key, and the order they settle in (centre outwards, with jitter)
  const rnd = seeded(20261201);
  keys.forEach((k) => {
    const ang = rnd() * Math.PI * 2, rad = 0.9 + rnd() * 1.25;
    k.s0 = new THREE.Vector3(Math.cos(ang) * rad * 1.05 - 0.15, 0.35 + rnd() * 1.2, Math.sin(ang) * rad * 0.7);
    k.q0 = new THREE.Quaternion().setFromEuler(new THREE.Euler((rnd() - 0.5) * 5.5, (rnd() - 0.5) * 5.5, (rnd() - 0.5) * 5.5));
    k.ph = rnd() * 6.283; k.sp = 0.5 + rnd() * 0.6;
    k.order = Math.hypot(k.x, (k.z - kbCz) * 1.8) + rnd() * 0.55;
  });
  const span = ASM.keys[1] - ASM.keys[0] - ASM.keyDur;
  [...keys].sort((p, q) => p.order - q.order).forEach((k, i, arr) => { k.delay = ASM.keys[0] + (i / (arr.length - 1)) * span; });

  // trackpad (dark glass, flush with the deck) and the Touch ID button's ring
  const padMat = new THREE.MeshPhysicalMaterial({ color: 0x111215, metalness: 0.2, roughness: 0.42, clearcoat: 0.25, clearcoatRoughness: 0.35, envMapIntensity: 0.3 });
  const touchMat = new THREE.MeshPhysicalMaterial({ color: 0x3a3c41, metalness: 0.9, roughness: 0.3 });
  const pad = new THREE.Group();
  const padD = 0.92, padW = 1.56, padZ = D / 2 - 0.13 - padD / 2;
  const padMesh = new THREE.Mesh(panel(padW, padD, 0.06), padMat);
  padMesh.position.set(0, BASE_H + 0.0012, padZ);
  pad.add(padMesh);
  const rim = new THREE.Mesh(panel(padW + 0.012, padD + 0.012, 0.065), touchMat);
  rim.position.set(0, BASE_H + 0.0006, padZ);
  pad.add(rim);
  group.add(pad);

  // lid: lidMount flies the lid in during assembly, lidPivot opens it.
  // The lid is built closed (lying over the deck, display facing down); lidPivot.rotation.x = -π/2 stands it upright.
  const lidMount = new THREE.Group();
  const lidHome = HINGE.clone();
  group.add(lidMount);
  const lidPivot = new THREE.Group();
  lidMount.add(lidPivot);
  const lid = new THREE.Mesh(slab(W, LID_L, LID_T, CORNER, 0.018), aluLid);
  lid.geometry.translate(0, 0.004, LID_L / 2 - 0.035);
  lid.geometry.computeBoundingBox();
  lidPivot.add(lid);
  // black glass over the whole inner face of the lid
  const bezelMat = new THREE.MeshPhysicalMaterial({ color: 0x050506, roughness: 0.1, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.04 });
  const bezel = new THREE.Mesh(panel(W - 0.05, LID_L - 0.05, CORNER - 0.03, true), bezelMat);
  bezel.position.set(0, 0.0025, LID_L / 2 - 0.035);
  lidPivot.add(bezel);
  // the display, mapped with the live dashboard texture (v = 1 at the top edge, away from the hinge)
  const screen = createScreen();
  const scrTopZ = LID_L - 0.035 - SCR_TOP;
  const scrGeo = new THREE.PlaneGeometry(SCR_W, SCR_H);
  scrGeo.rotateX(Math.PI / 2);
  scrGeo.translate(0, 0.0015, scrTopZ - SCR_H / 2);
  scrGeo.computeBoundingBox();
  const sw = SCR_W, shh = SCR_H;
  const scrMat = new THREE.MeshBasicMaterial({ map: screen.tex, toneMapped: false });
  const scr = new THREE.Mesh(scrGeo, scrMat);
  lidPivot.add(scr);
  const scrCentre = new THREE.Vector3(0, 0.0015, scrTopZ - SCR_H / 2);
  // camera dot in the top bezel
  const cam = new THREE.Mesh(new THREE.CircleGeometry(0.012, 16), new THREE.MeshBasicMaterial({ color: 0x1a2430 }));
  cam.rotation.x = Math.PI / 2; cam.position.set(0, 0.0015, scrTopZ + SCR_TOP / 2);
  lidPivot.add(cam);
  // glossy reflection layer on the glass
  const glossMat = new THREE.MeshPhysicalMaterial({ transparent: true, opacity: 0.08, roughness: 0.05, metalness: 0, clearcoat: 1, color: 0xffffff });
  const gloss = new THREE.Mesh(scrGeo, glossMat);
  gloss.position.y = -0.001;
  lidPivot.add(gloss);

  // ---------- coin stacks on the desk beside the laptop (real-world size: ~2.5 cm coins) ----------
  const coinScale = 0.85, coinH = 0.05 * coinScale * 0.96;
  const stacks = [[2.2, 0.55, 7], [2.62, 0.02, 4], [2.24, -0.42, 2], [-2.22, 0.6, 5], [-2.58, 0.12, 2]];
  const coinRnd = seeded(77);
  const coins = [];
  // a soft four-point glint, shown on a top coin when it catches the light
  const [gc, gg] = makeCanvas(128, 128);
  const glow = gg.createRadialGradient(64, 64, 0, 64, 64, 64);
  glow.addColorStop(0, 'rgba(255,250,225,1)'); glow.addColorStop(0.12, 'rgba(255,236,170,0.75)'); glow.addColorStop(0.4, 'rgba(255,220,140,0)');
  gg.fillStyle = glow; gg.fillRect(0, 0, 128, 128);
  gg.fillStyle = 'rgba(255,248,220,0.9)';
  [[64, 2, 64, 126, 3], [2, 64, 126, 64, 3]].forEach(([x0, y0, x1, y1, w]) => {
    gg.beginPath();
    if (x0 === x1) { gg.moveTo(64, y0); gg.lineTo(64 + w, 64); gg.lineTo(64, y1); gg.lineTo(64 - w, 64); }
    else { gg.moveTo(x0, 64); gg.lineTo(64, 64 - w); gg.lineTo(x1, 64); gg.lineTo(64, 64 + w); }
    gg.closePath(); gg.fill();
  });
  const glintMat = new THREE.SpriteMaterial({ map: canvasTex(gc), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0 });
  stacks.forEach(([sx, sz, n], si) => {
    for (let i = 0; i < n; i++) {
      const c = makeCoin();
      c.scale.setScalar(coinScale);
      c.userData.home = new THREE.Vector3(sx + (coinRnd() - 0.5) * 0.03, i * coinH, sz + (coinRnd() - 0.5) * 0.03);
      c.userData.ry = coinRnd() * 6.283;
      c.userData.level = i;
      c.userData.spin = 2 + (i % 2); // half-turns while falling
      if (i === n - 1) {
        // the top coin of each stack flips now and then, at its own time
        c.userData.top = true; c.userData.flipPh = 2 + si * 0.9;
        const s = new THREE.Sprite(glintMat.clone());
        s.scale.setScalar(0.42);
        c.userData.glint = s; group.add(s);
      }
      group.add(c); coins.push(c);
    }
  });
  const FLIP_CYCLE = 6.5, FLIP = 1.1, WOBBLE = 0.6;
  // drop order: bottom layer of every stack first, then the next layer up
  [...coins].sort((p, q) => p.userData.level - q.userData.level || p.userData.home.x - q.userData.home.x)
    .forEach((c, i, arr) => { c.userData.delay = ASM.coins[0] + (i / (arr.length - 1)) * (ASM.coins[1] - ASM.coins[0] - 0.05); });

  // ---------- assembly ----------
  const fadeDeck = fader([alu, wellMat, grillMat, edgeMat]);
  const fadePad = fader([padMat, touchMat]);
  const fadeLid = fader([aluLid, bezelMat, scrMat, glossMat]);
  const qI = new THREE.Quaternion();
  let keysSettled = false;

  const pS = new THREE.Vector3(), pH = new THREE.Vector3(), pT = new THREE.Vector3(), qIdle = new THREE.Quaternion(), eIdle = new THREE.Euler();
  function placeKeys(a, t, spread) {
    keys.forEach((k) => {
      const p = seg(a, k.delay, k.delay + ASM.keyDur), { m } = k;
      pT.set(k.x, k.y, k.z);
      m.scale.setScalar(1 + 0.3 * (1 - easeOut(p)));
      if (p >= 1) { m.position.copy(pT); m.quaternion.identity(); return; }
      // drifting and slowly tumbling while scattered
      pS.copy(k.s0).multiplyScalar(spread);
      pS.x += Math.sin(t * k.sp + k.ph) * 0.08;
      pS.y += Math.cos(t * k.sp * 0.8 + k.ph) * 0.1;
      pS.z += kbCz + Math.sin(t * k.sp * 0.6 + k.ph * 2) * 0.06;
      qIdle.setFromEuler(eIdle.set(t * 0.22 * k.sp, t * 0.17 * k.sp, 0)).premultiply(k.q0);
      pH.copy(pT); pH.y += 0.34; // glide to just above its slot ...
      if (p < 0.8) {
        const f = easeIO(p / 0.8);
        m.position.lerpVectors(pS, pH, f);
        m.position.y += Math.sin(f * Math.PI) * 0.28; // arc in, not a straight line
        m.quaternion.slerpQuaternions(qIdle, qI, easeOut(Math.min(1, p / 0.7)));
      } else {
        const f = (p - 0.8) / 0.2; // ... then drop into place
        m.position.lerpVectors(pH, pT, f * f);
        m.quaternion.identity();
      }
    });
  }

  // a: 0 (scattered kit) → 1 (finished). spread shrinks the key cloud on phones.
  // Returns how far the lid is open (0..1).
  function assemble(a, t = 0, spread = 1) {
    const done = a >= ASM.keys[1];
    if (!(done && keysSettled)) placeKeys(a, t, spread);
    keysSettled = done;

    const fd = easeOut(seg(a, ...ASM.deck));
    deck.position.y = -0.9 * (1 - fd);
    deck.rotation.x = 0.12 * (1 - fd);
    deck.visible = fd > 0.002; fadeDeck(fd);
    shadow.visible = deck.visible; shadow.material.opacity = 0.55 * fd;

    const fp = easeOut(seg(a, ...ASM.pad));
    pad.position.set(0, 0.25 * (1 - fp), 1.1 * (1 - fp));
    pad.visible = fp > 0.002; fadePad(fp);

    const fl = easeIO(seg(a, ...ASM.lid));
    lidMount.position.set(lidHome.x, lidHome.y + 1.5 * (1 - fl), lidHome.z - 0.9 * (1 - fl));
    lidMount.rotation.x = -0.75 * (1 - fl);
    lidMount.visible = fl > 0.002; fadeLid(Math.min(1, fl * 1.6));

    coins.forEach((c) => {
      const u = c.userData, p = seg(a, u.delay, u.delay + 0.05);
      c.visible = p > 0;
      if (u.glint) u.glint.visible = c.visible;
      if (!c.visible) return;
      // falls, speeding up, turning over like a tossed coin
      c.position.copy(u.home); c.position.y += 1.1 * (1 - p * p);
      let rx = (1 - p) * Math.PI * u.spin, rz = (1 - p) * 0.4, glint = 0;
      // lands with a small bounce and a wobble that dies out
      const b = seg(a, u.delay + 0.05, u.delay + 0.1);
      if (p >= 1 && b < 1) {
        c.position.y += Math.abs(Math.sin(b * Math.PI * 2)) * 0.07 * (1 - b);
        rx = Math.cos(b * Math.PI * 6) * 0.14 * (1 - b); rz = Math.sin(b * Math.PI * 6) * 0.14 * (1 - b);
      }
      // once everything has landed, the top coins flip up and land again, one stack at a time
      if (u.top && b >= 1) {
        const cyc = (t + u.flipPh) % FLIP_CYCLE;
        if (cyc < FLIP) {
          const f = cyc / FLIP;
          c.position.y += Math.sin(f * Math.PI) * 0.55;
          rx = easeIO(f) * Math.PI * 2;
        } else if (cyc < FLIP + WOBBLE) {
          const w = (cyc - FLIP) / WOBBLE;
          rx = Math.cos(w * Math.PI * 7) * 0.12 * (1 - w); rz = Math.sin(w * Math.PI * 7) * 0.12 * (1 - w);
          glint = Math.sin(Math.min(1, w * 1.6) * Math.PI);
        }
        // a slower glint between flips, as if the light moves across it
        const g2 = (t * 0.7 + u.flipPh * 1.7) % 4;
        if (g2 < 0.5) glint = Math.max(glint, Math.sin((g2 / 0.5) * Math.PI) * 0.7);
      }
      c.rotation.set(rx, u.ry, rz);
      c.scale.setScalar(coinScale * (0.75 + 0.25 * p));
      if (u.glint) {
        u.glint.position.set(c.position.x + 0.1, c.position.y + 0.08, c.position.z + 0.12);
        u.glint.material.opacity = glint;
        u.glint.material.rotation = t * 0.6;
      }
    });

    return easeIO(seg(a, ...ASM.open));
  }

  // meshes that define the finished laptop's footprint (used to fit it on screen)
  const fitMeshes = [base, lid, ...coins];
  // ---------- screen break: cracks spread over the glass, the panel bleeds and dies, loose glass falls out ----------
  const shardMat = new THREE.MeshPhysicalMaterial({ map: screen.tex, transparent: true, side: THREE.DoubleSide, roughness: 0.05, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.02, emissive: 0xffffff, emissiveMap: screen.tex, emissiveIntensity: 0.6 });
  const shardGroup = new THREE.Group();
  shardGroup.rotation.x = Math.PI / 2; shardGroup.position.set(0, scrCentre.y - 0.002, scrCentre.z);
  shardGroup.visible = false;
  lidPivot.add(shardGroup);
  const frnd = seeded(4242);
  const impact = new THREE.Vector2(sw * 0.08, shh * 0.06);
  const hw = sw / 2, hh = shh / 2;
  const corners = [[hw, hh], [-hw, hh], [-hw, -hh], [hw, -hh]].map(([x, y]) => Math.atan2(y - impact.y, x - impact.x));
  const angles = [...corners];
  for (let i = 0; i < 9; i++) angles.push((i / 9) * Math.PI * 2 + (frnd() - 0.5) * 0.45);
  angles.sort((p, q) => p - q);
  const RINGS = [0, 0.2, 0.42, 0.7, 1];
  // fracture points: rays from the impact to the screen edge, cut by jittered rings
  const pts = angles.map((ang) => {
    const dx = Math.cos(ang), dy = Math.sin(ang);
    const tx2 = dx > 0 ? (hw - impact.x) / dx : dx < 0 ? (-hw - impact.x) / dx : 1e9;
    const ty2 = dy > 0 ? (hh - impact.y) / dy : dy < 0 ? (-hh - impact.y) / dy : 1e9;
    const D = Math.min(tx2, ty2);
    return RINGS.map((f, j) => {
      const ff = j === 0 || j === RINGS.length - 1 ? f : f + (frnd() - 0.5) * 0.08;
      return new THREE.Vector2(impact.x + dx * D * ff, impact.y + dy * D * ff);
    });
  });
  const shards = [];
  for (let k = 0; k < pts.length; k++) {
    const a1 = pts[k], a2 = pts[(k + 1) % pts.length];
    for (let j = 0; j < RINGS.length - 1; j++) {
      const poly = [a1[j], a2[j], a2[j + 1], a1[j + 1]];
      const c = poly.reduce((acc, p) => acc.add(p), new THREE.Vector2()).multiplyScalar(0.25);
      const pos = [], uv = [];
      poly.forEach((p) => { pos.push(p.x - c.x, p.y - c.y, 0); uv.push(p.x / sw + 0.5, p.y / shh + 0.5); });
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      geo.setIndex([0, 1, 2, 0, 2, 3]);
      const m = new THREE.Mesh(geo, shardMat);
      m.position.set(c.x, c.y, 0);
      const dir = c.clone().sub(impact); if (dir.lengthSq() < 1e-6) dir.set(0, 1); dir.normalize();
      m.userData = { home: m.position.clone(), dir, r: frnd(), axis: new THREE.Vector3(frnd() - 0.5, frnd() - 0.5, frnd() - 0.5).normalize(), ring: j, poly };
      shardGroup.add(m); shards.push(m);
    }
  }
  // crack lines in canvas px, revealed with c (0..1): rays first, then the rings between them
  const toPx = (p) => [(p.x / sw + 0.5) * screen.W, (0.5 - p.y / shh) * screen.H];
  const crackLines = (c) => {
    const lines = [];
    pts.forEach((ray, k) => {
      const reach = Math.min(1, c * 1.5) * (RINGS.length - 1);
      for (let j = 0; j < RINGS.length - 1 && j < reach; j++) {
        const f = Math.min(1, reach - j), p0 = ray[j], p1 = ray[j + 1];
        const e = new THREE.Vector2().lerpVectors(p0, p1, f);
        lines.push([...toPx(p0), ...toPx(e)]);
      }
      const next = pts[(k + 1) % pts.length];
      for (let j = 1; j < 3; j++) if (c > 0.3 + j * 0.15) lines.push([...toPx(ray[j]), ...toPx(next[j])]);
    });
    return lines;
  };
  const impactPx = toPx(impact);
  // c: cracks spreading (0..1), s: shatter (0..1)
  // the pieces round the impact that come loose, and the holes they leave in the panel (canvas px)
  const loose = shards.filter((m) => m.userData.ring === 0);
  shards.forEach((m) => { m.visible = m.userData.ring === 0; });
  const holes = loose.map((m) => m.userData.poly.map(toPx));
  // c: cracks spread across the glass (0..1); s: the panel dies and the loose glass falls out (0..1)
  function breakScreen(c, s) {
    screen.setCrack(c > 0 ? { impact: impactPx, lines: crackLines(c), dead: s, holes: s > 0.12 ? holes : [] } : null);
    shardGroup.visible = s > 0.12 && s < 1;
    if (!shardGroup.visible) return;
    shardMat.opacity = 1 - seg(s, 0.7, 1);
    loose.forEach((m) => {
      const { home, dir, r, axis, ring } = m.userData;
      const k = seg(s, 0.12 + ring * 0.1 + r * 0.12, 1);
      // pops a little out of the frame, then drops under gravity, turning over
      m.position.set(home.x + dir.x * k * 0.18, home.y + dir.y * k * 0.18 - k * k * (2.2 + r), Math.sin(Math.min(1, k * 2) * Math.PI / 2) * (0.08 + 0.12 * r) + k * 0.25);
      m.quaternion.setFromAxisAngle(axis, k * (2 + 3 * r));
    });
  }

  return { group, lidPivot, screen, assemble, fitMeshes, breakScreen, setBacklight, screenMesh: scr };
}
