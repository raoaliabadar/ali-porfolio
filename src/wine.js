import * as THREE from 'three';
import { LITE } from './lite.js';

// End of the "What I do" pin: a wine glass comes in, tips over and pours red wine onto the section.
// The glass and the wine inside it are 3D; the stream, the spreading spill and the splashes are one
// full-screen shader layer behind the glass, so the spill can grow until it is the section's background.

export const WINE = '#5a0c1e'; // the spill's colour once it covers the section (also set as the section background)
const DEEP = new THREE.Color(0x5a0c1e), THIN = new THREE.Color(0x861a30);

const clamp01 = (v) => Math.min(1, Math.max(0, v));
const seg = (a, s, e) => clamp01((a - s) / (e - s));
const easeIO = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const easeOut = (t) => 1 - Math.pow(1 - t, 3);

// ---------- the glass (lathe profiles, local units; y = 0 is the foot) ----------
const RIM_Y = 2.1, RIM_R = 0.4, BOWL_Y0 = 0.95, CENTRE_Y = 1.45;
function bowlR(y) { // outer radius of the bowl at height y
  const k = (y - BOWL_Y0) / (RIM_Y - BOWL_Y0);
  return 0.06 + Math.sin(Math.min(1, k * 1.25) * Math.PI * 0.5) * 0.46 - Math.max(0, k - 0.62) * 0.2;
}
function glassProfile() {
  const p = [[0, 0], [0.42, 0], [0.44, 0.012], [0.42, 0.028], [0.12, 0.06], [0.04, 0.14], [0.032, 0.5], [0.035, 0.85], [0.06, BOWL_Y0]];
  for (let i = 1; i <= 24; i++) { const y = BOWL_Y0 + (i / 24) * (RIM_Y - BOWL_Y0); p.push([bowlR(y), y]); }
  // lip, then back down the inside
  p.push([RIM_R - 0.012, RIM_Y + 0.006]);
  for (let i = 24; i >= 2; i--) { const y = BOWL_Y0 + (i / 24) * (RIM_Y - BOWL_Y0); p.push([bowlR(y) - 0.018, y]); }
  p.push([0, BOWL_Y0 + 0.07]);
  return p.map(([x, y]) => new THREE.Vector2(x, y));
}
function wineProfile() {
  const p = [[0, BOWL_Y0 + 0.075]];
  for (let i = 2; i <= 24; i++) { const y = BOWL_Y0 + (i / 24) * (RIM_Y - BOWL_Y0); p.push([bowlR(y) - 0.024, y]); }
  p.push([0, RIM_Y]);
  return p.map(([x, y]) => new THREE.Vector2(x, y));
}

const VERT = /* glsl */`void main(){ gl_Position = vec4(position.xy, 0.0, 1.0); }`;
const FRAG = /* glsl */`
precision highp float;
uniform vec2 uRes;
uniform float uTime, uCover, uFlow, uFlat, uMaxR;
uniform vec2 uImpact, uLip;
uniform vec3 uDeep, uThin;

float hash(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p){
  vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}
float fbm(vec2 p){ return noise(p) * 0.55 + noise(p * 2.13 + 3.1) * 0.3 + noise(p * 4.37 + 7.7) * 0.15; }
float smin(float a, float b, float k){ float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0); return mix(b, a, h) - k * h * (1.0 - h); }

// signed distance to the spill's edge (negative inside), in viewport heights
float spill(vec2 p){
  vec2 d = p - uImpact;
  float r = length(d);
  float R = uCover * uMaxR;
  vec2 dir = d / max(r, 1e-4);
  // the edge wanders in lobes, like wine finding its way across a table; it calms as the spill grows
  float lobes = (fbm(dir * 1.7 + 4.0) - 0.5) * 0.55 * R * (1.0 - uFlat);
  float fine = (fbm(p * 7.0 + vec2(0.0, uTime * 0.04)) - 0.5) * 0.025 * (1.0 - uFlat);
  float f = r - R - lobes - fine;
  // a few runs pushing out ahead of the main pool
  for (int i = 0; i < 5; i++) {
    float fi = float(i);
    float a = hash(vec2(fi, 2.7)) * 6.2832;
    vec2 c = uImpact + vec2(cos(a), sin(a)) * R * (0.55 + 0.3 * hash(vec2(fi, 9.1)));
    float rr = R * (0.32 + 0.22 * hash(vec2(fi, 5.3)));
    f = smin(f, length(p - c) - rr, 0.06);
  }
  return f;
}

void main(){
  vec2 p = gl_FragCoord.xy / uRes.y;
  float px = 1.0 / uRes.y;
  vec4 outc = vec4(0.0);

  // ---- the spill ----
  if (uCover > 0.0) {
    float f = spill(p);
    float inside = clamp(-f / (1.5 * px), 0.0, 1.0);
    if (inside > 0.0) {
      float h = smoothstep(0.0, 0.016, -f);             // meniscus: thin at the edge, full depth inside
      float r = length(p - uImpact);
      float rip = sin(r * 70.0 - uTime * 9.0) * exp(-r * 7.0) * 0.18 * uFlow; // rings where the stream lands
      float hh = h + rip * h;
      float k = uRes.y * 0.009;
      vec3 n = normalize(vec3(-dFdx(hh) * k, -dFdy(hh) * k, 1.0));
      vec3 L = normalize(vec3(-0.45, 0.6, 0.65));
      vec3 H = normalize(L + vec3(0.0, 0.0, 1.0));
      vec3 col = mix(uThin, uDeep, smoothstep(0.0, 1.0, h));
      col *= 1.0 + 0.45 * dot(n.xy, L.xy);
      float spec = pow(max(dot(n, H), 0.0), 70.0) * 1.3;
      // a soft window reflection drifting across the surface
      float band = exp(-pow((p.x * 0.8 + p.y * 0.5 - 0.9 - 0.08 * sin(uTime * 0.3)) * 5.0, 2.0)) * 0.06 * h * (1.0 - uFlat);
      col += vec3(1.0, 0.92, 0.9) * (spec + band);
      float a = inside * mix(0.8, 1.0, h);
      outc = vec4(col, a);
    }
    // crown of wine where the stream hits
    if (uFlow > 0.0) {
      float r = length((p - uImpact) * vec2(1.0, 2.2));
      float ring = exp(-pow((r - 0.018 - 0.006 * sin(uTime * 23.0)) * 160.0, 2.0)) * uFlow * 0.55;
      outc.rgb = mix(outc.rgb, vec3(0.86, 0.45, 0.5), ring * outc.a);
    }
  }

  // ---- the stream: leaves the lip sideways and falls, so x follows the square root of the drop ----
  if (uFlow > 0.001 && p.y < uLip.y && p.y > uImpact.y - 0.004) {
    float k = clamp((uLip.y - p.y) / max(uLip.y - uImpact.y, 1e-3), 0.0, 1.0);
    float cx = uLip.x + (uImpact.x - uLip.x) * sqrt(k);
    float w = uFlow * mix(0.012, 0.0055, sqrt(k)) * (1.0 + 0.1 * sin(p.y * 60.0 + uTime * 16.0) + 0.05 * sin(p.y * 23.0 - uTime * 7.0));
    float u = (p.x - cx) / w;
    float sa = clamp((1.0 - abs(u)) * w / (1.2 * px), 0.0, 1.0);
    if (sa > 0.0) {
      float z = sqrt(max(0.0, 1.0 - u * u));
      vec3 sc = mix(uThin, uDeep, z) * (0.85 + 0.35 * (-u));
      sc += vec3(1.0, 0.9, 0.9) * pow(max(0.0, 1.0 - abs(u + 0.45) * 4.0), 3.0) * 0.8; // light running down it
      outc = vec4(mix(outc.rgb, sc, sa), max(outc.a, sa * 0.97));
    }
  }

  // ---- splashes: drops thrown up and out from the landing point ----
  if (uFlow > 0.01) {
    for (int i = 0; i < 14; i++) {
      float fi = float(i);
      float h1 = hash(vec2(fi, 1.3)), h2 = hash(vec2(fi, 7.1)), h3 = hash(vec2(fi, 3.7));
      float ph = fract(uTime * (0.8 + h1 * 0.7) + h2);
      vec2 dp = uImpact + vec2((h3 - 0.5) * 0.3 * ph, (0.05 + h1 * 0.07) * ph * 1.9 - 0.26 * ph * ph);
      float rad = (0.0035 + 0.005 * h2) * (1.0 - ph * 0.6) * uFlow;
      float dd = length(p - dp);
      float da = clamp((rad - dd) / (1.2 * px), 0.0, 1.0) * (1.0 - smoothstep(0.75, 1.0, ph));
      if (da > 0.0) {
        vec3 dc = uDeep * 1.15 + vec3(1.0, 0.9, 0.9) * smoothstep(rad * 0.7, 0.0, length(p - dp - vec2(-0.3, 0.35) * rad)) * 0.7;
        outc = vec4(mix(outc.rgb, dc, da), max(outc.a, da));
      }
    }
  }
  gl_FragColor = vec4(outc.rgb * outc.a, outc.a);
}`;

export function buildWine() {
  // ---------- glass ----------
  const pivot = new THREE.Group(); // at the bowl's centre, so it tips about where the wine is
  const glass = new THREE.Group();
  glass.position.y = -CENTRE_Y;
  pivot.add(glass);
  const glassGeo = new THREE.LatheGeometry(glassProfile(), LITE ? 48 : 72);
  const glassMat = (side, opacity) => new (LITE ? THREE.MeshStandardMaterial : THREE.MeshPhysicalMaterial)({
    color: 0xffffff, metalness: 0, roughness: 0.04, transparent: true, opacity, side, depthWrite: false,
    envMapIntensity: 2.2, ...(LITE ? {} : { clearcoat: 1, clearcoatRoughness: 0.02, specularIntensity: 1, ior: 1.5 }),
  });
  const back = new THREE.Mesh(glassGeo, glassMat(THREE.BackSide, 0.16));
  const front = new THREE.Mesh(glassGeo, glassMat(THREE.FrontSide, 0.26));
  back.renderOrder = 2; front.renderOrder = 4;
  glass.add(back, front);
  // a bright line round the lip, as real glass catches light on its edge
  const lip = new THREE.Mesh(new THREE.TorusGeometry(RIM_R - 0.006, 0.008, 8, 72),
    new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.55, depthWrite: false }));
  lip.rotation.x = Math.PI / 2; lip.position.y = RIM_Y + 0.004; lip.renderOrder = 5;
  glass.add(lip);

  // ---------- wine in the glass: its surface stays level however the glass tips (a clipping plane) ----------
  const level = new THREE.Plane(new THREE.Vector3(0, -1, 0), 0);
  const wineMat = new (LITE ? THREE.MeshStandardMaterial : THREE.MeshPhysicalMaterial)({
    color: DEEP, roughness: 0.12, metalness: 0, side: THREE.DoubleSide, clippingPlanes: [level],
    ...(LITE ? {} : { clearcoat: 1, clearcoatRoughness: 0.05, sheen: 0.4, sheenColor: new THREE.Color(0xc0405a) }),
  });
  const wine = new THREE.Mesh(new THREE.LatheGeometry(wineProfile(), LITE ? 40 : 64), wineMat);
  wine.renderOrder = 3;
  glass.add(wine);

  // points on the rim and the bottom of the bowl, to find the lip that pours and how much is left
  const rimPts = [], bottomPts = [];
  for (let i = 0; i < 48; i++) {
    const a = (i / 48) * Math.PI * 2;
    rimPts.push(new THREE.Vector3(Math.cos(a) * RIM_R, RIM_Y - CENTRE_Y, Math.sin(a) * RIM_R));
    const by = BOWL_Y0 + 0.2;
    bottomPts.push(new THREE.Vector3(Math.cos(a) * (bowlR(by) - 0.03), by - CENTRE_Y, Math.sin(a) * (bowlR(by) - 0.03)));
  }
  const FILL = 0.2; // the wine's surface, above the pivot, while the glass stands (about 55% full)

  // ---------- the spill (full-screen layer, drawn first) ----------
  const uniforms = {
    uRes: { value: new THREE.Vector2(1, 1) }, uTime: { value: 0 }, uCover: { value: 0 }, uFlow: { value: 0 },
    uFlat: { value: 0 }, uMaxR: { value: 1 }, uImpact: { value: new THREE.Vector2() }, uLip: { value: new THREE.Vector2() },
    uDeep: { value: new THREE.Vector3(DEEP.r, DEEP.g, DEEP.b) }, uThin: { value: new THREE.Vector3(THIN.r, THIN.g, THIN.b) },
  };
  // the colours above are sRGB values written straight out (no tone mapping), so the full spill is exactly WINE
  const srgb = (c) => { const x = new THREE.Color(c); return new THREE.Vector3(...x.convertLinearToSRGB().toArray()); };
  uniforms.uDeep.value = srgb(DEEP); uniforms.uThin.value = srgb(THIN);
  const spill = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    uniforms, vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthTest: false, depthWrite: false,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
  }));
  spill.frustumCulled = false; spill.renderOrder = -10;

  const group = new THREE.Group();
  group.add(spill, pivot);
  group.visible = false;

  const wp = new THREE.Vector3(), best = new THREE.Vector3(), ndc = new THREE.Vector3();
  const toView = (v, camera, aspect, out) => { ndc.copy(v).project(camera); return out.set((ndc.x + 1) / 2 * aspect, (ndc.y + 1) / 2); };
  let shown = 0;

  // v: 0 → 1 over the end of the pin. Returns true while the layer is on screen.
  function update(v, t, mob, camera, renderer) {
    group.visible = v > 0.001;
    if (!group.visible) return false;
    const size = renderer.getDrawingBufferSize(new THREE.Vector2());
    uniforms.uRes.value.copy(size);
    const aspect = size.x / size.y;
    uniforms.uTime.value = t;

    // the glass drops in, tips until it is empty, then lifts away
    const s = mob ? 0.62 : 0.95;
    const home = mob ? new THREE.Vector3(0.35, 1.25, 0) : new THREE.Vector3(1.35, 0.85, 0);
    const inn = easeOut(seg(v, 0.04, 0.24)), out = easeIO(seg(v, 0.87, 0.98));
    const tilt = easeOut(seg(v, 0.18, 0.34)) * 0.78 + seg(v, 0.34, 0.84) * 0.56 + easeIO(seg(v, 0.84, 0.89)) * 0.5 - out * 0.9;
    pivot.scale.setScalar(s);
    pivot.position.set(home.x + out * 2.2, home.y + (1 - inn) * 4.5 + out * 4.8, home.z);
    pivot.rotation.set(0.12, 0.35, tilt + Math.sin((1 - inn) * Math.PI * 2.5) * 0.12 * (1 - inn));
    pivot.updateMatrixWorld(true);

    // the lowest point of the rim pours; the wine's surface can't sit above it
    let rimLow = Infinity, bottom = Infinity;
    rimPts.forEach((r) => { wp.copy(r).applyMatrix4(pivot.matrixWorld); if (wp.y < rimLow) { rimLow = wp.y; best.copy(wp); } });
    bottomPts.forEach((b) => { wp.copy(b).applyMatrix4(pivot.matrixWorld); bottom = Math.min(bottom, wp.y); });
    const full = pivot.position.y + FILL * s;
    const surf = Math.min(full, rimLow);
    level.constant = surf;
    wine.visible = surf > bottom + 0.005;
    // how much has gone (0 → 1), and how strongly it is running right now
    const poured = clamp01((full - surf) / Math.max(1e-3, full - bottom));
    const running = full > rimLow && wine.visible && out < 0.3;
    const flow = running ? Math.min(1, (full - rimLow) / (0.12 * s)) * Math.min(1, (surf - bottom) / (0.25 * s)) : 0;

    // where the stream lands: under the glass, low in the window
    toView(best, camera, aspect, uniforms.uLip.value);
    const impact = uniforms.uImpact.value;
    toView(wp.set(home.x - (mob ? 0.4 : 0.85) * s, 0, 0), camera, aspect, impact);
    impact.y = mob ? 0.3 : 0.2;
    uniforms.uFlow.value = flow;
    // the spill keeps spreading after the last drop, until it covers the whole section
    // (its radius grows slowly at first: a small pool under the stream, then wider and wider)
    const c = poured > 0 ? Math.min(1, poured * 0.6 + 0.4 * easeIO(seg(v, 0.55, 0.96))) : 0;
    const cover = Math.pow(c, 1.8);
    uniforms.uCover.value = cover;
    uniforms.uFlat.value = seg(cover, 0.82, 1);
    const far = Math.max(Math.hypot(impact.x, impact.y), Math.hypot(aspect - impact.x, impact.y), Math.hypot(impact.x, 1 - impact.y), Math.hypot(aspect - impact.x, 1 - impact.y));
    uniforms.uMaxR.value = far * 1.35 + 0.1;
    shown = cover;
    return true;
  }

  return { group, update, covered: () => shown >= 1 };
}
