import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import {
  labelTexture, createScreen, createLCD, chartCardTexture, grilleTexture, brushedTexture,
  makeCanvas, canvasTex,
} from './textures.js';

const sh = (m, cast = true, recv = true) => { m.castShadow = cast; m.receiveShadow = recv; return m; };

// soft fake ambient-occlusion blob under objects
let blobTex;
export function aoBlob(w, d, opacity = 0.35) {
  if (!blobTex) {
    const [c, g] = makeCanvas(256, 256);
    const rg = g.createRadialGradient(128, 128, 10, 128, 128, 128);
    rg.addColorStop(0, 'rgba(60,40,25,0.9)'); rg.addColorStop(0.55, 'rgba(60,40,25,0.35)'); rg.addColorStop(1, 'rgba(60,40,25,0)');
    g.fillStyle = rg; g.fillRect(0, 0, 256, 256);
    blobTex = canvasTex(c);
  }
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshBasicMaterial({ map: blobTex, transparent: true, opacity, depthWrite: false }));
  m.rotation.x = -Math.PI / 2; m.position.y = 0.002;
  m.renderOrder = -1;
  return m;
}

// ================= Calculator =================
export const CALC_LAYOUT = [
  ['C', '►', '%', '÷'],
  ['7', '8', '9', '×'],
  ['4', '5', '6', '−'],
  ['1', '2', '3', '+'],
  ['0', '00', '.', '='],
];
// calculator assembly timeline (fractions of a): numbers circle, body is scanned into being,
// buttons rise out of it and each number lands on its button, then the LCD powers on and a sum is typed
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
  const BW = 1.6, BD = 2.35, BH = 0.16;
  const plastic = new THREE.MeshPhysicalMaterial({ color: 0x2a2c30, roughness: 0.55, clearcoat: 0.25, clearcoatRoughness: 0.5, side: THREE.DoubleSide });
  const body = sh(new THREE.Mesh(new RoundedBoxGeometry(BW, BH, BD, 6, 0.07), plastic));
  body.position.y = BH / 2;
  inner.add(body);
  // brushed aluminium top plate
  const plateMat = new THREE.MeshStandardMaterial({ map: brushedTexture('#bfc2c7'), metalness: 0.95, roughness: 0.38 });
  const plate = new THREE.Mesh(new RoundedBoxGeometry(BW - 0.1, 0.012, 0.92, 3, 0.005), plateMat);
  plate.position.set(0, BH + 0.004, -BD / 2 + 0.52);
  inner.add(plate);
  // LCD bezel + LCD
  const lcdFrame = new THREE.Mesh(new RoundedBoxGeometry(BW - 0.3, 0.012, 0.44, 2, 0.004), new THREE.MeshStandardMaterial({ color: 0x1a1b1e, roughness: 0.4 }));
  lcdFrame.position.set(0, BH + 0.01, -BD / 2 + 0.62);
  inner.add(lcdFrame);
  const lcd = createLCD();
  lcd.draw('', '0.');
  const lcdMesh = new THREE.Mesh(new THREE.PlaneGeometry(BW - 0.42, (BW - 0.42) * (220 / 768)),
    new THREE.MeshPhysicalMaterial({ map: lcd.tex, roughness: 0.25, clearcoat: 1, clearcoatRoughness: 0.08 }));
  lcdMesh.rotation.x = -Math.PI / 2; lcdMesh.position.set(0, BH + 0.0175, -BD / 2 + 0.62);
  inner.add(lcdMesh);
  // solar cell
  const [sc, sg] = makeCanvas(256, 64);
  sg.fillStyle = '#2b1d18'; sg.fillRect(0, 0, 256, 64);
  sg.strokeStyle = 'rgba(160,120,100,0.35)'; sg.lineWidth = 2;
  for (let i = 1; i < 4; i++) { sg.beginPath(); sg.moveTo(i * 64, 0); sg.lineTo(i * 64, 64); sg.stroke(); }
  const solar = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.15),
    new THREE.MeshPhysicalMaterial({ map: canvasTex(sc), roughness: 0.15, clearcoat: 1 }));
  solar.rotation.x = -Math.PI / 2; solar.position.set(0.36, BH + 0.0115, -BD / 2 + 0.2);
  inner.add(solar);
  const brand = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 0.14),
    new THREE.MeshBasicMaterial({ map: labelTexture('LEDGER', { color: '#3a3d42', size: 34, weight: 800, w: 256, h: 64 }), transparent: true }));
  brand.rotation.x = -Math.PI / 2; brand.position.set(-0.32, BH + 0.0115, -BD / 2 + 0.2);
  inner.add(brand);
  const model = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 0.1),
    new THREE.MeshBasicMaterial({ map: labelTexture('DS-12  ·  12 DIGITS', { color: '#55595f', size: 20, weight: 700, w: 256, h: 40 }), transparent: true }));
  model.rotation.x = -Math.PI / 2; model.position.set(0.25, BH + 0.0115, -BD / 2 + 0.92);
  inner.add(model);

  const buttons = [], pickables = [];
  const kw = 0.3, kd = 0.22, gx = 0.355, gz = 0.27;
  const x0 = -1.5 * gx, z0 = -BD / 2 + 1.2;
  const style = (k) => {
    if (k === 'C') return [0xc8643b, '#fff4ec'];
    if (k === '=') return [0x2f6f55, '#f1fff8'];
    if ('÷×−+%►'.includes(k)) return [0x74787f, '#ffffff'];
    return [0x3a3c41, '#f4f4f4'];
  };
  const keyGeoCache = {};
  CALC_LAYOUT.forEach((row, r) => {
    row.forEach((key, c) => {
      const [col, txt] = style(key);
      const mat = new THREE.MeshPhysicalMaterial({ color: col, roughness: 0.42, clearcoat: 0.35, clearcoatRoughness: 0.4, emissive: col, emissiveIntensity: 0 });
      const gk = keyGeoCache.k || (keyGeoCache.k = new RoundedBoxGeometry(kw, 0.075, kd, 5, 0.032));
      const btn = sh(new THREE.Mesh(gk, mat), true, true);
      const bg = new THREE.Group();
      bg.add(btn);
      const lblMat = new THREE.MeshBasicMaterial({ map: labelTexture(key, { color: '#ffffff', size: key.length > 1 ? 44 : 58 }), transparent: true, side: THREE.DoubleSide, color: txt });
      const lbl = new THREE.Mesh(new THREE.PlaneGeometry(0.2, 0.2), lblMat);
      lbl.rotation.x = -Math.PI / 2; lbl.position.y = 0.039;
      bg.add(lbl);
      bg.position.set(x0 + c * gx, BH + 0.03, z0 + r * gz);
      inner.add(bg);
      const entry = { key, group: bg, mat, baseY: bg.position.y, btn, lbl, lblMat, txt: new THREE.Color(txt), glyph: new THREE.Color(col).multiplyScalar(0.85), hx: bg.position.x, hz: bg.position.z, idx: buttons.length };
      btn.userData.entry = entry; lbl.userData.entry = entry;
      buttons.push(entry); pickables.push(btn, lbl);
    });
  });
  // ---------- assembly ----------
  const clip = new THREE.Plane(), clipLocal = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0);
  inner.children.forEach((o) => {
    if (o.isMesh && o.material && !buttons.some((b) => b.group === o)) o.material.clippingPlanes = [clip];
  });
  // glowing slice that sweeps across while the body is scanned in
  const scan = new THREE.Mesh(new THREE.BoxGeometry(BW + 0.08, BH + 0.06, 0.012),
    new THREE.MeshBasicMaterial({ color: 0xe4572e, transparent: true, opacity: 0.85, toneMapped: false }));
  scan.position.y = BH / 2;
  inner.add(scan);
  const keyCz = z0 + 2 * gz, hoverY = BH + 0.55, ring = new THREE.Vector3(), hov = new THREE.Vector3(), land = new THREE.Vector3(), p3 = new THREE.Vector3();
  const riseSpan = CASM.rise[1] - CASM.rise[0] - 0.08;
  // rise order: bottom row first, so the keypad fills upwards towards the display
  buttons.forEach((b) => { b.order = (4 - Math.round((b.hz - z0) / gz)) * 4 + Math.round((b.hx - x0) / gx); b.ph = b.idx * 1.7; });
  let settled = false;

  // a: 0 (numbers floating) → 1 (built, powered, sum typed). spread shrinks the ring on phones.
  function assemble(a, t, spread = 1) {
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
    buttons.forEach((b) => {
      const n = buttons.length;
      const pg = easeIO(seg(a, CASM.gather[0] + (b.idx / n) * 0.14, CASM.gather[0] + (b.idx / n) * 0.14 + 0.2));
      const r0 = CASM.rise[0] + (b.order / (n - 1)) * riseSpan;
      const prr = seg(a, r0, r0 + 0.08), pre = easeOut(prr);
      // cap rises out of the body
      b.btn.visible = prr > 0;
      b.group.position.y = b.baseY - 0.095 * (1 - pre);
      // glyph: ring → hover over its slot → down onto the rising cap (positions relative to the cap group)
      const th = (b.idx / n) * Math.PI * 2 + t * 0.3 + a * 5;
      ring.set(Math.cos(th) * R, hoverY + 0.2 + Math.sin(th * 2 + t * 0.8) * 0.12, keyCz + Math.sin(th) * R * 0.85);
      hov.set(b.hx, hoverY, b.hz);
      land.set(b.hx, b.group.position.y + 0.039, b.hz);
      p3.lerpVectors(ring, hov, pg);
      p3.y += Math.sin(pg * Math.PI) * 0.25;
      if (prr > 0) p3.lerpVectors(hov, land, easeIO(prr));
      b.lbl.position.set(p3.x - b.hx, p3.y - b.group.position.y, p3.z - b.hz);
      const wob = (1 - pg) * (1 - prr);
      b.lbl.rotation.set(-Math.PI / 2 + Math.sin(t * 0.9 + b.ph) * 0.4 * wob, 0, (th + Math.sin(t + b.ph)) * wob);
      b.lbl.scale.setScalar(prr > 0 ? 1.3 - 0.3 * pre : 1.9 - 0.6 * pg);
      b.lblMat.color.copy(b.glyph).lerp(b.txt, pre);
    });
  }

  return { group, inner, lcd, buttons, pickables, assemble };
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
