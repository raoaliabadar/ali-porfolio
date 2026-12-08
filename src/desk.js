import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { makeCanvas, canvasTex, rr } from './textures.js';
import { phys } from './lite.js';

// Desk props beside the laptop (laptop units: 1 ≈ 10.5 cm, y = 0 is the desk).
// Right: an invoice with a rubber stamp that keeps coming over and stamping it "APPROVED".
// Left: a small bar chart whose bars grow in and jump each time the stamp lands.

const clamp01 = (v) => Math.min(1, Math.max(0, v));
const seg = (a, s, e) => clamp01((a - s) / (e - s));
const easeIO = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const easeOut = (t) => 1 - Math.pow(1 - t, 3);
const easeBack = (t) => 1 + 2.4 * Math.pow(t - 1, 3) + 1.4 * Math.pow(t - 1, 2);
const sh = (m) => { m.castShadow = true; m.receiveShadow = true; return m; };

const INK = '#b2382b';
const FONT = '"Inter Tight", Inter, Arial, sans-serif';

function drawInvoice(g, w, h) {
  g.fillStyle = '#fffdf8'; g.fillRect(0, 0, w, h);
  g.fillStyle = '#e9dcc2'; g.fillRect(0, 0, w, 20);
  g.fillStyle = '#1d1a16'; g.font = `700 58px ${FONT}`; g.textBaseline = 'top';
  g.fillText('INVOICE', 44, 60);
  g.fillStyle = '#8a6a3d'; g.fillRect(44, 136, 90, 8);
  // address block and table rows, drawn as grey bars (no real figures)
  g.fillStyle = '#d9d2c4';
  [[44, 176, 190], [44, 200, 150], [w - 214, 70, 170], [w - 184, 96, 140]].forEach(([x, y, l]) => { rr(g, x, y, l, 10, 5); g.fill(); });
  g.fillStyle = '#f4ecdc'; g.fillRect(44, 250, w - 88, 34);
  for (let i = 0; i < 6; i++) {
    const y = 310 + i * 44;
    g.fillStyle = '#d9d2c4';
    rr(g, 56, y, 150 + ((i * 53) % 110), 10, 5); g.fill();
    rr(g, w - 150, y, 90, 10, 5); g.fill();
    g.fillStyle = '#efe8da'; g.fillRect(44, y + 28, w - 88, 2);
  }
  g.fillStyle = '#1d1a16'; g.fillRect(w - 260, 590, 216, 4);
  rr(g, w - 160, 610, 116, 14, 7); g.fill();
}

function drawMark(g, w, h) {
  g.clearRect(0, 0, w, h);
  g.strokeStyle = INK; g.fillStyle = INK;
  g.lineWidth = 12; rr(g, 14, 14, w - 28, h - 28, 26); g.stroke();
  g.lineWidth = 4; rr(g, 34, 34, w - 68, h - 68, 16); g.stroke();
  g.textAlign = 'center'; g.textBaseline = 'middle';
  let fs = 104;
  do { g.font = `800 ${fs}px ${FONT}`; fs -= 4; } while (g.measureText('APPROVED').width > w - 120 && fs > 40);
  g.fillText('APPROVED', w / 2, h / 2 + 6);
  // worn rubber: knock out little specks so it reads as a real ink stamp
  g.globalCompositeOperation = 'destination-out';
  let s = 9;
  const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 420; i++) {
    g.globalAlpha = 0.3 + rnd() * 0.7;
    g.beginPath(); g.arc(rnd() * w, rnd() * h, 0.8 + rnd() * 3.2, 0, 7); g.fill();
  }
  g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
}

export function buildDeskProps() {
  const group = new THREE.Group();

  // ---------- invoice ----------
  const PW = 1.0, PD = 1.3;
  const [ic, ig] = makeCanvas(512, 666);
  drawInvoice(ig, 512, 666);
  const invTex = canvasTex(ic);
  const paper = new THREE.Group();
  const sheet = new THREE.Mesh(new THREE.BoxGeometry(PW, 0.008, PD), [
    ...Array(2).fill(phys({ color: 0xf3ede2, roughness: 0.9 })),
    phys({ map: invTex, roughness: 0.85 }), phys({ color: 0xf3ede2, roughness: 0.9 }),
    ...Array(2).fill(phys({ color: 0xf3ede2, roughness: 0.9 })),
  ]);
  sheet.receiveShadow = true; sheet.position.y = 0.004;
  paper.add(sheet);
  const PAPER = new THREE.Vector3(2.42, 0, 0.22), PAPER_RY = -0.14;
  group.add(paper);

  // the ink mark, on the lower half of the invoice
  const MW = 0.66, MH = 0.33, MARK_RZ = 0.16;
  const [mc, mg] = makeCanvas(512, 256);
  drawMark(mg, 512, 256);
  const markTex = canvasTex(mc);
  const markMat = new THREE.MeshStandardMaterial({ map: markTex, transparent: true, roughness: 0.6, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, opacity: 0 });
  const mark = new THREE.Mesh(new THREE.PlaneGeometry(MW, MH), markMat);
  mark.rotation.set(-Math.PI / 2, 0, MARK_RZ);
  const MARK_LOCAL = new THREE.Vector3(0.02, 0.0095, 0.22);
  mark.position.copy(MARK_LOCAL);
  paper.add(mark);
  // a puff of air under the stamp when it hits
  const ringMat = new THREE.MeshBasicMaterial({ color: 0xfff8ea, transparent: true, opacity: 0, depthWrite: false });
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.42, 0.5, 48), ringMat);
  ring.rotation.x = -Math.PI / 2; ring.position.set(MARK_LOCAL.x, 0.012, MARK_LOCAL.z);
  paper.add(ring);

  // redraw the textures once the web fonts are in
  document.fonts?.ready.then(() => { drawInvoice(ig, 512, 666); drawMark(mg, 512, 256); invTex.needsUpdate = true; markTex.needsUpdate = true; });

  // ---------- rubber stamp ----------
  const stamp = new THREE.Group(); // origin at the centre of the rubber face
  const body = new THREE.Group();
  stamp.add(body);
  const wood = phys({ color: 0xb88a55, roughness: 0.55, clearcoat: 0.5, clearcoatRoughness: 0.4 });
  const dark = phys({ color: 0x2a211a, roughness: 0.4, clearcoat: 0.6 });
  const rubber = new THREE.MeshStandardMaterial({ color: 0x7a2a22, roughness: 0.8 });
  const pad = sh(new THREE.Mesh(new RoundedBoxGeometry(MW + 0.02, 0.035, MH + 0.02, 2, 0.01), rubber));
  pad.position.y = 0.0175; body.add(pad);
  const blk = sh(new THREE.Mesh(new RoundedBoxGeometry(MW + 0.06, 0.1, MH + 0.06, 3, 0.03), wood));
  blk.position.y = 0.085; body.add(blk);
  const neck = sh(new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.07, 0.2, 24), wood));
  neck.position.y = 0.23; body.add(neck);
  const knob = sh(new THREE.Mesh(new THREE.SphereGeometry(0.11, 32, 20), dark));
  knob.scale.set(1, 0.85, 1); knob.position.y = 0.39; body.add(knob);
  group.add(stamp);

  // where the stamp waits (behind the invoice) and where it lands (right on the mark)
  const REST = new THREE.Vector3(2.5, 0, -0.78);
  const HIT = new THREE.Vector3();
  const markWorld = () => {
    HIT.copy(MARK_LOCAL).applyAxisAngle(THREE.Object3D.DEFAULT_UP, PAPER_RY).add(paper.position);
    HIT.y = paper.position.y + 0.0095;
    return HIT;
  };

  // ---------- bar chart ----------
  const chart = new THREE.Group();
  chart.position.set(-2.42, 0, 0.18); chart.rotation.y = 0.16;
  group.add(chart);
  const plate = sh(new THREE.Mesh(new RoundedBoxGeometry(1.0, 0.03, 0.46, 2, 0.012), phys({ color: 0xf4ecdc, roughness: 0.7 })));
  plate.position.y = 0.015; chart.add(plate);
  const HEIGHTS = [0.3, 0.46, 0.62, 0.86];
  const barCols = [0xe9dcc2, 0xd8c29b, 0xc3a36f, 0x8a6a3d];
  const bars = HEIGHTS.map((h, i) => {
    const geo = new RoundedBoxGeometry(0.16, 1, 0.16, 2, 0.02);
    geo.translate(0, 0.5, 0);
    const m = sh(new THREE.Mesh(geo, phys({ color: barCols[i], roughness: 0.45, clearcoat: 0.4 })));
    m.position.set(-0.33 + i * 0.22, 0.03, 0);
    m.userData.h = h; m.userData.bump = 0;
    chart.add(m);
    return m;
  });
  // trend arrow over the bars, drawn on with a draw range
  const pts = HEIGHTS.map((h, i) => new THREE.Vector3(-0.33 + i * 0.22, 0.03 + h + 0.14, 0.0));
  pts.push(pts[3].clone().add(new THREE.Vector3(0.12, 0.12, 0)));
  const curve = new THREE.CatmullRomCurve3(pts, false, 'catmullrom', 0.2);
  const TUB = 64, RAD = 8;
  const tubeGeo = new THREE.TubeGeometry(curve, TUB, 0.016, RAD, false);
  const arrowMat = phys({ color: 0x1d1a16, roughness: 0.35, clearcoat: 0.6 });
  const tube = new THREE.Mesh(tubeGeo, arrowMat);
  chart.add(tube);
  const head = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.12, 20), arrowMat);
  const tip = curve.getPointAt(1), dir = curve.getTangentAt(1);
  head.position.copy(tip); head.quaternion.setFromUnitVectors(THREE.Object3D.DEFAULT_UP, dir);
  chart.add(head);

  // ---------- animation ----------
  const START = 0.78, END = 0.95;
  const CYCLE = 5.6;
  let landT = -1, stamps = 0, lastCycle = -1;

  function placeStamp(pos, tiltX = 0, tiltZ = 0, squash = 1) {
    stamp.position.copy(pos);
    stamp.rotation.set(tiltX, PAPER_RY + MARK_RZ, tiltZ);
    body.scale.set(1 + (1 - squash) * 0.5, squash, 1 + (1 - squash) * 0.5);
  }

  const vA = new THREE.Vector3(), vB = new THREE.Vector3();
  // a: laptop assembly (props come in over START → END); t: seconds (0 = a static call for layout fitting)
  function update(a, t) {
    const pIn = seg(a, START, END);
    group.visible = pIn > 0;

    // invoice floats down, swaying like a dropped sheet
    const pp = seg(pIn, 0, 0.4);
    paper.position.set(PAPER.x + Math.sin(pp * Math.PI * 2) * 0.18 * (1 - pp), PAPER.y + 1.3 * (1 - easeOut(pp)), PAPER.z);
    paper.rotation.set(Math.sin(pp * Math.PI * 3) * 0.25 * (1 - pp), PAPER_RY + (1 - pp) * 0.6, Math.cos(pp * Math.PI * 2.5) * 0.2 * (1 - pp));
    paper.visible = pp > 0;

    // bars rise one after another, overshooting a little
    bars.forEach((b, i) => {
      const g = seg(pIn, 0.25 + i * 0.12, 0.55 + i * 0.12);
      b.userData.grow = g;
      b.visible = g > 0;
      b.scale.set(1, Math.max(0.001, b.userData.h * easeBack(g)), 1);
    });
    plate.visible = pIn > 0;
    const draw = seg(pIn, 0.78, 1);
    tubeGeo.setDrawRange(0, Math.floor(draw * TUB) * RAD * 6);
    head.visible = draw >= 1;

    // stamp drops in to its spot behind the invoice
    const ps = seg(pIn, 0.3, 0.75);
    stamp.visible = ps > 0;

    if (t === 0 || pIn < 1) {
      if (t !== 0) { landT = -1; stamps = 0; lastCycle = -1; markMat.opacity = 0; }
      vA.copy(REST); vA.y += 1.2 * (1 - ps * ps);
      const land = seg(ps, 0.85, 1);
      placeStamp(vA, (1 - ps) * 0.5, 0, 1 - Math.sin(land * Math.PI) * 0.12);
      ringMat.opacity = 0;
      return;
    }

    if (landT < 0) landT = t;
    const ct = t - landT - 0.6; // a short pause before the first stamp
    if (ct < 0) { placeStamp(REST); idleBars(t); return; }
    const k = Math.floor(ct / CYCLE), c = ct % CYCLE;
    if (k !== lastCycle) { lastCycle = k; }
    const hit = markWorld();
    const UP = 0.75;
    let hitFx = 0;

    if (c < 0.9) { // lift off and swing over the invoice
      const f = easeIO(c / 0.9);
      vA.lerpVectors(REST, hit, f); vA.y = Math.sin(f * Math.PI * 0.5) * UP;
      placeStamp(vA, Math.sin(f * Math.PI) * -0.35, Math.sin(f * Math.PI) * 0.15);
    } else if (c < 1.35) { // hover, aim, wind up a little higher
      const f = (c - 0.9) / 0.45;
      vA.copy(hit); vA.y = UP + easeIO(f) * 0.12;
      vA.x += Math.sin(f * Math.PI * 3) * 0.025 * (1 - f);
      placeStamp(vA, 0, Math.sin(f * Math.PI * 4) * 0.05 * (1 - f));
    } else if (c < 1.47) { // slam
      const f = (c - 1.35) / 0.12;
      vA.copy(hit); vA.y = (UP + 0.12) * (1 - f * f);
      placeStamp(vA, 0, 0, 1 + f * 0.08);
    } else if (c < 2.1) { // squash on impact, press, then rock to make sure
      const f = (c - 1.47) / 0.63;
      if (stamps <= k) stamps = k + 1;
      hitFx = 1 - f;
      const sq = 1 - Math.sin(Math.min(1, f * 3) * Math.PI) * 0.16;
      placeStamp(hit, Math.sin(f * Math.PI * 2) * 0.03 * (f > 0.35 ? 1 : 0), 0, sq);
    } else if (c < 2.7) { // lift off the paper
      const f = easeOut((c - 2.1) / 0.6);
      vA.copy(hit); vA.y = f * 0.55;
      placeStamp(vA, -f * 0.12, 0);
    } else if (c < 3.6) { // back to its spot, with a little hop on landing
      const f = easeIO((c - 2.7) / 0.9);
      vA.lerpVectors(hit, REST, f); vA.y = 0.55 * (1 - f) + Math.sin(f * Math.PI) * 0.2;
      placeStamp(vA, -0.12 * (1 - f), 0, 1);
    } else {
      const f = seg(c, 3.6, 3.85);
      placeStamp(REST, 0, 0, 1 - Math.sin(f * Math.PI) * 0.1);
    }

    // the ink: appears on the first hit, comes back darker on every new one, then dries a shade lighter
    if (stamps > 0) {
      const since = c >= 1.47 ? c - 1.47 : c + CYCLE - 1.47;
      markMat.opacity = 0.82 + 0.18 * Math.exp(-since * 1.2);
      const pop = since < 0.25 ? 1 + 0.06 * Math.sin((since / 0.25) * Math.PI) : 1;
      mark.scale.set(pop, pop, 1);
    } else markMat.opacity = 0;

    // puff of air and a small jolt of the invoice on impact
    const rf = c >= 1.47 && c < 2.1 ? (c - 1.47) / 0.63 : 1;
    ringMat.opacity = 0.7 * (1 - rf) * (rf > 0 ? 1 : 0);
    const rs = 1 + rf * 0.9; ring.scale.set(rs, rs, 1);
    paper.position.y = PAPER.y - hitFx * hitFx * 0.006;
    paper.rotation.z = Math.sin(hitFx * Math.PI * 3) * 0.012 * hitFx;

    // the chart answers every stamp: bars jump in turn, the arrow bobs up
    bars.forEach((b, i) => {
      const d = c - 1.47 - i * 0.07;
      const j = d > 0 && d < 0.5 ? Math.sin((d / 0.5) * Math.PI) * (1 - d / 0.5) * 0.35 : 0;
      b.scale.y = b.userData.h * (1 + j + Math.sin(t * 1.6 + i) * 0.02);
    });
    const ad = c - 1.75;
    const aj = ad > 0 && ad < 0.6 ? Math.sin((ad / 0.6) * Math.PI) * 0.08 : 0;
    tube.position.y = aj; head.position.y = tip.y + aj;
  }

  function idleBars(t) {
    bars.forEach((b, i) => { b.scale.y = b.userData.h * (1 + Math.sin(t * 1.6 + i) * 0.02); });
  }

  // what the layout fit measures (the stamp at rest)
  const fitMeshes = [sheet, plate, ...bars, pad, blk, knob];
  return { group, update, fitMeshes };
}
