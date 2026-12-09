import * as THREE from 'three';
import { LITE } from './lite.js';
import { PH, seg, smooth } from './phases.js';

// "What I do": the ink pot beside the list (inkpot.js) tips over and its wine-red ink pours out like water:
// a glossy stream leaves the mouth and falls under gravity, splashes where it lands, and the ink collects at the
// bottom with a moving surface, a little more with each step. Once the list is done it fills the page; then the
// red gathers into a block the size of the closed binder (binder.js), with the Toolkit cream all round it.

export const WINE = '#5a0c1e';

const NP = LITE ? 14 : 20;   // points along the stream
const ND = LITE ? 16 : 28;   // splash drops

const VERT = /* glsl */`
varying vec2 vUv;
void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;

const FRAG = /* glsl */`
precision highp float;
varying vec2 vUv;
uniform vec2 uRes;
uniform float uS, uLevel, uT, uWave, uFade;
uniform vec2 uImp;               // x of where the stream lands, strength
uniform vec3 uPts[${NP}];        // stream: x, y, radius (px)
uniform int uNP;
uniform vec3 uDrops[${ND}];
uniform int uND;
uniform vec4 uBox;               // stream + drops bounds (px), to skip far pixels
uniform float uShrink, uRedA;    // gathering into the binder block (0..1), and that block's opacity
uniform vec4 uRect;              // the block: centre x, y, half width, half height (px, y up)
const vec3 WINE = vec3(0.3529, 0.0471, 0.1176);
const vec3 THIN = vec3(0.62, 0.15, 0.25);
const vec3 CREAM = vec3(0.9569, 0.9255, 0.8627);
const vec3 LEATHER = vec3(0.24, 0.14, 0.10);

vec4 gather(vec2 p){
  // the full window shrinking to the block, its edges still wobbling like liquid until it settles
  float s = uShrink;
  vec2 hs = mix(uRes * 0.5 + 40.0 * uS, uRect.zw, s);
  vec2 c = mix(uRes * 0.5, uRect.xy, s);
  float r = mix(0.0, 12.0 * uS, s);
  vec2 q = abs(p - c) - hs + r;
  float d = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
  float wob = (1.0 - s) * s * 4.0;
  d += wob * 9.0 * uS * (sin(p.x * 0.018 / uS + uT * 3.0) + sin(p.y * 0.021 / uS - uT * 2.4));
  float inside = smoothstep(1.0, -1.0, d) * uRedA;
  vec2 g = (p - c) / max(hs, vec2(1.0));
  vec3 red = mix(WINE, LEATHER, smoothstep(0.6, 1.0, s)) * (1.08 - 0.16 * length(g) * s);
  red += vec3(0.9) * 0.07 * smoothstep(-14.0 * uS, 0.0, d) * s; // a soft bright rim as it firms up
  return vec4(mix(CREAM, red, inside), 1.0);
}

float smin(float a, float b, float k){ float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0); return mix(b, a, h) - k * h * (1.0 - h); }
float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }

float surfaceY(float x){
  float dx = abs(x - uImp.x);
  float w = (sin(x * 0.011 / uS + uT * 1.6) * 6.0 + sin(x * 0.026 / uS - uT * 2.3) * 3.5) * uS * uWave;
  // rings running out from where the stream hits, and a dip right under it
  w += sin(dx * 0.05 / uS - uT * 9.0) * 6.0 * uS * uImp.y * exp(-dx / (260.0 * uS));
  w -= 10.0 * uS * uImp.y * exp(-pow(dx / (22.0 * uS), 2.0));
  return uLevel + w;
}

void main(){
  vec2 p = vUv * uRes;
  if (uShrink > 0.0) { vec4 g = gather(p); gl_FragColor = vec4(g.rgb * uFade, uFade); return; }
  float sy = surfaceY(p.x);
  float dPool = p.y - sy;
  float d = dPool, dStream = 1e5, across = 0.0, along = 0.0;
  if (p.x > uBox.x && p.x < uBox.z && p.y > uBox.y && p.y < uBox.w) {
    for (int i = 0; i < ${NP - 1}; i++) {
      if (i + 1 >= uNP) break;
      vec3 a = uPts[i], b = uPts[i + 1];
      vec2 pa = p - a.xy, ba = b.xy - a.xy;
      float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-4), 0.0, 1.0);
      vec2 q = pa - ba * h;
      float r = mix(a.z, b.z, h);
      float ds = length(q) - r;
      if (ds < dStream) {
        dStream = ds;
        vec2 nrm = normalize(vec2(-ba.y, ba.x));
        across = dot(q, nrm) / max(r, 0.5);
        along = (float(i) + h) / float(uNP);
      }
    }
    float dDrop = 1e5;
    for (int i = 0; i < ${ND}; i++) {
      if (i >= uND) break;
      dDrop = smin(dDrop, length(p - uDrops[i].xy) - uDrops[i].z, 6.0 * uS);
    }
    d = smin(d, dStream, 16.0 * uS);
    d = smin(d, dDrop, 9.0 * uS);
  }
  // the liquid has a rounded edge: its height rises over the first few px inside, giving a normal to light
  // (derivatives taken before the early return)
  float R = 16.0 * uS;
  float k = clamp(-d / R, 0.0, 1.0);
  float ht = R * sqrt(1.0 - (1.0 - k) * (1.0 - k));
  vec3 n = normalize(vec3(-dFdx(ht), -dFdy(ht), 1.0));
  float alpha = smoothstep(1.0, -1.0, d) * uFade;
  if (alpha <= 0.0) { gl_FragColor = vec4(0.0); return; }
  vec3 L = normalize(vec3(-0.45, 0.7, 0.55)), H = normalize(L + vec3(0.0, 0.0, 1.0));
  float flatD = L.z, flatS = pow(H.z, 90.0);
  vec3 col = WINE * (1.0 + 0.9 * (dot(n, L) - flatD));
  float spec = max(pow(max(dot(n, H), 0.0), 90.0) - flatS, 0.0);

  // the stream: lighter where it's thin, with shine streaks running down it
  float inStream = smoothstep(4.0 * uS, -2.0 * uS, dStream) * step(dStream, dPool + 6.0 * uS);
  float streak = exp(-pow((across + 0.38) / 0.2, 2.0)) * (0.55 + 0.45 * sin(along * 46.0 - uT * 26.0));
  col = mix(col, mix(WINE, THIN, 0.45 * (1.0 - abs(across) * 0.6)), inStream * 0.8);
  spec += inStream * streak * 0.75;

  // just under the surface the ink is lit through; deeper down it is the plain section colour
  float depth = max(sy - p.y, 0.0);
  col += (THIN - WINE) * 0.42 * exp(-depth / (55.0 * uS)) * (1.0 - inStream);
  // churned, lighter ink where the stream lands
  float dx = p.x - uImp.x;
  float churn = uImp.y * exp(-dx * dx / pow(55.0 * uS, 2.0)) * exp(-depth / (45.0 * uS));
  float fz = hash(floor(p / (5.0 * uS)) + floor(uT * 14.0));
  col = mix(col, THIN * 1.25, churn * (0.25 + 0.3 * fz));

  col += vec3(1.0, 0.93, 0.9) * spec * 0.85;
  gl_FragColor = vec4(col * alpha, alpha);
}`;

export function buildInk(renderer) {
  const pts = Array.from({ length: NP }, () => new THREE.Vector3());
  const drops = Array.from({ length: ND }, () => new THREE.Vector3());
  const mat = new THREE.ShaderMaterial({
    vertexShader: VERT, fragmentShader: FRAG,
    uniforms: {
      uRes: { value: new THREE.Vector2(1, 1) }, uS: { value: 1 }, uLevel: { value: -100 }, uT: { value: 0 },
      uWave: { value: 0 }, uFade: { value: 0 }, uImp: { value: new THREE.Vector2(0, 0) },
      uPts: { value: pts }, uNP: { value: 0 }, uDrops: { value: drops }, uND: { value: 0 },
      uBox: { value: new THREE.Vector4() },
      uShrink: { value: 0 }, uRedA: { value: 1 }, uRect: { value: new THREE.Vector4() },
    },
    transparent: true, depthTest: false, depthWrite: false,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
  });
  const layer = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat);
  // drawn after the pot, so the rising ink swallows it
  layer.frustumCulled = false; layer.renderOrder = 20; layer.visible = false;

  // the pour: where the fallen pot's mouth is on screen (uv, y up), which way it points, how hard it runs
  const pour = { x: 0, y: 0, dx: 0, dy: 0, flow: 0 };
  const size = new THREE.Vector2();
  const live = []; // splash drops: { x, y, vx, vy, r }
  let fade = 0, head = 0, dry = 0, spawn = 0;

  // progress: the steps pin (raw); p: the same, smoothed; rect: the closed binder on screen (CSS px).
  // Returns true while the layer is on screen.
  function update(dt, t, progress, p, rect) {
    const want = progress > 0.002 && progress < 1.0001;
    fade += ((want ? 1 : 0) - fade) * Math.min(1, dt * 6);
    renderer.getDrawingBufferSize(size);
    const W = size.x, Hh = size.y, S = Hh / 900;
    const u = mat.uniforms;
    // the ink level: a low pool under the list while it shows, then up past the top of the window
    const level = Hh * (-0.04 + 0.16 * smooth(seg(p, PH.rise)) + 1.06 * Math.pow(seg(p, PH.flood), 1.2));
    const flow = pour.flow;
    if ((!want && fade < 0.01) || (flow <= 0 && level < -Hh * 0.02 && !live.length)) {
      layer.visible = false; head = 0; live.length = 0;
      return false;
    }
    layer.visible = true;

    // gathering into the binder: the red block shrinks onto the closed binder, the cream comes in round it
    const shrink = seg(p, PH.shrink);
    u.uShrink.value = shrink > 0 ? Math.max(shrink, 1e-3) : 0;
    if (shrink > 0) {
      const k = W / innerWidth;
      u.uRect.value.set((rect.x + rect.w / 2) * k, Hh - (rect.y + rect.h / 2) * k, (rect.w / 2) * k, (rect.h / 2) * k);
      u.uRedA.value = 1 - seg(p, [PH.binderIn[1] - 0.005, PH.open[0] + 0.01]);
      u.uRes.value.set(W, Hh); u.uS.value = S; u.uT.value = t; u.uFade.value = fade;
      head = 0; live.length = 0;
      return true;
    }
    const h = Math.min(dt, 1 / 30);

    // ---------- the stream: a thrown arc from the mouth down to the surface ----------
    const g = 2300 * S, mx = pour.x * W, my = pour.y * Hh;
    const len = Math.hypot(pour.dx, pour.dy) || 1;
    const v0 = 240 * S * Math.min(1, (W / Hh) * 1.1), vx = (pour.dx / len) * v0, vy = (pour.dy / len) * v0;
    let np = 0, hitX = mx, landed = false;
    if (flow > 0.01 && my > level) {
      dry = 0;
      head += h;
      const tHit = (vy + Math.sqrt(vy * vy + 2 * g * (my - level))) / g;
      const tEnd = Math.min(head, tHit);
      landed = head >= tHit;
      hitX = mx + vx * tHit;
      const r0 = 14 * S * Math.sqrt(flow);
      for (let i = 0; i < NP; i++) {
        const s = (tEnd * i) / (NP - 1);
        const sp = Math.hypot(vx, vy - g * s);
        // the stream thins as it speeds up; bulges run down it, and it sways a little lower down
        let r = r0 * Math.max(0.4, Math.sqrt(v0 / Math.max(sp, v0)));
        r *= 1 + 0.14 * Math.sin(i * 1.4 - t * 19);
        const sway = Math.sin(t * 7 + i * 0.6) * 2.2 * S * (i / NP);
        pts[i].set(mx + vx * s + sway, my + vy * s - 0.5 * g * s * s, r);
      }
      // a rounded head while it is still falling
      if (!landed) pts[NP - 1].z = Math.max(pts[NP - 1].z, r0 * 1.15);
      np = NP;
    } else {
      dry += h;
      if (dry > 0.25) head = 0;
    }

    // ---------- splash: drops thrown up where it lands, falling back in ----------
    if (landed && level > -12 * S) {
      spawn += h * 55 * flow;
      while (spawn >= 1 && live.length < ND) {
        spawn -= 1;
        const side = Math.random() < 0.5 ? -1 : 1;
        live.push({
          x: hitX + side * Math.random() * 10 * S, y: level,
          vx: side * (60 + Math.random() * 260) * S + vx * 0.3,
          vy: (220 + Math.random() * 380) * S * Math.sqrt(flow),
          r: (2.5 + Math.random() * 5.5) * S,
        });
      }
      spawn = Math.min(spawn, 1);
    }
    for (let i = live.length - 1; i >= 0; i--) {
      const d = live[i];
      d.vy -= g * 0.9 * h; d.x += d.vx * h; d.y += d.vy * h;
      if ((d.vy < 0 && d.y < level - d.r) || d.x < -50 || d.x > W + 50) live.splice(i, 1);
    }
    live.forEach((d, i) => drops[i].set(d.x, d.y, d.r));

    // bounds of everything that isn't the pool, so most pixels skip the loops
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    const grow = (x, y, r) => { x0 = Math.min(x0, x - r); x1 = Math.max(x1, x + r); y0 = Math.min(y0, y - r); y1 = Math.max(y1, y + r); };
    for (let i = 0; i < np; i++) grow(pts[i].x, pts[i].y, pts[i].z + 24 * S);
    live.forEach((d) => grow(d.x, d.y, d.r + 16 * S));

    u.uRes.value.set(W, Hh); u.uS.value = S; u.uLevel.value = level; u.uT.value = t;
    u.uWave.value = 0.5 + 0.5 * Math.min(1, flow * 2);
    u.uImp.value.set(hitX, landed ? flow : 0);
    u.uNP.value = np; u.uND.value = live.length;
    u.uBox.value.set(x0, y0, x1, y1);
    u.uFade.value = fade;
    return true;
  }

  return { layer, update, pour };
}
