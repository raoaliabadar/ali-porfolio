import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { createScreen, makeCanvas, canvasTex } from './textures.js';
import { aoBlob } from './objects.js';
import { buildDeskProps } from './desk.js';
import { phys } from './lite.js';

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

// assembly timeline, as fractions of a. At a = 0 the keyboard keys spell the name, standing up and facing
// the viewer; then they fly off the letters into their slots on the keyboard while the laptop builds round them.
export const ASM = {
  keys: [0.04, 0.5], keyDur: 0.17, deck: [0.1, 0.32], pad: [0.42, 0.56], lid: [0.46, 0.72], props: [0.78, 0.95],
};
// where the parts come in from (laptop units)
const ENTER = { deck: -0.55, padY: 0.3, padZ: 0.65, lidY: 0.4, lidZ: -0.45 };
const LID_STAND = 1.73; // the lid's opening angle in the finished hero pose (0.92 × 1.88)

// the name, as a pixel font: one key cap per lit cell ('#'), 7 rows high
const NAME_TEXT = 'Rao Ali';
const GLYPHS = {
  R: ['####.', '#...#', '#...#', '####.', '#.#..', '#..#.', '#...#'],
  a: ['....', '....', '.##.', '...#', '.###', '#..#', '.###'],
  o: ['....', '....', '.##.', '#..#', '#..#', '#..#', '.##.'],
  A: ['.###.', '#...#', '#...#', '#####', '#...#', '#...#', '#...#'],
  l: ['#', '#', '#', '#', '#', '#', '#'],
  i: ['#', '.', '#', '#', '#', '#', '#'],
  ' ': ['.', '.', '.', '.', '.', '.', '.'],
};
const CELL = 0.2; // one pixel of the name (a key cap is scaled to a square a little smaller than this)
function nameCells() {
  const cells = [];
  let col = 0;
  [...NAME_TEXT].forEach((ch) => {
    const g = GLYPHS[ch];
    g.forEach((row, r) => [...row].forEach((v, c) => { if (v === '#') cells.push({ col: col + c, row: r }); }));
    col += g[0].length + 1;
  });
  const cols = col - 1;
  return cells.map((p) => ({ ...p, x: (p.col - (cols - 1) / 2) * CELL, y: (3 - p.row) * CELL }));
}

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
  const alu = phys({ color: 0x202125, metalness: 0.65, roughness: 0.38, clearcoat: 0.25, clearcoatRoughness: 0.35, envMapIntensity: 0.8 });
  const aluLid = alu.clone();
  const keyMat = phys({ color: 0x0d0d0f, roughness: 0.55, metalness: 0.05, clearcoat: 0.2, clearcoatRoughness: 0.6 });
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
  // keyboard backlight: legends brighten and a soft warm glow shows between the keys once the laptop is on
  const legendOff = new THREE.Color(0x9ba1a6), legendOn = new THREE.Color(0xffffff);
  wellMat.emissive = new THREE.Color(0xe0c08c);
  function setBacklight(v) {
    legendMat.color.lerpColors(legendOff, legendOn, v);
    wellMat.emissiveIntensity = 0.22 * v;
  }
  setBacklight(0);

  // the name: the key caps closest to a square light its cells, matched left to right so every key flies a short,
  // tidy path down to its slot; the rest (space bar, shifts, return ...) wait hidden and grow in as they fly
  const rnd = seeded(20261201);
  const NAME_Y = BASE_H + 1.15, NAME_Z = kbCz + 0.5;
  const cells = nameCells();
  const squareness = (k) => Math.abs(k.w / k.d - 1) + k.w;
  const lit = [...keys].sort((p, q) => squareness(p) - squareness(q)).slice(0, cells.length).sort((p, q) => p.x - q.x || p.z - q.z);
  [...cells].sort((p, q) => p.x - q.x || q.y - p.y).forEach((c, i) => { lit[i].cell = c; });
  const maxCol = Math.max(...cells.map((c) => c.col));
  const flight = ASM.keys[1] - ASM.keys[0] - ASM.keyDur;
  keys.forEach((k) => {
    const c = k.cell;
    k.n = c ? new THREE.Vector3(c.x, NAME_Y + c.y, NAME_Z) : new THREE.Vector3(k.x * 0.6, NAME_Y, NAME_Z - 0.3);
    // the name lets go letter by letter, left to right; hidden keys go with the letters above their slot
    const order = c ? c.col / maxCol : (k.x + KB_W / 2) / KB_W;
    k.delay = ASM.keys[0] + Math.min(1, order + rnd() * 0.06) * flight;
    // before the name forms (page load) every key is tumbling somewhere round it
    const ang = rnd() * Math.PI * 2, rad = 1.6 + rnd() * 2.2;
    k.mix = new THREE.Vector3(Math.cos(ang) * rad * 1.4, Math.sin(ang) * rad * 0.8, (rnd() - 0.5) * 2.5);
    k.spin = new THREE.Vector3((rnd() - 0.5) * 7, (rnd() - 0.5) * 7, (rnd() - 0.5) * 7);
  });
  const qUp = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), Math.PI / 2); // key top facing the viewer

  // the name reacts: keys near the pointer lift towards the viewer, turn cream and face it; a typing ripple
  // runs along the letters every few seconds; a letter pressed on the real keyboard pops its key out
  const HOT = new THREE.Color(0xd8bd8f), BASE = keyMat.color.clone();
  keys.forEach((k) => {
    k.fx = 0; k.poke = 0;
    if (!k.cell) return;
    k.m.material = k.mat = keyMat.clone();
    k.mat.emissive = HOT.clone(); k.mat.emissiveIntensity = 0;
  });
  const ptr = new THREE.Vector3(), inv = new THREE.Matrix4(), lray = new THREE.Ray();
  const namePlane = new THREE.Plane(new THREE.Vector3(0, 0, 1), -NAME_Z);
  let ptrOn = false;
  function setPointer(ray) {
    ptrOn = false;
    if (!ray) return;
    lray.copy(ray).applyMatrix4(inv.copy(keysGroup.matrixWorld).invert());
    ptrOn = !!lray.intersectPlane(namePlane, ptr);
  }
  function pokeKey(label) {
    keys.forEach((k) => { if (k.cell && k.label && k.label.toUpperCase() === label) k.poke = 1; });
  }

  // trackpad (dark glass, flush with the deck) and the Touch ID button's ring
  const padMat = phys({ color: 0x111215, metalness: 0.2, roughness: 0.42, clearcoat: 0.25, clearcoatRoughness: 0.35, envMapIntensity: 0.3 });
  const touchMat = phys({ color: 0x3a3c41, metalness: 0.9, roughness: 0.3 });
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
  const bezelMat = phys({ color: 0x050506, roughness: 0.1, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.04 });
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
  const glossMat = phys({ transparent: true, opacity: 0.08, roughness: 0.05, metalness: 0, clearcoat: 1, color: 0xffffff });
  const gloss = new THREE.Mesh(scrGeo, glossMat);
  gloss.position.y = -0.001;
  lidPivot.add(gloss);

  // ---------- desk props beside the laptop: invoice + rubber stamp, bar chart ----------
  const props = buildDeskProps();
  group.add(props.group);

  // ---------- assembly ----------
  let keysSettled = false;
  const qA = new THREE.Quaternion(), qI = new THREE.Quaternion(), eA = new THREE.Euler(), vA = new THREE.Vector3(), vB = new THREE.Vector3();
  const SQ = CELL * 0.84, THICK = 3.2; // in the name each cap is a square block, thicker than a key
  // mix (page load, 1 → 0): keys tumble in from all round and lock into the name.
  // Then each key leaves its letter, arcs over to just above its slot turning flat, and drops in with a key-press dip.
  let lastT = 0;
  const clampT = (v) => Math.max(-0.7, Math.min(0.7, v));
  function placeKeys(a, t, mix) {
    const mx = easeIO(mix);
    const dt = Math.min(0.1, Math.max(0, t - lastT)); lastT = t;
    const sweep = ((t % 5.5) / 5.5) * (maxCol + 16) - 8; // typing ripple position, in name columns
    keys.forEach((k) => {
      const p = seg(a, k.delay, k.delay + ASM.keyDur), { m } = k;
      // reaction: pointer nearby, the typing ripple or a real key press; fades out as the key leaves the name
      let fx = 0, dx = 0, dy = 0;
      if (k.cell) {
        let h = 0;
        if (ptrOn) { dx = ptr.x - k.n.x; dy = ptr.y - k.n.y; h = Math.exp(-(dx * dx + dy * dy) / 0.2); }
        const rip = mix < 0.01 ? Math.exp(-((sweep - k.cell.col) ** 2) / 1.4) * 0.6 : 0;
        k.poke = Math.max(0, k.poke - dt * 1.4);
        k.fx += (Math.max(h, rip, k.poke) - k.fx) * Math.min(1, dt * 9);
        fx = t > 0 ? k.fx * Math.max(0, 1 - p * 4) : 0; // t = 0: a layout fit, measure the name at rest
        k.mat.color.lerpColors(BASE, HOT, fx * 0.85); k.mat.emissiveIntensity = fx * 0.5;
      }
      if (p >= 1) { m.position.set(k.x, k.y, k.z); m.quaternion.identity(); m.scale.set(1, 1, 1); return; }
      // in the name: a square block, with a slow shimmer running along the letters
      const wave = Math.sin(t * 2 - k.n.x * 1.3);
      vA.copy(k.n).addScaledVector(k.mix, mx); vA.z += wave * 0.03 + fx * 0.3;
      // a lifted key turns its face towards the pointer and tips up a little
      qA.setFromEuler(eA.set(clampT(-dy * 2.5) * fx - 0.25 * fx, clampT(dx * 2.5) * fx, 0)).multiply(qUp)
        .multiply(qI.setFromEuler(eA.set(k.spin.x * mx + wave * 0.06, k.spin.y * mx, k.spin.z * mx)));
      const s0 = k.cell ? 1 : 0;
      if (p <= 0) {
        m.position.copy(vA); m.quaternion.copy(qA);
        m.scale.set((SQ / k.w) * s0 + 1e-4, THICK * s0 + 1e-4, (SQ / k.d) * s0 + 1e-4);
        return;
      }
      vB.set(k.x, k.y + 0.32, k.z); // just above the slot
      const f = easeIO(Math.min(1, p / 0.8));
      m.position.lerpVectors(vA, vB, f);
      m.position.y += Math.sin(f * Math.PI) * 0.35;
      m.quaternion.slerpQuaternions(qA, qI.identity(), easeOut(Math.min(1, p / 0.7)));
      const g = easeOut(Math.min(1, p / 0.6));
      m.scale.set((SQ / k.w) * s0 * (1 - g) + g, THICK * s0 * (1 - g) + g, (SQ / k.d) * s0 * (1 - g) + g);
      if (p > 0.8) { const d = (p - 0.8) / 0.12; m.position.set(k.x, k.y + 0.32 * (1 - Math.min(1, d * d)), k.z); }
      if (p > 0.92) m.position.y = k.y - Math.sin(((p - 0.92) / 0.08) * Math.PI) * 0.012;
    });
  }

  const fadeDeck = fader([alu, wellMat, grillMat, edgeMat]);
  const fadePad = fader([padMat, touchMat]);
  const fadeLid = fader([aluLid, bezelMat, scrMat, glossMat]);
  // a: 0 (keys spell the name) → 1 (finished laptop). mix: 1 while the keys are still scattered on page load.
  // Returns how far the lid is open (0..1).
  function assemble(a, t = 0, mix = 0) {
    const done = a >= ASM.keys[1];
    if (!(done && keysSettled)) placeKeys(a, t, mix);
    keysSettled = done && mix === 0;

    // deck rises in under the keys as the name lets go
    const fd = easeOut(seg(a, ...ASM.deck));
    deck.position.y = ENTER.deck * (1 - fd);
    deck.visible = fd > 0.002; fadeDeck(fd);
    shadow.visible = deck.visible; shadow.position.y = deck.position.y - 0.01; shadow.material.opacity = 0.55 * fd;

    // trackpad slides in from the front and drops into place
    const fp = seg(a, ...ASM.pad);
    pad.position.set(0, ENTER.padY * (1 - fp * fp), ENTER.padZ * (1 - easeOut(fp)));
    pad.visible = fp > 0.002; fadePad(Math.min(1, fp * 2));

    // lid comes down from behind, already standing at its angle, and clicks onto the hinge. Its own opening
    // (returned below) runs with the docking, so the screen keeps its angle.
    const fl = easeIO(seg(a, ...ASM.lid));
    const click = seg(a, ASM.lid[1], ASM.lid[1] + 0.05);
    lidMount.position.set(lidHome.x, lidHome.y + ENTER.lidY * (1 - fl), lidHome.z + ENTER.lidZ * (1 - fl));
    lidMount.rotation.x = -LID_STAND * (1 - fl) + (click > 0 && click < 1 ? Math.sin(click * Math.PI * 2) * 0.035 * (1 - click) : 0);
    lidMount.visible = fl > 0.002; fadeLid(Math.min(1, fl * 5));

    props.update(a, t);

    return fl;
  }

  // the keys spelling the name (used to fit it on screen)
  const kitMeshes = [keysGroup];
  // meshes that define the finished laptop's footprint (used to fit it on screen)
  const fitMeshes = [base, lid, ...props.fitMeshes];

  return { group, lidPivot, screen, assemble, fitMeshes, kitMeshes, setBacklight, setPointer, pokeKey, screenMesh: scr };
}
