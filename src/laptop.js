import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { createScreen, grilleTexture, keyboardLegendMesh } from './textures.js';
import { aoBlob, makeCoin } from './objects.js';

// ================= Laptop =================
// Built in its final layout. assemble(a) then builds it up: keys seat one by one,
// then deck, trackpad, hinge and lid arrive, the lid opens and coins drop beside it.

const clamp01 = (v) => Math.min(1, Math.max(0, v));
const seg = (a, s, e) => clamp01((a - s) / (e - s));
const easeIO = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const easeOut = (t) => 1 - Math.pow(1 - t, 3);
const sh = (m) => { m.castShadow = true; m.receiveShadow = true; return m; };

// seeded random, so the scattered layout is identical on every load
const seeded = (seed) => () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

// hero icon i (4 × 3 grid) flies onto the keyboard over this part of a
export const iconFly = (i) => [0.03 + i * 0.022, 0.03 + i * 0.022 + 0.16];

// assembly timeline, as fractions of a
export const ASM = {
  keys: [0.2, 0.55], keyDur: 0.08,
  deck: [0.46, 0.66], pad: [0.55, 0.7], hinge: [0.6, 0.72], lid: [0.64, 0.82], open: [0.82, 1], coins: [0.8, 0.98],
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

const ROWS = [
  { h: 0.55, keys: [['esc', 1.5], ...Array.from({ length: 12 }, (_, i) => ['F' + (i + 1), 1]), ['', 1]] },
  { h: 1, keys: [['`', 1], ...'1234567890-='.split('').map((k) => [k, 1]), ['delete', 1.5]] },
  { h: 1, keys: [['tab', 1.5], ...'QWERTYUIOP[]\\'.split('').map((k) => [k, 1])] },
  { h: 1, keys: [['caps', 1.8], ...'ASDFGHJKL;\''.split('').map((k) => [k, 1]), ['return', 1.7]] },
  { h: 1, keys: [['shift', 2.3], ...'ZXCVBNM,./'.split('').map((k) => [k, 1]), ['shift', 2.2]] },
  { h: 1, keys: [['fn', 1], ['ctrl', 1], ['opt', 1], ['cmd', 1.25], ['', 5], ['cmd', 1.25], ['opt', 1], ['◀', 1], ['▲▼', 1], ['▶', 1]] },
];

export function buildLaptop() {
  const W = 3.4, D = 2.36, BH = 0.1, LT = 0.05;
  const group = new THREE.Group();
  const alu = new THREE.MeshPhysicalMaterial({ color: 0xd3d5d9, metalness: 1, roughness: 0.34, clearcoat: 0.15, clearcoatRoughness: 0.4 });
  const aluLid = alu.clone();
  const keyMat = new THREE.MeshPhysicalMaterial({ color: 0x141416, roughness: 0.55, metalness: 0.1, clearcoat: 0.25, clearcoatRoughness: 0.6 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x1b1c1f, roughness: 0.7 });

  // soft contact shadow under the finished laptop
  const shadow = aoBlob(W * 1.35, D * 1.45, 0.42);
  shadow.position.y = -0.01;
  group.add(shadow);

  // deck: base slab + keyboard well + speaker grilles
  const deck = new THREE.Group();
  group.add(deck);
  const base = sh(new THREE.Mesh(new RoundedBoxGeometry(W, BH, D, 6, 0.045), alu));
  base.position.y = BH / 2;
  deck.add(base);

  const kbW = 3.02, kbD = 1.16, kz0 = -0.95; // kz0 = back edge of the keyboard
  const kbCz = kz0 + kbD / 2;
  const wellMat = new THREE.MeshStandardMaterial({ color: 0x8e9196, metalness: 0.9, roughness: 0.5 });
  const well = new THREE.Mesh(new RoundedBoxGeometry(kbW + 0.06, 0.004, kbD + 0.06, 2, 0.002), wellMat);
  well.position.set(0, BH + 0.001, kbCz);
  deck.add(well);

  const grilleMat = new THREE.MeshBasicMaterial({ map: grilleTexture(), transparent: true, depthWrite: false });
  [-1, 1].forEach((s) => {
    const p = new THREE.Mesh(new THREE.PlaneGeometry(0.12, kbD), grilleMat);
    p.rotation.x = -Math.PI / 2; p.position.set(s * (kbW / 2 + 0.11), BH + 0.001, kbCz);
    deck.add(p);
  });

  // ---------- keys ----------
  const u = kbW / 14.5, gap = 0.024, rowPitch = 0.2;
  const keys = [];
  let z = kz0;
  ROWS.forEach((r) => {
    const rd = r.h * rowPitch;
    let x = -kbW / 2;
    r.keys.forEach(([label, wu]) => {
      const w = wu * u;
      keys.push({ label, x: x + w / 2, z: z + rd / 2, w: w - gap, d: rd - gap });
      x += w;
    });
    z += rd;
  });
  const KEY_Y = BH + 0.016;

  // 12 keyboard spots, one per hero icon (same 4 × 3 layout). Each key appears soon after the
  // icon nearest to it lands, rippling outwards from there.
  const spots = [];
  for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) spots.push(new THREE.Vector3((c - 1.5) * 0.75, KEY_Y, kbCz + (r - 1) * 0.38));
  const rnd = seeded(20261201);
  let keysEnd = 0;
  keys.forEach((k) => {
    let best = 0, bd = 1e9;
    spots.forEach((sp, j) => { const d = Math.hypot(k.x - sp.x, k.z - sp.z); if (d < bd) { bd = d; best = j; } });
    k.delay = iconFly(best)[1] - 0.03 + bd * 0.1 + rnd() * 0.01;
    keysEnd = Math.max(keysEnd, k.delay + ASM.keyDur);
    k.pos = new THREE.Vector3(); k.q = new THREE.Quaternion(); k.s = 1;
  });
  ASM.keys[1] = keysEnd;

  const inst = new THREE.InstancedMesh(new RoundedBoxGeometry(1, 0.03, 1, 2, 0.08), keyMat, keys.length);
  inst.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  inst.frustumCulled = false; // instances move outside their original bounds
  group.add(inst);
  const legends = keyboardLegendMesh(keys, BH + 0.0325, KEY_Y);
  legends.frustumCulled = false;
  group.add(legends);
  const legendPos = legends.geometry.attributes.position;
  legendPos.setUsage(THREE.DynamicDrawUsage);
  const quads = legends.geometry.userData.quads;

  // trackpad (glass-like aluminium)
  const padMat = new THREE.MeshPhysicalMaterial({ color: 0xcdd0d4, metalness: 0.8, roughness: 0.18, clearcoat: 0.6 });
  const pad = new THREE.Mesh(new RoundedBoxGeometry(1.45, 0.004, 0.84, 2, 0.002), padMat);
  group.add(pad);

  // hinge
  const hinge = sh(new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, W * 0.78, 24), darkMat));
  hinge.rotation.z = Math.PI / 2; hinge.position.set(0, BH, -D / 2 + 0.01);
  group.add(hinge);

  // lid: lidMount flies the lid in during assembly, lidPivot opens it
  const lidMount = new THREE.Group();
  const lidHome = new THREE.Vector3(0, BH + 0.005, -D / 2 + 0.01);
  group.add(lidMount);
  const lidPivot = new THREE.Group();
  lidMount.add(lidPivot);
  const lid = sh(new THREE.Mesh(new RoundedBoxGeometry(W, LT, D, 6, 0.024), aluLid));
  lid.position.set(0, LT / 2, D / 2);
  lidPivot.add(lid);
  // black glass bezel
  const bezelMat = new THREE.MeshPhysicalMaterial({ color: 0x050506, roughness: 0.08, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.05 });
  const bezel = new THREE.Mesh(new THREE.PlaneGeometry(W - 0.05, D - 0.05), bezelMat);
  bezel.rotation.x = Math.PI / 2; bezel.position.set(0, -0.0015, D / 2);
  lidPivot.add(bezel);
  const screen = createScreen();
  const sw = W - 0.22, shh = sw * (832 / 1280);
  const scrMat = new THREE.MeshBasicMaterial({ map: screen.tex, toneMapped: false });
  const scr = new THREE.Mesh(new THREE.PlaneGeometry(sw, shh), scrMat);
  scr.rotation.x = Math.PI / 2; scr.position.set(0, -0.003, D / 2 + 0.04);
  lidPivot.add(scr);
  // glossy reflection layer on screen
  const glossMat = new THREE.MeshPhysicalMaterial({ transparent: true, opacity: 0.12, roughness: 0.05, metalness: 0, clearcoat: 1, color: 0xffffff });
  const gloss = new THREE.Mesh(new THREE.PlaneGeometry(sw, shh), glossMat);
  gloss.rotation.x = Math.PI / 2; gloss.position.set(0, -0.0035, D / 2 + 0.04);
  lidPivot.add(gloss);
  // camera dot
  const camMat = new THREE.MeshBasicMaterial({ color: 0x1c2a33 });
  const cam = new THREE.Mesh(new THREE.CircleGeometry(0.018, 16), camMat);
  cam.rotation.x = Math.PI / 2; cam.position.set(0, -0.003, D - 0.06);
  lidPivot.add(cam);
  // subtle debossed monogram on lid back
  const monoMat = new THREE.MeshPhysicalMaterial({ color: 0xeceef0, metalness: 1, roughness: 0.08 });
  const mono = new THREE.Mesh(new THREE.RingGeometry(0.14, 0.17, 64), monoMat);
  mono.rotation.x = -Math.PI / 2; mono.position.set(0, LT + 0.001, D / 2);
  lidPivot.add(mono);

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
  const fadeDeck = fader([alu, wellMat, grilleMat]);
  const fadePad = fader([padMat]);
  const fadeHinge = fader([darkMat]);
  const fadeLid = fader([aluLid, bezelMat, scrMat, glossMat, camMat, monoMat]);
  const m4 = new THREE.Matrix4(), qI = new THREE.Quaternion(), sc = new THREE.Vector3(), v = new THREE.Vector3();
  let keysSettled = false;

  // each key drops straight down into its own slot (no sideways travel), like a key being seated
  function placeKeys(a) {
    keys.forEach((k, i) => {
      const p = seg(a, k.delay, k.delay + ASM.keyDur);
      k.s = p <= 0 ? 0.0001 : 0.55 + 0.45 * easeOut(p);
      k.pos.set(k.x, KEY_Y + 0.32 * (1 - p) * (1 - p), k.z);
      m4.compose(k.pos, qI, sc.set(k.w * k.s, k.s, k.d * k.s));
      inst.setMatrixAt(i, m4);
    });
    inst.instanceMatrix.needsUpdate = true;
    quads.forEach((qd) => {
      const k = keys[qd.ki];
      qd.off.forEach((o, j) => {
        v.copy(o).multiplyScalar(k.s).add(k.pos);
        legendPos.setXYZ(qd.b + j, v.x, v.y, v.z);
      });
    });
    legendPos.needsUpdate = true;
  }

  // a: 0 (nothing built) → 1 (finished).
  // Returns how far the lid is open (0..1).
  function assemble(a) {
    const done = a >= ASM.keys[1];
    if (!(done && keysSettled)) placeKeys(a);
    keysSettled = done;

    const fd = easeOut(seg(a, ...ASM.deck));
    deck.position.y = -0.9 * (1 - fd);
    deck.rotation.x = 0.12 * (1 - fd);
    deck.visible = fd > 0.002; fadeDeck(fd);
    shadow.visible = deck.visible; shadow.material.opacity = 0.42 * fd;

    const fp = easeOut(seg(a, ...ASM.pad));
    pad.position.set(0, BH + 0.0015 + 0.25 * (1 - fp), 0.62 + 1.1 * (1 - fp));
    pad.visible = fp > 0.002; fadePad(fp);

    const fh = easeOut(seg(a, ...ASM.hinge));
    hinge.position.x = -2.4 * (1 - fh);
    hinge.visible = fh > 0.002; fadeHinge(fh);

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
  shardGroup.rotation.x = Math.PI / 2; shardGroup.position.set(0, -0.0045, scr.position.z);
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

  // world position + orientation of keyboard spot i (tile lying flat on the keys); returns key size in world units
  const qFlat = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -Math.PI / 2), wq = new THREE.Quaternion(), ws = new THREE.Vector3();
  function spotWorld(i, pos, quat) {
    group.updateMatrixWorld(true);
    pos.copy(spots[i]); group.localToWorld(pos);
    group.matrixWorld.decompose(v, wq, ws);
    quat.copy(wq).multiply(qFlat);
    return 0.2 * ws.x;
  }

  return { group, lidPivot, screen, assemble, fitMeshes, spotWorld, breakScreen, screenMesh: scr };
}
