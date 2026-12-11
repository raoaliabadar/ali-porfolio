import * as THREE from 'three';
import { LAND_B64, LAND_COUNT } from './globe-data.js';
import { LITE } from './lite.js';

// The hero globe: a cream sphere with the land drawn in navy dots, a green marker on Pakistan, and gold
// "payment" arcs that leave Pakistan for cities round the world, each landing with a small green ping.
// Radius 1, centred on the group's origin. update() returns the arrivals of this frame (for the HTML chips).

export const HOME = { lat: 31.42, lon: 73.08 }; // Faisalabad
const CITIES = [
  { lat: 51.51, lon: -0.13 },   // London
  { lat: 40.71, lon: -74.0 },   // New York
  { lat: 25.2, lon: 55.27 },    // Dubai
  { lat: 43.65, lon: -79.38 },  // Toronto
  { lat: -33.87, lon: 151.21 }, // Sydney
  { lat: 1.35, lon: 103.82 },   // Singapore
  { lat: 52.52, lon: 13.4 },    // Berlin
  { lat: 24.71, lon: 46.68 },   // Riyadh
];
const NAVY = new THREE.Color('#0F2A44'), GOLD = new THREE.Color('#B8912F'), GREEN = new THREE.Color('#1F7A4D');

export const toVec = (lat, lon, r = 1, v = new THREE.Vector3()) => {
  const la = THREE.MathUtils.degToRad(lat), lo = THREE.MathUtils.degToRad(lon);
  return v.set(Math.cos(la) * Math.sin(lo), Math.sin(la), Math.cos(la) * Math.cos(lo)).multiplyScalar(r);
};

const SPHERE_FRAG = /* glsl */`
varying vec3 vN; varying vec3 vV;
void main(){
  float f = 1.0 - max(dot(normalize(vN), normalize(vV)), 0.0);
  vec3 base = mix(vec3(0.992, 0.980, 0.955), vec3(0.905, 0.868, 0.790), pow(f, 1.6));
  // a light from the upper left
  float l = clamp(dot(normalize(vN), normalize(vec3(-0.5, 0.6, 0.65))), 0.0, 1.0);
  base *= 0.9 + 0.12 * l;
  base = mix(base, vec3(0.72, 0.57, 0.18), pow(f, 5.0) * 0.35); // a faint gold rim
  gl_FragColor = vec4(base, 1.0);
}`;
const SPHERE_VERT = /* glsl */`
varying vec3 vN; varying vec3 vV;
void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0); vN = normalMatrix * normal; vV = -mv.xyz; gl_Position = projectionMatrix * mv; }`;

const DOT_VERT = /* glsl */`
uniform float uSize;
varying float vFace;
void main(){
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  vec3 n = normalize(normalMatrix * position);
  vFace = dot(n, normalize(-mv.xyz));
  gl_PointSize = uSize * (0.55 + 0.45 * clamp(vFace, 0.0, 1.0));
  gl_Position = projectionMatrix * mv;
}`;
const DOT_FRAG = /* glsl */`
uniform vec3 uColor;
varying float vFace;
void main(){
  vec2 c = gl_PointCoord - 0.5;
  float a = smoothstep(0.5, 0.36, length(c)) * smoothstep(0.12, 0.42, vFace);
  if (a < 0.02) discard;
  gl_FragColor = vec4(uColor, a * 0.9);
}`;

const ARC_VERT = /* glsl */`
varying float vT;
void main(){ vT = uv.x; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const ARC_FRAG = /* glsl */`
uniform float uHead, uTail;
uniform vec3 uColor;
varying float vT;
void main(){
  if (vT > uHead || vT < uTail) discard;
  float a = smoothstep(uTail, uTail + 0.12, vT) * (0.55 + 0.45 * smoothstep(uHead - 0.25, uHead, vT));
  gl_FragColor = vec4(mix(uColor, vec3(0.95, 0.83, 0.5), smoothstep(uHead - 0.08, uHead, vT)), a);
}`;

const HALO_FRAG = /* glsl */`
varying vec2 vUv;
void main(){
  float d = length(vUv - 0.5) * 2.0;
  float a = smoothstep(1.0, 0.62, d) * 0.55;
  gl_FragColor = vec4(vec3(0.89, 0.78, 0.52), a);
}`;

export function buildGlobe() {
  const group = new THREE.Group();   // placed and scaled by main.js
  const spin = new THREE.Group();    // turns the earth
  group.add(spin);

  // soft gold glow behind the globe (does not turn)
  const halo = new THREE.Mesh(new THREE.PlaneGeometry(3, 3), new THREE.ShaderMaterial({
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: HALO_FRAG, transparent: true, depthWrite: false,
  }));
  halo.position.z = -0.02; halo.renderOrder = -1;
  group.add(halo);

  const sphere = new THREE.Mesh(new THREE.SphereGeometry(1, LITE ? 48 : 72, LITE ? 32 : 48), new THREE.ShaderMaterial({ vertexShader: SPHERE_VERT, fragmentShader: SPHERE_FRAG }));
  spin.add(sphere);

  // land dots
  const raw = Uint8Array.from(atob(LAND_B64), (c) => c.charCodeAt(0));
  const ll = new Int16Array(raw.buffer);
  const pos = new Float32Array(LAND_COUNT * 3), v = new THREE.Vector3();
  for (let i = 0; i < LAND_COUNT; i++) { toVec(ll[i * 2] / 100, ll[i * 2 + 1] / 100, 1.004, v); pos.set([v.x, v.y, v.z], i * 3); }
  const dg = new THREE.BufferGeometry(); dg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const dotMat = new THREE.ShaderMaterial({ vertexShader: DOT_VERT, fragmentShader: DOT_FRAG, transparent: true, depthWrite: false, uniforms: { uSize: { value: 3 }, uColor: { value: NAVY } } });
  spin.add(new THREE.Points(dg, dotMat));

  // home marker: a green dot and a ring that keeps pulsing out
  const home = toVec(HOME.lat, HOME.lon, 1.006);
  const tangent = (obj, p) => { obj.position.copy(p); obj.lookAt(p.clone().multiplyScalar(2)); };
  const dot = new THREE.Mesh(new THREE.CircleGeometry(0.028, 24), new THREE.MeshBasicMaterial({ color: GREEN }));
  tangent(dot, home); spin.add(dot);
  const ringGeo = new THREE.RingGeometry(0.8, 1, 40);
  const homeRing = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ color: GREEN, transparent: true, depthWrite: false }));
  tangent(homeRing, toVec(HOME.lat, HOME.lon, 1.007)); spin.add(homeRing);

  // arcs: a great circle from home to each city, lifted in the middle
  const a0 = toVec(HOME.lat, HOME.lon);
  const arcs = CITIES.map((c, i) => {
    const b = toVec(c.lat, c.lon), ang = a0.angleTo(b), lift = 0.06 + 0.32 * (ang / Math.PI);
    const pts = [];
    for (let k = 0; k <= 64; k++) {
      const s = k / 64;
      const p = new THREE.Vector3().copy(a0).multiplyScalar(Math.sin((1 - s) * ang)).addScaledVector(b, Math.sin(s * ang)).divideScalar(Math.sin(ang));
      pts.push(p.normalize().multiplyScalar(1.006 + lift * Math.sin(Math.PI * s)));
    }
    const curve = new THREE.CatmullRomCurve3(pts);
    const mat = new THREE.ShaderMaterial({ vertexShader: ARC_VERT, fragmentShader: ARC_FRAG, transparent: true, depthWrite: false, uniforms: { uHead: { value: 0 }, uTail: { value: 0 }, uColor: { value: GOLD } } });
    const mesh = new THREE.Mesh(new THREE.TubeGeometry(curve, 96, 0.0065, 6, false), mat);
    spin.add(mesh);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.018, 12, 8), new THREE.MeshBasicMaterial({ color: GOLD }));
    spin.add(head);
    const ping = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ color: GREEN, transparent: true, depthWrite: false }));
    tangent(ping, toVec(c.lat, c.lon, 1.007)); spin.add(ping);
    return { curve, mat, head, ping, end: toVec(c.lat, c.lon, 1.0), off: i * 0.95, landed: -1 };
  });

  const PERIOD = 7.6, FLY = 1.5, FADE = 1.1;
  const easeOut = (k) => 1 - Math.pow(1 - k, 3);
  const arrivals = [];
  let still = false;

  // t: seconds; returns the cities reached this frame (world-space points, for the chips)
  function update(t) {
    arrivals.length = 0;
    const hp = (t % 2.2) / 2.2;
    homeRing.scale.setScalar(0.03 + 0.09 * hp); homeRing.material.opacity = 0.7 * (1 - hp);
    arcs.forEach((a, i) => {
      if (still) { a.mat.uniforms.uHead.value = 1; a.mat.uniforms.uTail.value = 0; a.head.visible = false; a.ping.visible = false; return; }
      const local = t - a.off, cycle = Math.floor(local / PERIOD), u = local - cycle * PERIOD;
      const head = local < 0 ? 0 : easeOut(Math.min(1, u / FLY));
      const tail = local < 0 ? 0 : easeOut(Math.min(1, Math.max(0, (u - FLY - 0.3) / FADE)));
      a.mat.uniforms.uHead.value = head; a.mat.uniforms.uTail.value = tail;
      a.head.visible = head > 0 && head < 1;
      if (a.head.visible) a.head.position.copy(a.curve.getPointAt(head));
      const pu = (u - FLY) / 1.0;
      a.ping.visible = local >= 0 && pu > 0 && pu < 1;
      if (a.ping.visible) { a.ping.scale.setScalar(0.02 + 0.07 * pu); a.ping.material.opacity = 0.8 * (1 - pu); }
      if (local >= 0 && u >= FLY && a.landed !== cycle) { a.landed = cycle; arrivals.push(i); }
    });
    return arrivals;
  }

  // reduced motion: every arc drawn, nothing moving
  const setStill = (v) => { still = v; };
  // dot size in device px, from the globe's radius on screen
  const setDotPx = (radiusPx, dpr) => { dotMat.uniforms.uSize.value = Math.max(1.6, radiusPx * 0.0135) * dpr; };

  return { group, spin, update, setStill, setDotPx, home: toVec(HOME.lat, HOME.lon, 1.0), ends: arcs.map((a) => a.end) };
}
