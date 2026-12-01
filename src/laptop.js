import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { createScreen, grilleTexture, keyboardLegendMesh, makeCanvas, canvasTex } from './textures.js';
import { aoBlob, makeCoin } from './objects.js';

// ================= Laptop =================
// Built in its final layout. assemble(a) builds it up from floating $ tiles: each glides to its
// slot and turns into a key, then deck, trackpad, hinge and lid arrive, the lid opens and coins drop beside it.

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

// assembly timeline, as fractions of a
export const ASM = {
  keys: [0, 0.56], keyDur: 0.17,
  deck: [0.38, 0.62], pad: [0.5, 0.68], hinge: [0.56, 0.7], lid: [0.6, 0.8], open: [0.8, 1], coins: [0.78, 0.98],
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

  // every key starts as a floating $ tile at its own scattered position and angle;
  // they settle centre-outwards and turn into keys just above their slots
  const rnd = seeded(20261201);
  keys.forEach((k) => {
    const ang = rnd() * Math.PI * 2, rad = 0.9 + rnd() * 1.25;
    k.s0 = new THREE.Vector3(Math.cos(ang) * rad * 1.05 - 0.15, 0.35 + rnd() * 1.2, Math.sin(ang) * rad * 0.7);
    k.q0 = new THREE.Quaternion().setFromEuler(new THREE.Euler((rnd() - 0.5) * 5.5, (rnd() - 0.5) * 5.5, (rnd() - 0.5) * 5.5));
    k.ph = rnd() * 6.283; k.sp = 0.5 + rnd() * 0.6;
    k.order = Math.hypot(k.x, (k.z - kbCz) * 1.8) + rnd() * 0.55;
    k.pos = new THREE.Vector3(); k.q = new THREE.Quaternion(); k.s = 1; k.m = 1;
  });
  const span = ASM.keys[1] - ASM.keys[0] - ASM.keyDur;
  [...keys].sort((p, q) => p.order - q.order).forEach((k, i, arr) => { k.delay = ASM.keys[0] + (i / (arr.length - 1)) * span; });

  // $ tiles: one rounded tile + a $ on both faces per key, coloured from the site palette
  const [dc, dg] = makeCanvas(128, 128);
  dg.clearRect(0, 0, 128, 128); dg.fillStyle = '#ffffff';
  dg.font = '800 96px Inter, "Helvetica Neue", Arial, sans-serif'; dg.textAlign = 'center'; dg.textBaseline = 'middle';
  dg.fillText('$', 64, 70);
  const TOK = 0.24, TOKH = 0.07;
  const tileMat = new THREE.MeshPhysicalMaterial({ roughness: 0.5, clearcoat: 0.25, clearcoatRoughness: 0.35, envMapIntensity: 0.35 });
  const tokens = new THREE.InstancedMesh(new RoundedBoxGeometry(TOK, TOKH, TOK, 3, 0.035), tileMat, keys.length);
  const faceTop = new THREE.PlaneGeometry(TOK * 0.78, TOK * 0.78).rotateX(-Math.PI / 2).translate(0, TOKH / 2 + 0.002, 0);
  const faceBot = new THREE.PlaneGeometry(TOK * 0.78, TOK * 0.78).rotateX(Math.PI / 2).translate(0, -TOKH / 2 - 0.002, 0);
  const glyphs = new THREE.InstancedMesh(mergeGeometries([faceTop, faceBot]),
    new THREE.MeshBasicMaterial({ map: canvasTex(dc), transparent: true, toneMapped: false }), keys.length);
  const palette = [0x1f5c45, 0xe4572e, 0xb8862a, 0x3f6fd8].map((c) => new THREE.Color(c));
  keys.forEach((k, i) => tokens.setColorAt(i, palette[i % palette.length]));
  [tokens, glyphs].forEach((m) => { m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.frustumCulled = false; group.add(m); });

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

  const pS = new THREE.Vector3(), pH = new THREE.Vector3(), pT = new THREE.Vector3(), qIdle = new THREE.Quaternion(), eIdle = new THREE.Euler();
  function placeKeys(a, t, spread) {
    keys.forEach((k, i) => {
      const p = seg(a, k.delay, k.delay + ASM.keyDur);
      pT.set(k.x, KEY_Y, k.z);
      k.s = 1 + 0.3 * (1 - easeOut(p));
      if (p >= 1) { k.pos.copy(pT); k.q.identity(); }
      else {
        // drifting and slowly tumbling while scattered
        pS.copy(k.s0).multiplyScalar(spread);
        pS.x += Math.sin(t * k.sp + k.ph) * 0.08;
        pS.y += Math.cos(t * k.sp * 0.8 + k.ph) * 0.1;
        pS.z += kbCz + Math.sin(t * k.sp * 0.6 + k.ph * 2) * 0.06;
        qIdle.setFromEuler(eIdle.set(t * 0.22 * k.sp, t * 0.17 * k.sp, 0)).premultiply(k.q0);
        pH.copy(pT); pH.y += 0.34; // glide to just above its slot ...
        if (p < 0.8) {
          const f = easeIO(p / 0.8);
          k.pos.lerpVectors(pS, pH, f);
          k.pos.y += Math.sin(f * Math.PI) * 0.28; // arc in, not a straight line
          k.q.slerpQuaternions(qIdle, qI, easeOut(Math.min(1, p / 0.7)));
        } else {
          const f = (p - 0.8) / 0.2; // ... then drop into place
          k.pos.lerpVectors(pH, pT, f * f);
          k.q.identity();
        }
      }
      k.m = easeOut(seg(p, 0.68, 0.9)); // 0 = $ tile, 1 = key
      const ts = Math.max(1e-4, k.s * 1.15 * (1 - k.m));
      m4.compose(k.pos, k.q, sc.set(ts, ts, ts));
      tokens.setMatrixAt(i, m4); glyphs.setMatrixAt(i, m4);
      const ks = Math.max(1e-4, k.s * k.m);
      m4.compose(k.pos, k.q, sc.set(k.w * ks, ks, k.d * ks));
      inst.setMatrixAt(i, m4);
    });
    tokens.instanceMatrix.needsUpdate = true; glyphs.instanceMatrix.needsUpdate = true;
    inst.instanceMatrix.needsUpdate = true;
    quads.forEach((qd) => {
      const k = keys[qd.ki];
      qd.off.forEach((o, j) => {
        v.copy(o).multiplyScalar(k.s * k.m).applyQuaternion(k.q).add(k.pos);
        legendPos.setXYZ(qd.b + j, v.x, v.y, v.z);
      });
    });
    legendPos.needsUpdate = true;
  }

  // a: 0 (floating $ tiles) → 1 (finished). spread shrinks the cloud on phones.
  // Returns how far the lid is open (0..1).
  function assemble(a, t = 0, spread = 1) {
    const done = a >= ASM.keys[1];
    if (!(done && keysSettled)) placeKeys(a, t, spread);
    tokens.visible = glyphs.visible = !done;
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

  return { group, lidPivot, screen, assemble, fitMeshes, breakScreen, screenMesh: scr };
}
