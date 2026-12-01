import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import {
  labelTexture, createScreen, createLCD, chartCardTexture, grilleTexture, brushedTexture,
  makeCanvas, canvasTex,
} from './textures.js';
import { partGeometry, islands } from './model.js';

const sh = (m, cast = true, recv = true) => { m.castShadow = cast; m.receiveShadow = recv; return m; };

// soft fake ambient-occlusion blob under objects
let blobTex;
export function aoBlob(w, d, opacity = 0.35) {
  if (!blobTex) {
    const [c, g] = makeCanvas(256, 256);
    const rg = g.createRadialGradient(128, 128, 10, 128, 128, 128);
    rg.addColorStop(0, 'rgba(20,35,28,0.9)'); rg.addColorStop(0.55, 'rgba(20,35,28,0.35)'); rg.addColorStop(1, 'rgba(20,35,28,0)');
    g.fillStyle = rg; g.fillRect(0, 0, 256, 256);
    blobTex = canvasTex(c);
  }
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshBasicMaterial({ map: blobTex, transparent: true, opacity, depthWrite: false }));
  m.rotation.x = -Math.PI / 2; m.position.y = 0.002;
  m.renderOrder = -1;
  return m;
}

// ================= Calculator =================
// "Calculator" by J-Toastie (poly.pizza, CC-BY 3.0). Its keys are cut out of the model
// one by one, with their printed symbols, so they can rise and land on their own.
export const CALC_LAYOUT = [
  ['%', '√', 'CE', 'C'],
  ['7', '8', '9', '−'],
  ['4', '5', '6', '÷'],
  ['1', '2', '3', '×'],
  ['0', '.', '=', '+'],
];
// key centres in model space, by column and by row
const CALC_COLS = [-0.35, -0.12, 0.11, 0.35], CALC_ROWS = [-0.3, -0.06, 0.17, 0.41, 0.65];
// calculator assembly timeline (fractions of a): symbols circle, body is scanned into being,
// keys rise out of it and each symbol lands on its key, then the LCD powers on and a sum is typed
export const CASM = { ring: [0, 0.3], gather: [0.16, 0.5], print: [0.26, 0.58], rise: [0.52, 0.76], power: [0.77, 0.84], type: [0.85, 0.99] };
const clamp01 = (v) => Math.min(1, Math.max(0, v));
const seg = (a, s, e) => clamp01((a - s) / (e - s));
const easeIO = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const easeOut = (t) => 1 - Math.pow(1 - t, 3);

export function buildCalculator() {
  const group = new THREE.Group();
  const inner = new THREE.Group();
  inner.rotation.x = -0.07; // desk calculators slope toward you
  inner.position.y = 0.06;
  group.add(inner);
  const S = 1.3, MY = -0.053, MZ = -0.08; // model → calculator space: scaled, standing on y = 0, centred on z
  const fit = (g) => g.translate(0, -MY, -MZ).scale(S, S, S);
  const at = (v) => new THREE.Vector3(v.x * S, (v.y - MY) * S, (v.z - MZ) * S);

  // matte black, to match the space black laptop
  const shell = new THREE.MeshPhysicalMaterial({ color: 0x141517, roughness: 0.72, clearcoat: 0.12, clearcoatRoughness: 0.5, envMapIntensity: 0.5 });
  const trim = new THREE.MeshPhysicalMaterial({ color: 0x0e0f11, roughness: 0.65, clearcoat: 0.2 });
  const body = sh(new THREE.Mesh(fit(partGeometry('calculator', 'Text:Main')), shell));
  inner.add(body); // first child: what the phone layout fits on screen
  body.geometry.computeBoundingBox();
  const bb = body.geometry.boundingBox, BW = bb.max.x - bb.min.x, BH = bb.max.y, BD = bb.max.z - bb.min.z;

  // the trim part holds the key recess and display frame (big pieces) and the dark symbols of the light keys (small ones)
  const pieces = [];
  islands(partGeometry('calculator', 'Text:Secondary')).forEach((p) => {
    if (p.size.x > 0.5) { const m = new THREE.Mesh(fit(p.geo.translate(p.centre.x, p.centre.y, p.centre.z)), trim); inner.add(m); }
    else pieces.push({ ...p, mat: trim });
  });

  // LCD: the model's display quad, mapped with the 7-segment texture
  const lcd = createLCD();
  lcd.draw('', '0.');
  const lcdGeo = fit(partGeometry('calculator', 'Text:Screen'));
  lcdGeo.computeBoundingBox();
  const lb = lcdGeo.boundingBox, lp = lcdGeo.attributes.position, luv = [];
  for (let i = 0; i < lp.count; i++) luv.push((lp.getX(i) - lb.min.x) / (lb.max.x - lb.min.x), (lb.max.z - lp.getZ(i)) / (lb.max.z - lb.min.z));
  lcdGeo.setAttribute('uv', new THREE.Float32BufferAttribute(luv, 2));
  const lcdMesh = new THREE.Mesh(lcdGeo, new THREE.MeshBasicMaterial({ map: lcd.tex, toneMapped: false }));
  inner.add(lcdMesh);

  // keys: caps are the big pieces of the three key materials, symbols the flat small ones
  const KEY_COL = { 'Text:ButtonType1': 0x34383d, 'Text:ButtonType2': 0xdfe3e1, 'Text:ButtonType3': 0x1f5c45 };
  const caps = [];
  Object.entries(KEY_COL).forEach(([name, col]) => {
    const mat = new THREE.MeshPhysicalMaterial({ color: col, roughness: 0.42, clearcoat: 0.35, clearcoatRoughness: 0.4 });
    islands(partGeometry('calculator', name)).forEach((p) => (p.size.x > 0.15 ? caps : pieces).push({ ...p, mat, col }));
  });
  const cell = (c) => [
    CALC_ROWS.reduce((b, z, i) => (Math.abs(z - c.z) < Math.abs(CALC_ROWS[b] - c.z) ? i : b), 0),
    CALC_COLS.reduce((b, x, i) => (Math.abs(x - c.x) < Math.abs(CALC_COLS[b] - c.x) ? i : b), 0),
  ];

  const buttons = [], pickables = [];
  caps.forEach((cap) => {
    const [r, c] = cell(cap.centre), key = CALC_LAYOUT[r][c];
    // "=" is the one accent key
    const col = key === '=' ? 0x1f5c45 : cap.col;
    const mat = cap.mat.clone();
    mat.color.setHex(col); mat.emissive = new THREE.Color(col); mat.emissiveIntensity = 0;
    const bg = new THREE.Group();
    bg.position.copy(at(cap.centre));
    const btn = sh(new THREE.Mesh(cap.geo.clone().scale(S, S, S), mat));
    bg.add(btn);
    // this key's symbol pieces, grouped around their own middle
    const mine = pieces.filter((p) => { const [pr, pc] = cell(p.centre); return pr === r && pc === c; });
    const mid = mine.reduce((v, p) => v.add(at(p.centre)), new THREE.Vector3()).multiplyScalar(1 / Math.max(1, mine.length));
    const txt = new THREE.Color(key === '=' ? 0xffffff : mine[0] ? mine[0].mat.color : 0xffffff);
    const lblMat = new THREE.MeshBasicMaterial({ color: txt });
    const lbl = new THREE.Group();
    const lblHome = mid.clone().sub(bg.position);
    lbl.position.copy(lblHome);
    mine.forEach((p) => {
      const m = new THREE.Mesh(p.geo.clone().scale(S, S, S), lblMat);
      m.position.copy(at(p.centre)).sub(mid);
      m.userData.entry = null;
      lbl.add(m);
    });
    bg.add(lbl);
    inner.add(bg);
    const entry = { key, group: bg, mat, baseY: bg.position.y, btn, lbl, lblMat, lblHome, txt, glyph: new THREE.Color(0x1f5c45), hx: bg.position.x, hz: bg.position.z, r, c, idx: 0 };
    btn.userData.entry = entry; lbl.children.forEach((m) => { m.userData.entry = entry; });
    buttons.push(entry); pickables.push(btn, ...lbl.children);
  });
  buttons.sort((p, q) => p.r - q.r || p.c - q.c).forEach((b, i) => { b.idx = i; });

  // ---------- assembly ----------
  const clip = new THREE.Plane(), clipLocal = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0);
  inner.children.forEach((o) => { if (o.isMesh) o.material.clippingPlanes = [clip]; });
  // glowing slice that sweeps across while the body is scanned in
  const scan = new THREE.Mesh(new THREE.BoxGeometry(BW + 0.08, BH + 0.06, 0.012),
    new THREE.MeshBasicMaterial({ color: 0x2f8a63, transparent: true, opacity: 0.85, toneMapped: false }));
  scan.position.y = BH / 2;
  inner.add(scan);
  const z0 = buttons[0].hz, gz = (buttons[buttons.length - 1].hz - z0) / 4;
  const keyCz = z0 + 2 * gz, hoverY = BH + 0.55, ring = new THREE.Vector3(), hov = new THREE.Vector3(), land = new THREE.Vector3(), p3 = new THREE.Vector3();
  const riseSpan = CASM.rise[1] - CASM.rise[0] - 0.08;
  // rise order: bottom row first, so the keypad fills upwards towards the display
  buttons.forEach((b) => { b.order = (4 - b.r) * 4 + b.c; b.ph = b.idx * 1.7; });
  let settled = false;
  // paper tape out of the back edge, like a printing desk calculator
  const tape = createTape(BW * 0.74);
  tape.mesh.position.set(0, BH - 0.03, bb.min.z + 0.08);
  inner.add(tape.mesh);

  // a: 0 (symbols floating) → 1 (built, powered, sum typed). spread shrinks the ring on phones.
  function assemble(a, t, spread = 1) {
    tape.mesh.visible = a >= CASM.power[0];
    inner.updateMatrixWorld(true);
    const pr = easeIO(seg(a, ...CASM.print));
    const cz = (BD / 2 + 0.08) - pr * (BD + 0.16);
    clip.copy(clipLocal).set(clipLocal.normal, -cz).applyMatrix4(inner.matrixWorld);
    scan.visible = pr > 0.001 && pr < 0.999;
    scan.position.z = cz;
    const done = a >= CASM.rise[1];
    if (done && settled) return;
    settled = done;
    const R = (1.55 - 0.3 * easeOut(seg(a, ...CASM.ring))) * spread;
    const n = buttons.length;
    buttons.forEach((b) => {
      const pg = easeIO(seg(a, CASM.gather[0] + (b.idx / n) * 0.14, CASM.gather[0] + (b.idx / n) * 0.14 + 0.2));
      const r0 = CASM.rise[0] + (b.order / (n - 1)) * riseSpan;
      const prr = seg(a, r0, r0 + 0.08), pre = easeOut(prr);
      // cap rises out of the body
      b.btn.visible = prr > 0;
      b.group.position.y = b.baseY - 0.07 * (1 - pre);
      // symbol: ring → hover over its key → down onto the rising cap (positions relative to the cap group)
      const th = (b.idx / n) * Math.PI * 2 + t * 0.3 + a * 5;
      ring.set(Math.cos(th) * R, hoverY + 0.2 + Math.sin(th * 2 + t * 0.8) * 0.12, keyCz + Math.sin(th) * R * 0.85);
      hov.set(b.hx + b.lblHome.x, hoverY, b.hz + b.lblHome.z);
      land.copy(b.group.position).add(b.lblHome);
      p3.lerpVectors(ring, hov, pg);
      p3.y += Math.sin(pg * Math.PI) * 0.25;
      if (prr > 0) p3.lerpVectors(hov, land, easeIO(prr));
      b.lbl.position.set(p3.x - b.hx, p3.y - b.group.position.y, p3.z - b.hz);
      const wob = (1 - pg) * (1 - prr);
      b.lbl.rotation.set(Math.sin(t * 0.9 + b.ph) * 0.4 * wob, (th + Math.sin(t + b.ph)) * wob, 0);
      b.lbl.scale.setScalar(prr > 0 ? 1.3 - 0.3 * pre : 1.9 - 0.6 * pg);
      b.lblMat.color.copy(b.glyph).lerp(b.txt, pre);
    });
  }

  return { group, inner, lcd, buttons, pickables, assemble, tape };
}

// ================= Receipt tape =================
// A strip of till roll that feeds out as sums are printed. The canvas holds the whole roll,
// newest entry at the bottom (v = 0 at the slot); feed() runs every frame and pushes paper out.
function createTape(width) {
  const PX = 512, PH = 2048, LMAX = width * (PH / PX);
  const [cv, g] = makeCanvas(PX, PH);
  const tex = canvasTex(cv);
  const mat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.92, side: THREE.DoubleSide });
  const mesh = new THREE.Mesh(new THREE.BufferGeometry(), mat);
  mesh.castShadow = true;
  const entries = [];
  const LINE = 58;
  const paint = () => {
    g.fillStyle = '#fbfaf5'; g.fillRect(0, 0, PX, PH);
    // faint paper grain
    for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(120,110,90,${Math.random() * 0.05})`; g.fillRect(Math.random() * PX, Math.random() * PH, 2, 2); }
    g.font = '700 40px "Courier New", ui-monospace, monospace'; g.fillStyle = '#1d201e'; g.textBaseline = 'middle';
    let y = PH - 40;
    const row = (l, r = '') => { g.textAlign = 'left'; g.fillText(l, 34, y); g.textAlign = 'right'; g.fillText(r, PX - 34, y); y -= LINE; };
    const rule = () => { g.fillText('- '.repeat(16), 34, y + LINE / 2 - 4); };
    [...entries].reverse().forEach(({ parts, val }) => {
      row('', val + ' *'); row(...parts.slice(-1).map((p) => [p, '='])[0]);
      parts.slice(0, -1).reverse().forEach((p) => row(p));
      rule(); y -= 26;
    });
    g.textAlign = 'center'; g.font = '700 36px "Courier New", ui-monospace, monospace';
    g.fillText('RAO ALI  ·  TAPE', PX / 2, y); y -= LINE;
    tex.needsUpdate = true;
    return PH - y; // px of paper used
  };
  let target = paint() / PH * LMAX, len = target;
  // tape centreline: out of the back edge, rising gently away, the free end curling over
  const N = 70, idx = [];
  for (let i = 0; i < N - 1; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  const geo = mesh.geometry;
  const pos = new THREE.BufferAttribute(new Float32Array(N * 6), 3), uv = new THREE.BufferAttribute(new Float32Array(N * 4), 2);
  geo.setAttribute('position', pos); geo.setAttribute('uv', uv); geo.setIndex(idx);
  mesh.frustumCulled = false;
  const build = (t) => {
    let y = 0, z = 0;
    const off = target - len, ds = len / (N - 1); // off: paper still inside the calculator
    for (let i = 0; i < N; i++) {
      const s = i * ds, fromEnd = len - s;
      const th = 0.18 + Math.sin(s * 3 + t * 0.6) * 0.04 + (fromEnd < 0.45 ? Math.pow(1 - fromEnd / 0.45, 2) * 2.4 : 0);
      if (i) { y += Math.sin(th) * ds; z -= Math.cos(th) * ds; }
      const v = (s + off) / LMAX;
      pos.setXYZ(i * 2, -width / 2, y, z); pos.setXYZ(i * 2 + 1, width / 2, y, z);
      uv.setXY(i * 2, 0, v); uv.setXY(i * 2 + 1, 1, v);
    }
    pos.needsUpdate = true; uv.needsUpdate = true;
    geo.computeVertexNormals();
  };
  build(0);
  return {
    mesh,
    // one printed sum: the parts of the expression, then the result
    print(expr, val) {
      const parts = expr.replace(/s*=$/, '').split(/ (?=[+−×÷] )/);
      entries.push({ parts, val });
      if (entries.length > 6) entries.shift();
      target = Math.min(LMAX * 0.98, paint() / PH * LMAX);
    },
    feed(dt, t) {
      len += Math.min(dt * 0.9, Math.max(0, target - len));
      if (len > target) len = target;
      build(t);
    },
    printing: () => target - len > 0.002,
  };
}

// ================= Coins =================
function coinBump() {
  const [c, g] = makeCanvas(256, 256);
  g.fillStyle = '#808080'; g.fillRect(0, 0, 256, 256);
  g.strokeStyle = '#d8d8d8'; g.lineWidth = 10;
  g.beginPath(); g.arc(128, 128, 104, 0, 7); g.stroke();
  for (let i = 0; i < 60; i++) {
    const a = (i / 60) * Math.PI * 2;
    g.fillStyle = '#c0c0c0';
    g.beginPath(); g.arc(128 + Math.cos(a) * 88, 128 + Math.sin(a) * 88, 3, 0, 7); g.fill();
  }
  g.fillStyle = '#e0e0e0'; g.font = '700 96px Fraunces, Georgia, serif';
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('Rs', 128, 134);
  const t = new THREE.CanvasTexture(c);
  return t;
}
let coinParts;
export function makeCoin() {
  if (!coinParts) {
    const R = 0.27, T = 0.05;
    const prof = [[0, 0], [R - 0.01, 0], [R, 0.006], [R, T - 0.006], [R - 0.01, T], [R - 0.035, T], [R - 0.04, T - 0.008], [0, T - 0.008]]
      .map(([x, y]) => new THREE.Vector2(x, y));
    coinParts = {
      T, geo: new THREE.LatheGeometry(prof, 64), face: new THREE.CircleGeometry(R - 0.04, 64),
      gold: new THREE.MeshPhysicalMaterial({ color: 0xd9b25c, metalness: 1, roughness: 0.26, clearcoat: 0.2 }),
      faceMat: new THREE.MeshPhysicalMaterial({ color: 0xd9b25c, metalness: 1, roughness: 0.3, bumpMap: coinBump(), bumpScale: 2.5 }),
    };
  }
  const { T, geo, face, gold, faceMat } = coinParts;
  const coin = new THREE.Group();
  coin.add(sh(new THREE.Mesh(geo, gold)));
  const f = new THREE.Mesh(face, faceMat); f.rotation.x = -Math.PI / 2; f.position.y = T - 0.0075; coin.add(f);
  const b = new THREE.Mesh(face, faceMat); b.rotation.x = Math.PI / 2; b.position.y = 0.001; coin.add(b);
  return coin;
}

// ================= Notebook + pen =================
export function buildNotebook() {
  const g = new THREE.Group();
  const [c, cx] = makeCanvas(256, 256);
  cx.fillStyle = '#2f4a3e'; cx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 4000; i++) { cx.fillStyle = `rgba(0,0,0,${Math.random() * 0.12})`; cx.fillRect(Math.random() * 256, Math.random() * 256, 1.5, 1.5); }
  const leather = new THREE.MeshPhysicalMaterial({ map: canvasTex(c), roughness: 0.75, sheen: 0.5, sheenColor: new THREE.Color(0x6f8f80) });
  const cover = sh(new THREE.Mesh(new RoundedBoxGeometry(1.75, 0.2, 2.45, 4, 0.05), leather));
  cover.position.y = 0.1; g.add(cover);
  const pages = new THREE.Mesh(new THREE.BoxGeometry(1.66, 0.15, 2.36), new THREE.MeshStandardMaterial({ color: 0xf2e9d6, roughness: 0.95 }));
  pages.position.set(0.05, 0.1, 0); g.add(pages);
  const band = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.205, 2.47), new THREE.MeshStandardMaterial({ color: 0x1a1a1a, roughness: 0.6 }));
  band.position.set(0.62, 0.1, 0); g.add(band);
  const ribbon = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.004, 0.5), new THREE.MeshStandardMaterial({ color: 0xb8913a, roughness: 0.6 }));
  ribbon.position.set(-0.3, 0.002, 1.4); g.add(ribbon);
  // pen
  const pen = new THREE.Group();
  const black = new THREE.MeshPhysicalMaterial({ color: 0x0e0e10, roughness: 0.2, clearcoat: 1 });
  const goldM = new THREE.MeshStandardMaterial({ color: 0xc9a24a, metalness: 1, roughness: 0.25 });
  const barrel = sh(new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.04, 1.2, 32), black)); pen.add(barrel);
  const capRing = new THREE.Mesh(new THREE.CylinderGeometry(0.047, 0.047, 0.05, 32), goldM); capRing.position.y = 0.2; pen.add(capRing);
  const tip = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.16, 32), goldM); tip.position.y = -0.68; tip.rotation.z = Math.PI; pen.add(tip);
  const clip = new THREE.Mesh(new THREE.BoxGeometry(0.015, 0.45, 0.02), goldM); clip.position.set(0.05, 0.38, 0); pen.add(clip);
  pen.rotation.z = Math.PI / 2; pen.rotation.y = 0.35; pen.position.set(0.05, 0.25, 0.3);
  g.add(pen);
  g.add(aoBlob(2.4, 3.0, 0.35));
  return g;
}

// ================= AI glass orb =================
export function buildOrb() {
  const group = new THREE.Group();
  const glass = new THREE.Mesh(new THREE.SphereGeometry(0.48, 64, 64), new THREE.MeshPhysicalMaterial({
    color: 0xf8f1e6, roughness: 0.12, metalness: 0.05, iridescence: 1, sheen: 1, sheenColor: new THREE.Color(0xf0c9a8),
    iridescenceIOR: 1.6, iridescenceThicknessRange: [250, 800], clearcoat: 1, clearcoatRoughness: 0.05, envMapIntensity: 1.3,
  }));
  group.add(glass);
  const core = new THREE.Mesh(new THREE.IcosahedronGeometry(0.13, 4), new THREE.MeshStandardMaterial({ color: 0xc8643b, roughness: 0.25, metalness: 0.2, emissive: 0xc8643b, emissiveIntensity: 0.35 }));
  core.visible = false; group.add(core);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.72, 0.008, 12, 160), new THREE.MeshStandardMaterial({ color: 0xc9a24a, metalness: 1, roughness: 0.2 }));
  ring.rotation.x = 1.25; group.add(ring);
  const ring2 = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.005, 12, 160), new THREE.MeshStandardMaterial({ color: 0xc8643b, metalness: 0.6, roughness: 0.3 }));
  ring2.rotation.x = 1.9; ring2.rotation.y = 0.6; group.add(ring2);
  // orbiting data beads
  const beads = new THREE.Group();
  for (let i = 0; i < 3; i++) {
    const b = new THREE.Mesh(new THREE.SphereGeometry(0.035, 16, 16), new THREE.MeshStandardMaterial({ color: [0x1f5c45, 0xc8643b, 0xc9a24a][i], metalness: 0.4, roughness: 0.3 }));
    b.userData.phase = (i / 3) * Math.PI * 2;
    beads.add(b);
  }
  group.add(beads);
  group.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  return { group, core, ring, ring2, beads };
}

// ================= Frosted glass chart panels =================
export function buildPanels() {
  const group = new THREE.Group();
  const defs = [['bars', -2.6, 2.5, -1.4, 0.35], ['line', 0, 3.3, -2.0, 0], ['donut', 2.6, 2.5, -1.4, -0.35]];
  const items = defs.map(([k, x, y, z, ry]) => {
    const p = new THREE.Group();
    const glassMat = new THREE.MeshPhysicalMaterial({ color: 0xfffcf6, roughness: 0.35, clearcoat: 0.6, clearcoatRoughness: 0.2, transparent: true, opacity: 0 });
    const glass = new THREE.Mesh(new RoundedBoxGeometry(2.2, 1.38, 0.05, 4, 0.025), glassMat);
    glass.castShadow = true; p.add(glass);
    const chartMat = new THREE.MeshBasicMaterial({ map: chartCardTexture(k), transparent: true, opacity: 0, depthWrite: false });
    const chart = new THREE.Mesh(new THREE.PlaneGeometry(2.1, 1.31), chartMat);
    chart.position.z = 0.03; p.add(chart);
    p.position.set(x, y, z); p.rotation.y = ry;
    group.add(p);
    return { p, glassMat, chartMat, baseY: y };
  });
  return { group, items };
}
