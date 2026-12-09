import * as THREE from 'three';
import { LITE } from './lite.js';

// "What I do": the section is a tank of clear water. As it comes in, drops of wine-red ink fall into it and
// bloom; a real fluid simulation (stable fluids on the GPU: advection, vorticity, pressure projection) makes
// them curl and spread, and the pointer stirs the water. At the end of the pin the ink floods the section,
// which then carries on as a solid wine-red block into the next one.

export const WINE = '#5a0c1e'; // the colour once the ink fills the section (also set as the section background)
const DEEP = new THREE.Color(0x5a0c1e), THIN = new THREE.Color(0x9a2440);

const SIM_RES = LITE ? 96 : 128;
const DYE_RES = LITE ? 384 : 768;
const CURL = 28, PRESSURE_DECAY = 0.8, ITER = LITE ? 14 : 20;
const VEL_DISS = 0.25, DYE_DISS = 0.08;

const clamp01 = (v) => Math.min(1, Math.max(0, v));
const seg = (a, s, e) => clamp01((a - s) / (e - s));
const smooth = (t) => t * t * (3 - 2 * t);

const BASE_VERT = /* glsl */`
varying vec2 vUv, vL, vR, vT, vB;
uniform vec2 texel;
void main(){
  vUv = uv;
  vL = vUv - vec2(texel.x, 0.0); vR = vUv + vec2(texel.x, 0.0);
  vT = vUv + vec2(0.0, texel.y); vB = vUv - vec2(0.0, texel.y);
  gl_Position = vec4(position.xy, 0.0, 1.0);
}`;
const HEAD = 'precision highp float;\nvarying vec2 vUv, vL, vR, vT, vB;\n';
const FRAGS = {
  advect: `uniform sampler2D uVelocity, uSource; uniform vec2 texel; uniform float dt, dissipation;
    void main(){ vec2 c = vUv - dt * texture2D(uVelocity, vUv).xy * texel; gl_FragColor = texture2D(uSource, c) / (1.0 + dissipation * dt); }`,
  divergence: `uniform sampler2D uVelocity;
    void main(){
      float L = texture2D(uVelocity, vL).x, R = texture2D(uVelocity, vR).x, T = texture2D(uVelocity, vT).y, B = texture2D(uVelocity, vB).y;
      vec2 C = texture2D(uVelocity, vUv).xy;
      if (vL.x < 0.0) L = -C.x; if (vR.x > 1.0) R = -C.x; if (vT.y > 1.0) T = -C.y; if (vB.y < 0.0) B = -C.y;
      gl_FragColor = vec4(0.5 * (R - L + T - B), 0.0, 0.0, 1.0);
    }`,
  curl: `uniform sampler2D uVelocity;
    void main(){
      float L = texture2D(uVelocity, vL).y, R = texture2D(uVelocity, vR).y, T = texture2D(uVelocity, vT).x, B = texture2D(uVelocity, vB).x;
      gl_FragColor = vec4(0.5 * (R - L - T + B), 0.0, 0.0, 1.0);
    }`,
  vorticity: `uniform sampler2D uVelocity, uCurl; uniform float curl, dt;
    void main(){
      float L = texture2D(uCurl, vL).x, R = texture2D(uCurl, vR).x, T = texture2D(uCurl, vT).x, B = texture2D(uCurl, vB).x, C = texture2D(uCurl, vUv).x;
      vec2 f = 0.5 * vec2(abs(T) - abs(B), abs(R) - abs(L));
      f /= length(f) + 0.0001; f *= curl * C; f.y *= -1.0;
      vec2 v = texture2D(uVelocity, vUv).xy + f * dt;
      gl_FragColor = vec4(clamp(v, -1000.0, 1000.0), 0.0, 1.0);
    }`,
  clear: `uniform sampler2D uTexture; uniform float value; void main(){ gl_FragColor = value * texture2D(uTexture, vUv); }`,
  pressure: `uniform sampler2D uPressure, uDivergence;
    void main(){
      float L = texture2D(uPressure, vL).x, R = texture2D(uPressure, vR).x, T = texture2D(uPressure, vT).x, B = texture2D(uPressure, vB).x;
      gl_FragColor = vec4((L + R + B + T - texture2D(uDivergence, vUv).x) * 0.25, 0.0, 0.0, 1.0);
    }`,
  gradient: `uniform sampler2D uPressure, uVelocity;
    void main(){
      float L = texture2D(uPressure, vL).x, R = texture2D(uPressure, vR).x, T = texture2D(uPressure, vT).x, B = texture2D(uPressure, vB).x;
      gl_FragColor = vec4(texture2D(uVelocity, vUv).xy - vec2(R - L, T - B), 0.0, 1.0);
    }`,
  splat: `uniform sampler2D uTarget; uniform float aspect, radius; uniform vec3 color; uniform vec2 point;
    void main(){
      vec2 p = vUv - point; p.x *= aspect;
      gl_FragColor = vec4(texture2D(uTarget, vUv).xyz + exp(-dot(p, p) / radius) * color, 1.0);
    }`,
};

// what you see: the ink, lit as a translucent cloud (dense cores dark, thin wisps light)
const SHOW_FRAG = /* glsl */`
precision highp float;
varying vec2 vUv, vL, vR, vT, vB;
uniform sampler2D uDye;
uniform vec3 uDeep, uThin;
uniform float uFill, uFade;
void main(){
  float d = max(texture2D(uDye, vUv).r, 0.0);
  float a = 1.0 - exp(-d * 2.6);
  float dx = texture2D(uDye, vR).r - texture2D(uDye, vL).r;
  float dy = texture2D(uDye, vT).r - texture2D(uDye, vB).r;
  vec3 n = normalize(vec3(-dx, -dy, 0.35));
  float lit = dot(n, normalize(vec3(-0.4, 0.7, 0.6)));
  vec3 col = mix(uThin, uDeep, pow(a, 0.6));
  col *= 0.95 + 0.1 * lit;
  col = mix(col, uDeep * 0.82, smoothstep(1.2, 4.0, d) * 0.6);
  // the flood at the end: the ink thickens outwards from where it already is (empty water goes last),
  // ending solid, exactly the section colour
  if (uFill > 0.0) {
    float near = 0.0;
    for (int i = 0; i < 8; i++) {
      float ang = float(i) * 0.785398;
      for (int j = 1; j <= 2; j++) near += 1.0 - exp(-2.6 * texture2D(uDye, vUv + vec2(cos(ang), sin(ang)) * 0.07 * float(j)).r);
    }
    near /= 16.0;
    float g = smoothstep(0.0, 0.3, a * 0.6 + near * 1.4 + uFill * 1.7 - 1.05);
    col = mix(col, uDeep, max(g, uFill * uFill * uFill));
    a = max(a, g);
  }
  a *= uFade;
  gl_FragColor = vec4(col * a, a);
}`;

export function buildInk(renderer) {
  const rtOpts = { type: THREE.HalfFloatType, format: THREE.RGBAFormat, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false, stencilBuffer: false, wrapS: THREE.ClampToEdgeWrapping, wrapT: THREE.ClampToEdgeWrapping };
  const rt = (w, h) => new THREE.WebGLRenderTarget(w, h, rtOpts);
  const dbl = (w, h) => { const o = { a: rt(w, h), b: rt(w, h), swap() { [o.a, o.b] = [o.b, o.a]; } }; return o; };

  const simScene = new THREE.Scene(), simCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
  quad.frustumCulled = false; simScene.add(quad);
  const mats = {};
  Object.entries(FRAGS).forEach(([k, f]) => {
    mats[k] = new THREE.ShaderMaterial({ vertexShader: BASE_VERT, fragmentShader: HEAD + f, uniforms: {
      texel: { value: new THREE.Vector2() }, uVelocity: { value: null }, uSource: { value: null }, uCurl: { value: null },
      uPressure: { value: null }, uDivergence: { value: null }, uTexture: { value: null }, uTarget: { value: null },
      dt: { value: 0 }, dissipation: { value: 0 }, curl: { value: CURL }, value: { value: PRESSURE_DECAY },
      aspect: { value: 1 }, radius: { value: 0.002 }, color: { value: new THREE.Vector3() }, point: { value: new THREE.Vector2() },
    }, depthTest: false, depthWrite: false });
  });

  let vel, dye, prs, div, crl, simW = 0, simH = 0, dyeW = 0, dyeH = 0, aspect = 1;
  function alloc() {
    const s = renderer.getDrawingBufferSize(new THREE.Vector2());
    aspect = s.x / s.y;
    const dims = (r) => (aspect > 1 ? [Math.round(r * aspect), r] : [r, Math.round(r / aspect)]);
    const [sw, sh] = dims(SIM_RES), [dw, dh] = dims(DYE_RES);
    if (sw === simW && sh === simH && dw === dyeW && dh === dyeH) return;
    [vel, dye, prs].forEach((d) => { if (d) { d.a.dispose(); d.b.dispose(); } });
    [div, crl].forEach((r) => r && r.dispose());
    simW = sw; simH = sh; dyeW = dw; dyeH = dh;
    vel = dbl(sw, sh); prs = dbl(sw, sh); dye = dbl(dw, dh); div = rt(sw, sh); crl = rt(sw, sh);
    clearAll();
  }
  function pass(name, target, set) {
    const m = mats[name];
    set(m.uniforms);
    quad.material = m;
    renderer.setRenderTarget(target);
    renderer.render(simScene, simCam);
  }
  function clearAll() {
    const was = renderer.getClearColor(new THREE.Color()), wasA = renderer.getClearAlpha();
    renderer.setClearColor(0x000000, 0);
    [vel.a, vel.b, dye.a, dye.b, prs.a, prs.b, div, crl].forEach((r) => { renderer.setRenderTarget(r); renderer.clear(); });
    renderer.setRenderTarget(null);
    renderer.setClearColor(was, wasA);
  }

  // add force and ink at a point (uv 0..1, y up); radius in screen-height units squared
  function splat(x, y, vx, vy, ink, radius = 0.0025) {
    pass('splat', vel.b, (u) => { u.uTarget.value = vel.a.texture; u.aspect.value = aspect; u.point.value.set(x, y); u.color.value.set(vx, vy, 0); u.radius.value = radius * (aspect > 1 ? aspect : 1); u.texel.value.set(1 / simW, 1 / simH); });
    vel.swap();
    if (ink > 0) {
      pass('splat', dye.b, (u) => { u.uTarget.value = dye.a.texture; u.color.value.set(ink, 0, 0); u.texel.value.set(1 / dyeW, 1 / dyeH); });
      dye.swap();
    }
  }

  function step(dt) {
    const st = (u) => u.texel.value.set(1 / simW, 1 / simH);
    pass('curl', crl, (u) => { st(u); u.uVelocity.value = vel.a.texture; });
    pass('vorticity', vel.b, (u) => { st(u); u.uVelocity.value = vel.a.texture; u.uCurl.value = crl.texture; u.dt.value = dt; });
    vel.swap();
    pass('divergence', div, (u) => { st(u); u.uVelocity.value = vel.a.texture; });
    pass('clear', prs.b, (u) => { st(u); u.uTexture.value = prs.a.texture; u.value.value = PRESSURE_DECAY; });
    prs.swap();
    for (let i = 0; i < ITER; i++) {
      pass('pressure', prs.b, (u) => { st(u); u.uPressure.value = prs.a.texture; u.uDivergence.value = div.texture; });
      prs.swap();
    }
    pass('gradient', vel.b, (u) => { st(u); u.uPressure.value = prs.a.texture; u.uVelocity.value = vel.a.texture; });
    vel.swap();
    pass('advect', vel.b, (u) => { st(u); u.uVelocity.value = vel.a.texture; u.uSource.value = vel.a.texture; u.dt.value = dt; u.dissipation.value = VEL_DISS; });
    vel.swap();
    pass('advect', dye.b, (u) => { st(u); u.uVelocity.value = vel.a.texture; u.uSource.value = dye.a.texture; u.dt.value = dt; u.dissipation.value = DYE_DISS; });
    dye.swap();
  }

  // ---------- what you see: one full-screen layer behind the page text ----------
  const srgb = (c) => new THREE.Vector3(...c.clone().convertLinearToSRGB().toArray());
  const showMat = new THREE.ShaderMaterial({
    vertexShader: BASE_VERT, fragmentShader: SHOW_FRAG,
    uniforms: { texel: { value: new THREE.Vector2() }, uDye: { value: null }, uDeep: { value: srgb(DEEP) }, uThin: { value: srgb(THIN) }, uFill: { value: 0 }, uFade: { value: 0 } },
    transparent: true, depthTest: false, depthWrite: false,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
  });
  const layer = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), showMat);
  layer.frustumCulled = false; layer.renderOrder = -10; layer.visible = false;

  // ---------- drops: a short stream of ink pushed down from just under the surface ----------
  const drops = []; // { x, y, t0 }
  const DROP_T = 0.45;
  const fired = new Set();
  // where drops fall: to the right of the list on desktop, under the text on phones
  const SPOTS = {
    desk: [[0.72, 0.9], [0.84, 0.84], [0.62, 0.86], [0.92, 0.8]],
    phone: [[0.5, 0.5], [0.28, 0.46], [0.74, 0.47], [0.5, 0.44]],
  };
  // the flood: wide pours across the top, one after another as the pin ends
  const FLOOD = [[0.15, 0.97, 0.04], [0.5, 0.97, 0.08], [0.85, 0.97, 0.12], [0.32, 0.7, 0.17], [0.68, 0.65, 0.22], [0.08, 0.5, 0.27], [0.92, 0.45, 0.31], [0.5, 0.4, 0.35], [0.25, 0.3, 0.4], [0.75, 0.25, 0.44]];

  let active = false, fade = 0, idleT = 0, flooded = false, rinse = 0;
  // pointer stirs the water (mouse or finger)
  const ptr = { x: 0, y: 0, px: 0, py: 0, moved: false, has: false };
  addEventListener('pointermove', (e) => {
    const x = e.clientX / innerWidth, y = 1 - e.clientY / innerHeight;
    if (ptr.has) { ptr.px = ptr.x; ptr.py = ptr.y; } else { ptr.px = x; ptr.py = y; ptr.has = true; }
    ptr.x = x; ptr.y = y; ptr.moved = true;
  }, { passive: true });

  // progress: the steps pin (0..1); v: its last 45% (0..1, smoothed). Returns true while the layer is on screen.
  function update(dt, t, progress, v, mob) {
    const want = progress > 0.002 && progress < 1.0001;
    fade += ((want ? 1 : 0) - fade) * Math.min(1, dt * 6);
    if (!want && fade < 0.01) {
      layer.visible = false;
      if (active && progress <= 0) { active = false; clearAll(); fired.clear(); drops.length = 0; } // fresh water next time
      return false;
    }
    if (!active) { alloc(); active = true; }
    layer.visible = true;
    const h = Math.min(dt, 1 / 30);

    // drops tied to the steps: one as the section arrives, one more for each step
    const spots = mob ? SPOTS.phone : SPOTS.desk;
    const stepAt = [0.002, 0.55 / 3, 1.1 / 3, 0.5];
    stepAt.forEach((p, i) => {
      if (progress >= p && !fired.has(i)) { fired.add(i); drops.push({ x: spots[i][0], y: spots[i][1], t0: t, ink: 1, push: 1, r: 1, vx: (Math.random() - 0.5) * 30 }); }
    });
    // the flood, as the pin runs out
    FLOOD.forEach(([x, y, at], i) => {
      const k = 'f' + i;
      if (v >= at && !fired.has(k)) { fired.add(k); drops.push({ x, y, t0: t, ink: 2.4, push: 0.85, r: 2.6, vx: (Math.random() - 0.5) * 30 }); }
      if (v < at - 0.04) fired.delete(k);
    });

    // back up out of the flood: the flood's ink washes away so the list is readable again
    if (v > 0.1) flooded = true;
    if (flooded && v < 0.03) { flooded = false; rinse = 1.2; drops.length = 0; }
    if (rinse > 0) {
      rinse -= dt;
      pass('clear', dye.b, (u) => { u.uTexture.value = dye.a.texture; u.value.value = Math.exp(-dt * 5); u.texel.value.set(1 / dyeW, 1 / dyeH); });
      dye.swap();
    }
    for (let i = drops.length - 1; i >= 0; i--) {
      const d = drops[i], age = (t - d.t0) / DROP_T;
      if (age > 1) { drops.splice(i, 1); continue; }
      // a falling drop: strong and narrow at first, then a softer push as the plume opens
      const f = 1 - age;
      splat(d.x, d.y - age * 0.05, d.vx, -(380 + 260 * f) * d.push,
        (0.9 + 0.6 * f) * h * 60 * 0.22 * d.ink, 0.0011 * d.r * (0.7 + age));
    }
    // a slow drift in the water so the ink never sits still
    idleT += dt;
    if (idleT > 0.6) { idleT = 0; splat(0.2 + Math.random() * 0.6, 0.1 + Math.random() * 0.7, (Math.random() - 0.5) * 60, (Math.random() - 0.5) * 40, 0, 0.02); }
    if (ptr.moved) {
      ptr.moved = false;
      const dx = (ptr.x - ptr.px) * aspect, dy = ptr.y - ptr.py;
      if (Math.abs(dx) + Math.abs(dy) > 0.0005) splat(ptr.x, ptr.y, dx * 5000, dy * 5000, 0, 0.0015);
    }
    step(h);
    renderer.setRenderTarget(null);

    showMat.uniforms.uDye.value = dye.a.texture;
    showMat.uniforms.texel.value.set(1 / dyeW, 1 / dyeH);
    showMat.uniforms.uFill.value = smooth(seg(v, 0.55, 0.96));
    showMat.uniforms.uFade.value = fade;
    return true;
  }

  addEventListener('resize', () => { if (active) alloc(); });
  return { layer, update };
}
