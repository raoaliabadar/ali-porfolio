import * as THREE from 'three';
import { createScreen } from './textures.js';
import { aoBlob, makeCoin } from './objects.js';
import { partGeometry, islands } from './model.js';

// ================= Laptop =================
// A real MacBook Pro model (pmndrs/examples "floating-laptop", MIT), split into its parts.
// Its keyboard is cut into single keys, so assemble(a) can place every part between a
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

// model space → laptop space: 3.4 units wide, base on y = 0, centred on x / z
const MODEL_W = 8.812, K = 3.4 / MODEL_W, BASE_Y = -0.214, BASE_Z = 3.394;
// hinge axis in model space (the lid is modelled open at 90°)
const HINGE_Y = 0.027, HINGE_Z = 0.55;
const toBase = (g) => g.translate(0, -BASE_Y, -BASE_Z).scale(K, K, K);
// lid parts are turned back to closed, around the hinge: lidPivot.rotation.x = -π/2 opens them to how they were modelled
function toLid(g) {
  const p = g.attributes.position, n = g.attributes.normal;
  for (let i = 0; i < p.count; i++) {
    const dy = p.getY(i) - HINGE_Y, dz = p.getZ(i) - HINGE_Z;
    p.setXYZ(i, p.getX(i) * K, -dz * K, dy * K);
    n.setXYZ(i, n.getX(i), -n.getZ(i), n.getY(i));
  }
  g.computeBoundingBox(); g.computeBoundingSphere();
  return g;
}

export function buildLaptop() {
  const W = 3.4;
  const group = new THREE.Group();
  const alu = new THREE.MeshPhysicalMaterial({ color: 0xd6d8dc, metalness: 1, roughness: 0.32, clearcoat: 0.15, clearcoatRoughness: 0.4 });
  const aluLid = alu.clone();
  const keyMat = new THREE.MeshPhysicalMaterial({ color: 0x111214, roughness: 0.5, metalness: 0.1, clearcoat: 0.3, clearcoatRoughness: 0.55 });
  const wellMat = new THREE.MeshStandardMaterial({ color: 0x0c0c0e, roughness: 0.8 });

  const base = new THREE.Mesh(toBase(partGeometry('macbook', 'Cube002')), alu);
  base.geometry.computeBoundingBox();
  const D = base.geometry.boundingBox.max.z - base.geometry.boundingBox.min.z;

  // soft contact shadow under the finished laptop
  const shadow = aoBlob(W * 1.35, D * 1.45, 0.42);
  shadow.position.y = -0.01;
  group.add(shadow);

  // deck: the aluminium base, plus a dark well that fills the keyboard cut-out
  const deck = new THREE.Group();
  group.add(deck);
  deck.add(base);
  const kbGeo = partGeometry('macbook', 'keyboard');
  const kbParts = islands(kbGeo);
  toBase(kbGeo); kbGeo.computeBoundingBox();
  const kb = kbGeo.boundingBox;
  const well = new THREE.Mesh(new THREE.BoxGeometry(kb.max.x - kb.min.x + 0.02, 0.01, kb.max.z - kb.min.z + 0.02), wellMat);
  well.position.set((kb.min.x + kb.max.x) / 2, kb.min.y + 0.002, (kb.min.z + kb.max.z) / 2);
  deck.add(well);
  const kbCz = (kb.min.z + kb.max.z) / 2;

  // ---------- keys: one mesh per key of the model's keyboard ----------
  const keysGroup = new THREE.Group();
  group.add(keysGroup);
  const keys = kbParts.map((p) => {
    p.geo.scale(K, K, K);
    const m = new THREE.Mesh(p.geo, keyMat);
    keysGroup.add(m);
    return { m, x: p.centre.x * K, y: (p.centre.y - BASE_Y) * K, z: (p.centre.z - BASE_Z) * K };
  });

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

  // trackpad and touch bar
  const padMat = new THREE.MeshPhysicalMaterial({ color: 0xc9ccd1, metalness: 0.75, roughness: 0.2, clearcoat: 0.6 });
  const touchMat = new THREE.MeshPhysicalMaterial({ color: 0x0b0b0d, roughness: 0.15, clearcoat: 1 });
  const pad = new THREE.Group();
  pad.add(new THREE.Mesh(toBase(partGeometry('macbook', 'Cube002_1')), padMat));
  pad.add(new THREE.Mesh(toBase(partGeometry('macbook', 'touchbar')), touchMat));
  group.add(pad);

  // lid: lidMount flies the lid in during assembly, lidPivot opens it
  const lidMount = new THREE.Group();
  const lidHome = new THREE.Vector3(0, (HINGE_Y - BASE_Y) * K, (HINGE_Z - BASE_Z) * K);
  group.add(lidMount);
  const lidPivot = new THREE.Group();
  lidMount.add(lidPivot);
  const lid = new THREE.Mesh(toLid(partGeometry('macbook', 'Cube008')), aluLid);
  lidPivot.add(lid);
  const bezelMat = new THREE.MeshPhysicalMaterial({ color: 0x050506, roughness: 0.12, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.05 });
  const bezel = new THREE.Mesh(toLid(partGeometry('macbook', 'Cube008_1')), bezelMat);
  lidPivot.add(bezel);
  // the display: the model's own screen quad, mapped with the live dashboard texture
  const screen = createScreen();
  const scrGeo = toLid(partGeometry('macbook', 'Cube008_2'));
  const sb = scrGeo.boundingBox;
  const sw = sb.max.x - sb.min.x, shh = sb.max.z - sb.min.z;
  const sp = scrGeo.attributes.position, uvs = [];
  for (let i = 0; i < sp.count; i++) uvs.push((sp.getX(i) - sb.min.x) / sw, (sp.getZ(i) - sb.min.z) / shh);
  scrGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  const scrMat = new THREE.MeshBasicMaterial({ map: screen.tex, toneMapped: false });
  const scr = new THREE.Mesh(scrGeo, scrMat);
  lidPivot.add(scr);
  const scrCentre = new THREE.Vector3(0, sb.min.y, (sb.min.z + sb.max.z) / 2);
  // glossy reflection layer on the glass
  const glossMat = new THREE.MeshPhysicalMaterial({ transparent: true, opacity: 0.1, roughness: 0.05, metalness: 0, clearcoat: 1, color: 0xffffff });
  const gloss = new THREE.Mesh(scrGeo, glossMat);
  gloss.position.y = -0.001;
  lidPivot.add(gloss);

  // ---------- coin stacks on the desk beside the laptop (real-world size: ~2.5 cm coins) ----------
  const coinScale = 0.85, coinH = 0.05 * coinScale * 0.96;
  const stacks = [[2.2, 0.55, 7], [2.62, 0.02, 4], [2.24, -0.42, 2], [-2.22, 0.6, 5], [-2.58, 0.12, 2]];
  const coinRnd = seeded(77);
  const coins = [];
  stacks.forEach(([sx, sz, n]) => {
    for (let i = 0; i < n; i++) {
      const c = makeCoin();
      c.scale.setScalar(coinScale);
      c.userData.home = new THREE.Vector3(sx + (coinRnd() - 0.5) * 0.03, i * coinH, sz + (coinRnd() - 0.5) * 0.03);
      c.userData.ry = coinRnd() * 6.283;
      c.userData.level = i;
      group.add(c); coins.push(c);
    }
  });
  // drop order: bottom layer of every stack first, then the next layer up
  [...coins].sort((p, q) => p.userData.level - q.userData.level || p.userData.home.x - q.userData.home.x)
    .forEach((c, i, arr) => { c.userData.delay = ASM.coins[0] + (i / (arr.length - 1)) * (ASM.coins[1] - ASM.coins[0] - 0.05); });

  // ---------- assembly ----------
  const fadeDeck = fader([alu, wellMat]);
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
    shadow.visible = deck.visible; shadow.material.opacity = 0.42 * fd;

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
      if (!c.visible) return;
      c.position.copy(u.home); c.position.y += 1.1 * (1 - p * p); // falls, speeding up
      c.rotation.set((1 - p) * 0.7, u.ry, (1 - p) * 0.4);
      c.scale.setScalar(coinScale * (0.75 + 0.25 * p));
    });

    return easeIO(seg(a, ...ASM.open));
  }

  // meshes that define the finished laptop's footprint (used to fit it on screen)
  const fitMeshes = [base, lid, ...coins];
  // ---------- screen break: crack lines on the screen, then the glass shatters towards the viewer ----------
  const shardMat = new THREE.MeshBasicMaterial({ map: screen.tex, toneMapped: false, transparent: true, side: THREE.DoubleSide });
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
  const RINGS = [0, 0.15, 0.36, 0.64, 1];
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
      m.userData = { home: m.position.clone(), dir, r: frnd(), axis: new THREE.Vector3(frnd() - 0.5, frnd() - 0.5, frnd() - 0.5).normalize(), ring: j };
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
      for (let j = 1; j < RINGS.length - 1; j++) if (c > 0.35 + j * 0.15) lines.push([...toPx(ray[j]), ...toPx(next[j])]);
    });
    return lines;
  };
  const impactPx = toPx(impact);
  // c: cracks spreading (0..1), s: shatter (0..1)
  function breakScreen(c, s) {
    screen.setCrack(c > 0 && s < 1 ? { impact: impactPx, lines: crackLines(c) } : null);
    const shattered = s > 0;
    scr.visible = !shattered; gloss.visible = !shattered;
    // the screen fills the whole window by now: once it breaks, nothing of the laptop stays behind the shards
    [deck, keysGroup, pad, lid, bezel, shadow, ...coins].forEach((o) => { if (shattered) o.visible = false; else if (o === keysGroup || o === lid || o === bezel) o.visible = true; });
    shardGroup.visible = shattered && s < 1;
    if (!shardGroup.visible) return;
    shardMat.opacity = 1 - seg(s, 0.55, 1);
    shards.forEach((m) => {
      const { home, dir, r, axis, ring } = m.userData;
      const k = seg(s, ring * 0.06, 1); // inner pieces go first
      m.position.set(home.x + dir.x * k * k * (0.6 + r), home.y + dir.y * k * k * (0.6 + r) - k * k * 1.4, k * (1.2 + 2.6 * r));
      m.quaternion.setFromAxisAngle(axis, k * (3 + 4 * r));
    });
  }

  return { group, lidPivot, screen, assemble, fitMeshes, breakScreen, screenMesh: scr };
}
