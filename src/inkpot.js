import * as THREE from 'three';
import { makeCanvas, canvasTex, rr } from './textures.js';
import { LITE } from './lite.js';
import { PH } from './phases.js';

// A round glass ink pot of wine-red ink, standing beside the "What I do" list. At the end of the pin
// its cap pops off, it tips over onto its side (away from the text) and the ink runs out of its mouth, a little
// with each step and then all of it (ink.js takes it from there; timings in phases.js).

const clamp01 = (v) => Math.min(1, Math.max(0, v));
const seg = (a, s, e) => clamp01((a - s) / (e - s));
const easeIO = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const easeOut = (t) => 1 - Math.pow(1 - t, 3);
const easeIn = (t) => t * t * t;

// local units: the pot stands on y = 0; radius 0.55, glass up to the lip at 1.2
const R = 0.55, NECK = 0.21, LIP_Y = 1.2, INK_TOP = 0.78;
const mat = (p) => new (LITE ? THREE.MeshStandardMaterial : THREE.MeshPhysicalMaterial)(LITE ? Object.fromEntries(Object.entries(p).filter(([k]) => !/clearcoat|sheen|ior|specular/.test(k))) : p);

function potProfile(inset = 0) {
  const p = [[0, inset ? 0.09 : 0], [R - 0.06 - inset, inset ? 0.09 : 0], [R - inset, 0.06 + inset * 0.5], [R - inset, 0.74]];
  // shoulder: a quarter curve in to the neck
  for (let i = 1; i <= 12; i++) {
    const a = (i / 12) * Math.PI / 2;
    p.push([NECK - inset + (R - NECK) * Math.cos(a), 0.74 + 0.28 * Math.sin(a)]);
  }
  p.push([NECK - inset, LIP_Y - 0.06], [NECK + 0.03 - inset, LIP_Y - 0.03], [NECK + 0.03 - inset, LIP_Y]);
  if (!inset) p.push([NECK - 0.03, LIP_Y], [NECK - 0.03, 0.98]); // the inside of the mouth
  return p.map(([x, y]) => new THREE.Vector2(Math.max(0, x), y));
}

function drawLabel(g, w, h) {
  g.fillStyle = '#f4ecdc'; g.fillRect(0, 0, w, h);
  g.strokeStyle = '#8a6a3d'; g.lineWidth = 4; g.strokeRect(14, 14, w - 28, h - 28);
  g.lineWidth = 1.5; g.strokeRect(24, 24, w - 48, h - 48);
  g.fillStyle = '#5a0c1e'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.font = '700 92px "Inter Tight", Inter, Arial, sans-serif';
  g.fillText('INK', w / 2, h / 2 - 14);
  g.fillStyle = '#1d1a16'; g.font = '600 26px Inter, Arial, sans-serif';
  g.fillText('WINE RED', w / 2, h / 2 + 54);
  g.fillStyle = '#8a6a3d'; rr(g, w / 2 - 40, h / 2 + 22, 80, 4, 2); g.fill();
}

export function buildInkPot() {
  const root = new THREE.Group();   // placed in the scene
  const tip = new THREE.Group();    // hinge at the pot's bottom-right edge: rotating it tips the pot over
  const pot = new THREE.Group();
  tip.position.x = R; pot.position.x = -R;
  root.add(tip); tip.add(pot);

  // glass shell (back faces first, then front, so the ink reads through both)
  const glassGeo = new THREE.LatheGeometry(potProfile(), LITE ? 48 : 80);
  const glass = (side, opacity) => mat({ color: 0xffffff, roughness: 0.03, metalness: 0, transparent: true, opacity, side, depthWrite: false, envMapIntensity: 2.4, clearcoat: 1, clearcoatRoughness: 0.03 });
  const back = new THREE.Mesh(glassGeo, glass(THREE.BackSide, 0.12));
  const front = new THREE.Mesh(glassGeo, glass(THREE.FrontSide, 0.09));
  back.renderOrder = 2; front.renderOrder = 5;
  // thick glass base, clear and bright
  const baseMat = mat({ color: 0xf2f4f3, roughness: 0.08, transparent: true, opacity: 0.55, envMapIntensity: 2, clearcoat: 1 });
  const base = new THREE.Mesh(new THREE.CylinderGeometry(R - 0.02, R - 0.04, 0.09, LITE ? 48 : 80), baseMat);
  base.position.y = 0.045; base.renderOrder = 3;

  // the ink: its surface stays level however the pot lies (a world-space clipping plane)
  const level = new THREE.Plane(new THREE.Vector3(0, -1, 0), 0);
  const inkMat = mat({ color: 0x3d0612, roughness: 0.16, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.08, side: THREE.DoubleSide, clippingPlanes: [level], sheen: 0.2, sheenColor: new THREE.Color(0xb23048) });
  const ink = new THREE.Mesh(new THREE.LatheGeometry(potProfile(0.035).filter((v) => v.y <= 1.1), LITE ? 40 : 64), inkMat);
  ink.renderOrder = 4;

  // paper label wrapped round the front
  const [lc, lg] = makeCanvas(512, 300);
  drawLabel(lg, 512, 300);
  const labelTex = canvasTex(lc);
  document.fonts?.ready.then(() => { drawLabel(lg, 512, 300); labelTex.needsUpdate = true; });
  const label = new THREE.Mesh(new THREE.CylinderGeometry(R + 0.004, R + 0.004, 0.44, 48, 1, true, -1.05, 2.1),
    new THREE.MeshStandardMaterial({ map: labelTex, roughness: 0.85, side: THREE.FrontSide }));
  label.position.y = 0.4; label.renderOrder = 6;

  // screw cap, black and ridged
  const capGeo = new THREE.CylinderGeometry(NECK + 0.07, NECK + 0.07, 0.26, 96, 1);
  const pos = capGeo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i), a = Math.atan2(z, x), r = Math.hypot(x, z);
    if (r > NECK) { const k = 1 + 0.025 * Math.max(0, Math.cos(a * 48)); pos.setX(i, x * k); pos.setZ(i, z * k); }
  }
  capGeo.computeVertexNormals();
  const cap = new THREE.Mesh(capGeo, mat({ color: 0x15110e, roughness: 0.32, metalness: 0.1, clearcoat: 0.8, clearcoatRoughness: 0.2 }));
  const CAP_Y = LIP_Y + 0.1;
  cap.position.y = CAP_Y;
  // soft contact shadow
  const [sc, sg] = makeCanvas(128, 128);
  const rg = sg.createRadialGradient(64, 64, 8, 64, 64, 64);
  rg.addColorStop(0, 'rgba(35,20,20,0.5)'); rg.addColorStop(1, 'rgba(35,20,20,0)');
  sg.fillStyle = rg; sg.fillRect(0, 0, 128, 128);
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 1.7), new THREE.MeshBasicMaterial({ map: canvasTex(sc), transparent: true, depthWrite: false }));
  shadow.rotation.x = -Math.PI / 2; shadow.position.y = 0.002; shadow.renderOrder = 1;

  pot.add(shadow, ink, back, base, label, front);
  root.add(cap); // the cap flies off on its own
  [back, front, base, ink, label, cap].forEach((m) => { m.castShadow = false; });

  // ---------- placement ----------
  // beside the list (fitted to a screen band) while the steps run; where it falls at the end
  const stand = { x: 2, y: -0.6, s: 1, mx: 0, my: -1.6, ms: 0.5 };
  function setStand(band, vw, vh, fov, mob) {
    const wpp = (2 * Math.tan((fov * Math.PI) / 360) * 10) / vh;
    const w = (band.x1 - band.x0) * wpp, h = (band.y1 - band.y0) * wpp;
    const sc2 = Math.min(h * 0.62 / 1.45, w * 0.55 / 1.1, mob ? 0.75 : 1.5);
    const cx = ((band.x0 + band.x1) / 2 - vw / 2) * wpp, cy = -((band.y0 + band.y1) / 2 - vh / 2) * wpp;
    if (mob) Object.assign(stand, { mx: cx, my: cy - 0.62 * sc2, ms: sc2 });
    else Object.assign(stand, { x: cx, y: cy - 0.62 * sc2, s: sc2 });
  }

  const wp = new THREE.Vector3(), up = new THREE.Vector3(), box = new THREE.Box3(), ndc = new THREE.Vector3();
  const mouth = { x: 0, y: 0, dx: 0, dy: 0, flow: 0 };

  // enter: 0 → 1 as the section comes up; p: the steps pin progress (smoothed)
  function update(p, enter, t, mob, camera, ptrX = 0) {
    root.visible = enter > 0.001;
    mouth.flow = 0;
    if (!root.visible) return mouth;
    const sx = mob ? stand.mx : stand.x, sy = mob ? stand.my : stand.y, s = mob ? stand.ms : stand.s;
    const e = easeOut(enter);
    const sink = easeIO(seg(p, ...PH.sink)); // swallowed by the ink once it fills the page
    root.scale.setScalar(s);
    root.position.set(
      sx + (mob ? (1 - e) * 3.5 : (1 - e) * 1.5),
      sy + (mob ? 0 : -(1 - e) * 4.5) - sink * 3.5,
      0.4);
    root.rotation.set(0.22, -0.35 + ptrX * 0.25 + (1 - e) * 0.8, 0);

    // a shiver, then over it goes to the right: speeding up like a real fall, with a bounce as it lands on its side
    const [t0, t1] = PH.tip, span = t1 - t0;
    const shiver = seg(p, t0 - span * 0.6, t0);
    const f = seg(p, t0, t1), bounce = seg(p, t1, t1 + span * 0.7);
    let ang = easeIn(f) * Math.PI / 2;
    if (f >= 1) ang = Math.PI / 2 - Math.sin(bounce * Math.PI) * 0.12 * (1 - bounce);
    ang += Math.sin(shiver * Math.PI * 6) * 0.05 * (1 - f) * (shiver > 0 && shiver < 1 ? 1 : 0);
    tip.rotation.z = -ang;
    pot.rotation.y = 0;
    // once on its side it rolls a little, the way a round pot does
    tip.position.x = R + easeOut(seg(p, t1, t1 + span * 2)) * 0.25;
    // lying down it is longer than it was tall: slide it back so it stays in its band, mouth in view
    root.position.x -= (ang / (Math.PI / 2)) * (mob ? 0.9 : 2.3) * s;
    shadow.material.opacity = 1 - f; // the contact shadow belongs to the standing pot

    // the cap: pops off just before the fall, tumbles away up and to the left, then drops out of view
    const pop = seg(p, t0 - span * 0.3, t1 + span * 2);
    cap.visible = pop < 1;
    cap.position.set(-pop * 3.2, CAP_Y + pop * 3.0 - pop * pop * 1.0, 0);
    cap.rotation.set(pop * 5, 0, pop * 7);
    if (pop <= 0) cap.position.set(0, CAP_Y, 0);
    root.updateMatrixWorld(true);

    // ink level: drains out of the mouth after the fall starts
    const drain = easeOut(seg(p, t1 - span * 0.3, PH.flood[1] - 0.02));
    box.setFromObject(ink);
    const full = box.min.y + (box.max.y - box.min.y) * (INK_TOP / 1.1) * (1 - f * 0.45);
    level.constant = full - (full - box.min.y) * drain;
    ink.visible = drain < 0.999;

    // where the mouth is on screen, which way it points, and how hard the ink is running
    wp.set(0, LIP_Y, 0); pot.localToWorld(wp);
    up.set(0, 1, 0).transformDirection(pot.matrixWorld);
    camera.updateMatrixWorld(); ndc.copy(wp).project(camera);
    mouth.x = (ndc.x + 1) / 2; mouth.y = (ndc.y + 1) / 2;
    mouth.dx = up.x; mouth.dy = up.y;
    // while the list shows: a thin trickle with a heavier pour as each step comes in; then all of it
    let rate = 1;
    if (p < PH.stepsEnd) rate = 0.3 + 0.7 * Math.max(...PH.pulses.map((c) => Math.exp(-(((p - c) / 0.022) ** 2))));
    else rate = 0.3 + 0.7 * Math.min(1, (p - PH.stepsEnd) / 0.03);
    mouth.flow = ang > 0.9 ? Math.min(1, (ang - 0.9) * 2.5) * rate * (1 - drain) ** 0.3 * (1 - sink) : 0;
    return mouth;
  }

  return { group: root, update, setStand };
}
