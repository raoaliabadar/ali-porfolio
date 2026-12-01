import * as THREE from 'three';
import DATA from './model-data.js';

// geometry for one baked part of a model in src/model-data.js
const bytes = (s) => { const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u.buffer; };
export function partGeometry(model, name) {
  const p = DATA[model][name];
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(bytes(p.pos)), 3));
  g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(bytes(p.nrm)), 3));
  g.setIndex(new THREE.BufferAttribute(p.wide ? new Uint32Array(bytes(p.idx)) : new Uint16Array(bytes(p.idx)), 1));
  return g;
}

// splits a geometry into its connected pieces (vertices are welded by position first,
// because hard edges split them). Each piece comes back centred on its own middle,
// with that middle in `centre`, so it can be moved on its own (keys, key legends).
export function islands(geo) {
  const pos = geo.attributes.position, nrm = geo.attributes.normal, idx = geo.index.array;
  const n = pos.count, parent = new Int32Array(n).map((_, i) => i);
  const find = (i) => { while (parent[i] !== i) i = parent[i] = parent[parent[i]]; return i; };
  const join = (a, b) => { a = find(a); b = find(b); if (a !== b) parent[a] = b; };
  const weld = new Map();
  for (let i = 0; i < n; i++) {
    const k = `${Math.round(pos.getX(i) * 1e4)},${Math.round(pos.getY(i) * 1e4)},${Math.round(pos.getZ(i) * 1e4)}`;
    if (weld.has(k)) join(i, weld.get(k)); else weld.set(k, i);
  }
  for (let t = 0; t < idx.length; t += 3) { join(idx[t], idx[t + 1]); join(idx[t], idx[t + 2]); }
  const groups = new Map();
  for (let t = 0; t < idx.length; t += 3) {
    const r = find(idx[t]);
    if (!groups.has(r)) groups.set(r, []);
    groups.get(r).push(idx[t], idx[t + 1], idx[t + 2]);
  }
  return [...groups.values()].map((tri) => {
    const remap = new Map(), P = [], N = [], I = [];
    tri.forEach((v) => {
      if (!remap.has(v)) { remap.set(v, remap.size); P.push(pos.getX(v), pos.getY(v), pos.getZ(v)); N.push(nrm.getX(v), nrm.getY(v), nrm.getZ(v)); }
      I.push(remap.get(v));
    });
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
    g.setIndex(I);
    g.computeBoundingBox();
    const centre = g.boundingBox.getCenter(new THREE.Vector3());
    const size = g.boundingBox.getSize(new THREE.Vector3());
    g.translate(-centre.x, -centre.y, -centre.z);
    g.computeBoundingBox();
    return { geo: g, centre, size };
  });
}
