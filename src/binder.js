import * as THREE from 'three';
import data from './binder-data.js';
import { LITE } from './lite.js';
import { PH, seg, smooth } from './phases.js';

// The leather ring binder the ink turns into at the end of "What I do" ("Binder Notebook", Poly Haven, CC0).
// The model is the open binder; it is split at the spine (scripts/binder.mjs), and the cover is bent round the
// spine on the CPU, so the binder starts closed, opens like a book, and then its two halves part to the sides.

const easeIO = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const HINGE = [-0.045, -0.015]; // where the leather bends (model x)
const HX = -0.03, HY = 0.0152;  // the fold line; high enough that the closed cover clears the rings and pages
const RIGHT = data.max[0];      // the strap's end
const W_CLOSED = RIGHT - HX, W_OPEN = RIGHT - data.min[0], H = data.max[2] - data.min[2];

function decode(p) {
  const raw = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0)).buffer;
  const q = new Uint16Array(raw(p.pos)), n = new Int8Array(raw(p.nrm)), u = new Uint16Array(raw(p.uv));
  const pos = new Float32Array(q.length), nrm = new Float32Array(n.length), uv = new Float32Array(u.length);
  for (let i = 0; i < q.length; i++) {
    const c = i % 3;
    pos[i] = data.min[c] + (q[i] / 65535) * (data.max[c] - data.min[c]);
    nrm[i] = n[i] / 127;
  }
  for (let i = 0; i < u.length; i++) uv[i] = u[i] / 65535;
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(nrm, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  geo.setIndex(new THREE.BufferAttribute(new Uint16Array(raw(p.idx)), 1));
  geo.normalizeNormals();
  return geo;
}

function texture(url, srgb) {
  const t = new THREE.Texture();
  const img = new Image();
  img.onload = () => { t.image = img; t.needsUpdate = true; };
  img.src = url;
  t.flipY = false; // glTF UVs
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.anisotropy = 4;
  return t;
}

export function buildBinder() {
  const arm = texture(data.tex.arm, false);
  const mat = new THREE.MeshStandardMaterial({
    map: texture(data.tex.diff, true), normalMap: texture(data.tex.nor, false),
    aoMap: arm, roughnessMap: arm, metalnessMap: arm, metalness: 1, roughness: 1,
    envMapIntensity: 1.1, transparent: true, opacity: 0,
  });
  mat.normalScale.set(1, 1);

  const coverGeo = decode(data.cover), bodyGeo = decode(data.body);
  const rest = coverGeo.attributes.position.array.slice(), restN = coverGeo.attributes.normal.array.slice();

  // root: placed and scaled; tilt: the gentle 3D turn; each half sits in its own group so they can part
  const root = new THREE.Group(), tilt = new THREE.Group(), left = new THREE.Group(), right = new THREE.Group();
  root.add(tilt); tilt.add(left, right);
  const face = (g, geo) => {
    const m = new THREE.Mesh(geo, mat);
    m.rotation.x = Math.PI / 2; // the binder lies in the model's XZ plane; stand it up to face the camera
    m.renderOrder = 30;          // over the ink layer
    m.frustumCulled = false;
    g.add(m);
    return m;
  };
  face(left, coverGeo); face(right, bodyGeo);
  root.visible = false;

  // bend the cover round the spine: a = 0 lies flat (open), a = PI is folded shut over the pages
  let lastA = -1;
  function bend(a) {
    if (Math.abs(a - lastA) < 1e-4) return;
    lastA = a;
    const pos = coverGeo.attributes.position.array, nrm = coverGeo.attributes.normal.array;
    // folded shut, the cover is stretched to reach the far edge of the pages (it faces away then)
    const k = 1 + 0.56 * smooth(Math.min(1, Math.max(0, (a - Math.PI / 2) / (Math.PI / 2))));
    for (let i = 0; i < pos.length; i += 3) {
      let x = rest[i]; const y = rest[i + 1];
      const w = x <= HINGE[0] ? 1 : x >= HINGE[1] ? 0 : smooth((HINGE[1] - x) / (HINGE[1] - HINGE[0]));
      if (x < HINGE[0]) x = HINGE[0] - (HINGE[0] - x) * k;
      const th = -a * w, c = Math.cos(th), s = Math.sin(th);
      const dx = x - HX, dy = y - HY;
      pos[i] = HX + dx * c - dy * s;
      pos[i + 1] = HY + dx * s + dy * c;
      pos[i + 2] = rest[i + 2];
      const nx = restN[i], ny = restN[i + 1];
      nrm[i] = nx * c - ny * s; nrm[i + 1] = nx * s + ny * c;
    }
    coverGeo.attributes.position.needsUpdate = true;
    coverGeo.attributes.normal.needsUpdate = true;
  }

  const rect = { x: 0, y: 0, w: 0, h: 0 }; // the closed binder on screen (px, top-left origin)

  // p: the steps pin progress (smoothed). Returns the closed binder's screen rect for the ink to gather into.
  function update(p, t, mob, vw, vh) {
    const wpp = (2 * Math.tan((32 * Math.PI) / 360) * 10) / vh; // world units per px at z = 0 (camera FOV 32, z 10)
    const visW = vw * wpp, visH = vh * wpp;
    const s = Math.min((mob ? 0.66 : 0.36) * visW / W_CLOSED, (mob ? 0.42 : 0.56) * visH / H);
    rect.w = (W_CLOSED * s) / wpp; rect.h = (H * s) / wpp;
    rect.x = (vw - rect.w) / 2; rect.y = (vh - rect.h) / 2;

    const show = seg(p, PH.binderIn), open = easeIO(seg(p, PH.open)), apart = seg(p, PH.apart);
    root.visible = show > 0.001 && apart < 1;
    if (!root.visible) return rect;

    bend(Math.PI * (1 - open));
    // keep what is on screen centred: the closed binder, then the open one
    const cx = (HX + RIGHT) / 2 + ((data.min[0] + RIGHT) / 2 - (HX + RIGHT) / 2) * open;
    const ap = easeIO(apart);
    // phones: the open binder is wider than the closed one, so it eases down to fit the width as it opens
    const fit = mob ? 1 + (Math.min(1, (0.9 * visW) / (W_OPEN * s)) - 1) * open : 1;
    root.scale.setScalar(s * fit * (0.97 + 0.03 * show) * (1 + 0.18 * ap));
    root.position.set(0, 0, 0);
    tilt.position.set(-cx, 0, 0);
    // a slow, small turn so it reads as an object in space; it straightens as it opens
    tilt.rotation.set(-0.12 * (1 - open) + 0.06 * Math.sin(t * 0.7) * (1 - ap), 0.18 * (1 - open) + 0.05 * Math.sin(t * 0.5), 0);

    // the halves part: the cover to the left, the pages to the right, each swinging away on its outer edge
    const reach = (visW / 2) / (s * fit * (1 + 0.18 * ap)) + 0.1;
    left.position.set(-ap * reach, 0, ap * 0.05);
    right.position.set(ap * reach, 0, ap * 0.05);
    left.rotation.set(0, ap * 0.9, 0);
    right.rotation.set(0, -ap * 0.9, 0);

    // always drawn as transparent, so it sorts after the ink layer (opaque objects draw before every transparent one)
    mat.opacity = show * (1 - seg(apart, [0.55, 1]));
    mat.depthWrite = mat.opacity > 0.98;
    return rect;
  }

  return { group: root, update, rect };
}
