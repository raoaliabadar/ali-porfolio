import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { buildCalculator, CASM } from './objects.js';
import { buildGlobe, HOME } from './globe.js';
import { Calculator } from './calc.js';
import { initUI } from './ui.js';
import { LITE } from './lite.js';
import { buildFolder } from './folder.js';
import { PH, CREAM } from './phases.js';

gsap.registerPlugin(ScrollTrigger);
gsap.ticker.lagSmoothing(0);

// ---------------- renderer / scene ----------------
const canvas = document.getElementById('webgl');
// the width is cached: reading innerWidth every frame after GSAP has written styles forces a layout
let viewW = window.innerWidth;
const isMobile = () => viewW < 860;
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
// phones: a lower pixel ratio is the biggest single saving on the GPU, and hard to see at 3x screens
renderer.setPixelRatio(Math.min(window.devicePixelRatio, LITE ? 1.3 : 2));
renderer.debug.checkShaderErrors = false; // built-in shaders only; the check stalls each first compile
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setClearColor(0x000000, 0);
renderer.toneMapping = THREE.NeutralToneMapping;
renderer.localClippingEnabled = true; // the calculator body is "scanned" in with a clipping plane

const scene = new THREE.Scene();
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.03).texture;
scene.environmentIntensity = 0.9;
scene.add(new THREE.HemisphereLight(0xffffff, 0xe9e1d3, 0.75));
const key = new THREE.DirectionalLight(0xffffff, 1.8); key.position.set(-4, 8, 8); scene.add(key);
const rim = new THREE.DirectionalLight(0xf3ece0, 0.8); rim.position.set(6, 2, -4); scene.add(rim);

const FOV = 32;
const camera = new THREE.PerspectiveCamera(FOV, window.innerWidth / window.innerHeight, 0.1, 100);
camera.position.set(0, 0, 10);

// ---------------- objects ----------------
// the hero globe (src/globe.js): placed over the .globe-box element by layoutPoses()
const globe = buildGlobe();
scene.add(globe.group);
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
globe.setStill(reduced);

const folder = buildFolder();
scene.add(folder.group);
const stepsEl = document.getElementById('steps');
const creamCol = new THREE.Color(CREAM);
let stepsDone = false;

const calc3d = buildCalculator();
const calcPivot = new THREE.Group();
calcPivot.add(calc3d.group);
scene.add(calcPivot);

// ---------------- poses (desktop: x, y, ds · mobile: mx, my, ms) ----------------
// hero / steps / kit positions and scales are fitted to the layout in layoutPoses()
const P = {
  // the globe: fitted over .globe-box (layoutPoses); it rises away as the next section comes up
  globe: { x: 2, y: 0, z: 0, rx: 0, ry: 0, rz: 0, ds: 1, mx: 0, my: 1, ms: 1 },
  gUp: { x: 2, y: 7, z: -1, rx: 0, ry: 0, rz: 0, ds: 1, mx: 0, my: 7, ms: 1 },
  cBelow: { x: 2.4, y: -6.5, z: 1, rx: 1.6, ry: -0.8, rz: 0.3, ds: 1, mx: 0, my: -6.5, ms: 0.7 },
  cOn: { x: 2.2, y: -0.15, z: 1.2, rx: 1.15, ry: -0.28, rz: 0.08, ds: 1, mx: 0, my: -1.25, ms: 0.66 },
  cAbove: { x: 2.4, y: 6.5, z: 0, rx: 0.4, ry: 0.6, rz: -0.2, ds: 1, mx: 0, my: 6.5, ms: 0.7 },
};

function apply(obj, s, mob, extraY = 0) {
  obj.position.set(mob ? s.mx : s.x, (mob ? s.my : s.y) + extraY, s.z);
  obj.rotation.set(s.rx, s.ry, s.rz);
  obj.scale.setScalar(mob ? s.ms : s.ds);
}

// ---------------- fitting 3D objects into a free area of the layout ----------------
const box = new THREE.Box3(), v3 = new THREE.Vector3();
// on-screen rectangle (px) of the meshes: each mesh's own box corners, projected
function screenRect(objects) {
  const r = { x0: 1e9, y0: 1e9, x1: -1e9, y1: -1e9 };
  objects.forEach((o) => o.traverse((m) => {
    if (!m.isMesh) return;
    if (!m.geometry.boundingBox) m.geometry.computeBoundingBox();
    box.copy(m.geometry.boundingBox);
    for (let i = 0; i < 8; i++) {
      v3.set(i & 1 ? box.max.x : box.min.x, i & 2 ? box.max.y : box.min.y, i & 4 ? box.max.z : box.min.z)
        .applyMatrix4(m.matrixWorld).project(camera);
      const px = (v3.x + 1) / 2 * innerWidth, py = (1 - v3.y) / 2 * innerHeight;
      r.x0 = Math.min(r.x0, px); r.x1 = Math.max(r.x1, px); r.y0 = Math.min(r.y0, py); r.y1 = Math.max(r.y1, py);
    }
  }));
  return r;
}
// place pose `s` of `pivot` so `meshes` fill `band` (px) without leaving it
function fitPose(pivot, meshes, s, band, mob, maxScale, cover = false) {
  const kx = mob ? 'mx' : 'x', ky = mob ? 'my' : 'y', ks = mob ? 'ms' : 'ds';
  const wpp = (2 * Math.tan((FOV * Math.PI) / 360) * (10 - s.z)) / innerHeight; // world units per px at the pose depth
  const bx = (band.x0 + band.x1) / 2, by = (band.y0 + band.y1) / 2;
  s[kx] = 0; s[ky] = 0; s[ks] = 1;
  const measure = () => { apply(pivot, s, mob); pivot.updateMatrixWorld(true); return screenRect(meshes); };
  // perspective makes size and position interact, so refine scale and centre a few times
  for (let pass = 0; pass < 4; pass++) {
    let r = measure();
    const rx = (band.x1 - band.x0) / (r.x1 - r.x0), ry = (band.y1 - band.y0) / (r.y1 - r.y0);
    s[ks] = Math.min(maxScale, s[ks] * (cover ? Math.max(rx, ry) * 1.02 : Math.min(rx, ry) * 0.98));
    r = measure();
    s[kx] += (bx - (r.x0 + r.x1) / 2) * wpp;
    s[ky] -= (by - (r.y0 + r.y1) / 2) * wpp;
  }
}
const rel = (el, sec) => { const a = el.getBoundingClientRect(), b = sec.getBoundingClientRect(); return { top: a.top - b.top, bottom: a.bottom - b.top, left: a.left, right: a.right }; };
function layoutPoses() {
  const vw = innerWidth, vh = innerHeight, mob = vw < 860;
  camera.aspect = vw / vh; camera.updateProjectionMatrix();
  camera.position.set(0, 0, 10); camera.lookAt(0, 0, 0); camera.updateMatrixWorld();
  // the globe: centred on .globe-box, its radius a little inside the box (z = 0, so px -> world is linear)
  const gb = document.querySelector('.globe-box').getBoundingClientRect();
  const hero = document.getElementById('hero').getBoundingClientRect();
  const wpp = (2 * Math.tan((FOV * Math.PI) / 360) * 10) / vh;
  const cx = gb.left + gb.width / 2, cy = gb.top - hero.top + gb.height / 2, rpx = (Math.min(gb.width, gb.height) / 2) * 0.86;
  const gx = (cx - vw / 2) * wpp, gy = -(cy - vh / 2) * wpp, gs = rpx * wpp;
  Object.assign(P.globe, mob ? { mx: gx, my: gy, ms: gs } : { x: gx, y: gy, ds: gs });
  Object.assign(P.gUp, mob ? { mx: gx, my: gy + vh * wpp, ms: gs } : { x: gx, y: gy + vh * wpp * 0.9, ds: gs * 0.9 });
  globeRpx = rpx;
  if (mob) {
    // calculator: below the text, fully on screen; leaves to the right
    const calcSec = document.getElementById('calc');
    const ctext = rel(calcSec.querySelector('.calc-text'), calcSec);
    fitPose(calcPivot, [calc3d.inner.children[0]], P.cOn, { x0: vw * 0.1, x1: vw * 0.9, y0: ctext.bottom + 30, y1: vh - 24 }, true, 0.7);
    Object.assign(P.cAbove, { mx: 4.6, my: P.cOn.my, ms: P.cOn.ms });
  }
}

const clock = new THREE.Clock();
let globeRpx = 200;

// ---------------- calculator ----------------
let lcdState = 'off', lastLCD = ['', '0.'];
const calc = new Calculator((expr, val) => { lastLCD = [expr, val]; if (lcdState === 'on') calc3d.lcd.draw(expr, val); });
calc3d.lcd.draw('', '');
const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2();
const mouse = { x: 0, y: 0, sx: 0, sy: 0 };
let hovered = null, audioCtx;
function click() {
  try {
    audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
    const o = audioCtx.createOscillator(), g = audioCtx.createGain();
    o.type = 'square'; o.frequency.value = 2400;
    g.gain.setValueAtTime(0.025, audioCtx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.0001, audioCtx.currentTime + 0.03);
    o.connect(g).connect(audioCtx.destination); o.start(); o.stop(audioCtx.currentTime + 0.04);
  } catch (e) { /* ignore */ }
}
// a short dot-matrix buzz while the tape prints
function printSound() {
  try {
    audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
    const n = audioCtx.sampleRate * 0.35, buf = audioCtx.createBuffer(1, n, audioCtx.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (Math.sin(i / 90) > 0 ? 1 : 0.25) * (1 - i / n);
    const src = audioCtx.createBufferSource(), g = audioCtx.createGain(), f = audioCtx.createBiquadFilter();
    f.type = 'bandpass'; f.frequency.value = 3200; g.gain.value = 0.05;
    src.buffer = buf; src.connect(f).connect(g).connect(audioCtx.destination); src.start();
  } catch (e) { /* ignore */ }
}
// prints the finished sum on the paper tape
let lastPrinted = '';
function printTape(silent) {
  // the scroll demo can replay the same sum; print it once
  if (!calc.expr.endsWith('=') || (silent && calc.expr === lastPrinted)) return;
  lastPrinted = calc.expr;
  calc3d.tape.print(calc.expr, lastLCD[1]);
  if (!silent) printSound();
}
function pressKey(k, silent = false) {
  const e = calc3d.buttons.find((b) => b.key === k || (k === 'DEL' && b.key === '►'));
  if (e) {
    gsap.killTweensOf(e.group.position);
    gsap.timeline().to(e.group.position, { y: e.baseY - 0.04, duration: 0.05 }).to(e.group.position, { y: e.baseY, duration: 0.22, ease: 'back.out(3)' });
  }
  if (!silent) click();
  calc.press(k);
  if (k === '=') printTape(silent);
}
const cAsm = { v: -1 };
const calcVisible = () => Math.abs(C.y - P.cOn.y) < 1.5 && cAsm.v > 0.84;
function pick(ev) {
  if (!calcVisible()) return null;
  pointer.set((ev.clientX / window.innerWidth) * 2 - 1, -(ev.clientY / window.innerHeight) * 2 + 1);
  raycaster.setFromCamera(pointer, camera);
  const hit = raycaster.intersectObjects(calc3d.pickables, false)[0];
  return hit ? hit.object.userData.entry : null;
}
const isUI = (el) => el.closest && el.closest('a,button,input,label,textarea,.nav,.cv-gen');
function setHover(e) {
  if (hovered === e) return;
  if (hovered) gsap.to(hovered.mat, { emissiveIntensity: 0, duration: 0.2 });
  hovered = e;
  document.body.classList.toggle('hover-key', !!e);
  if (e) gsap.to(e.mat, { emissiveIntensity: 0.25, duration: 0.2 });
}
// the globe can be spun by dragging it with a mouse (not on touch: there a drag is the page scroll)
const drag = { on: false, x: 0, off: 0, vel: 0 };
window.addEventListener('pointerup', () => { drag.on = false; document.body.classList.remove('grabbing'); });
window.addEventListener('pointermove', (e) => {
  if (drag.on) { const dx = e.clientX - drag.x; drag.x = e.clientX; drag.vel = dx * 0.006; drag.off += drag.vel; }
  mouse.x = e.clientX / window.innerWidth - 0.5; mouse.y = e.clientY / window.innerHeight - 0.5;
  setHover(isUI(e.target) ? null : pick(e));
});
window.addEventListener('pointerdown', (e) => {
  if (isUI(e.target)) return;
  const en = pick(e); if (en) { pressKey(en.key); return; }
  if (e.pointerType === 'mouse' && globe.group.visible && e.target.closest && e.target.closest('#hero')) { drag.on = true; drag.x = e.clientX; drag.vel = 0; document.body.classList.add('grabbing'); }
});
const keyMap = { '/': '÷', '*': '×', x: '×', '-': '−', '+': '+', Enter: '=', '=': '=', Escape: 'C', c: 'C', '%': '%', '.': '.', Backspace: 'DEL' };
const cvGen = document.getElementById('cvGen');
window.addEventListener('keydown', (e) => {
  if (cvGen.open) return; // typing inside a dialog must not reach the name or the calculator
  if (e.target.closest && e.target.closest('input, textarea, select')) return; // nor typing in a form field
  if (!calcVisible()) return;
  const k = /^[0-9]$/.test(e.key) ? e.key : keyMap[e.key];
  if (!k) return;
  e.preventDefault(); pressKey(k);
});

// the sum typed on the calculator as the section is scrolled (same one as the first demo chip)
const DEMO = ['C', '1', '2', '5', '0', '0', '0', '×', '1', '8', '%', '='];
let demoStage = -1;
function demoTo(n) {
  if (n === demoStage) return;
  if (n === demoStage + 1 && n > 0) pressKey(DEMO[n - 1], true);
  else { calc.reset(); DEMO.slice(0, n).forEach((k) => calc.press(k)); if (n === DEMO.length) printTape(true); }
  demoStage = n;
}

// ---------------- UI (creates pins first), then 3D scroll poses ----------------
const intro = { v: 1 };
const { heroPin, stepsPin, calcPin } = initUI({
  onReady: () => gsap.to(intro, { v: 0, duration: 2.2, ease: 'power3.out' }),
  pressKey, setMode: () => {},
});
layoutPoses();
const G = { ...P.globe };
const C = { ...P.cBelow };

// function-based values, so poses follow layoutPoses() after a resize
const pose = (from, to, trigger, start, end, target) => {
  const fn = (o) => Object.fromEntries(Object.keys(o).map((k) => [k, () => o[k]]));
  return gsap.fromTo(target, fn(from), {
    ...fn(to), ease: 'none', immediateRender: false,
    scrollTrigger: { trigger, start, end, scrub: 1, invalidateOnRefresh: true },
  });
};
const heroOut = pose(P.globe, P.gUp, '#unify', 'top bottom', 'top top', G);
pose(P.cBelow, P.cOn, '#calc', 'top bottom', 'top top', C);
pose(P.cOn, P.cAbove, '#numbers', 'top 90%', 'top 10%', C);
ScrollTrigger.addEventListener('refreshInit', layoutPoses);
ScrollTrigger.refresh();

// compile every shader now, with every part shown, so none compiles mid-scroll (that was a visible stall on phones)
calc3d.assemble(1, 0, 1);
renderer.compile(scene, camera);

window.addEventListener('resize', () => {
  viewW = window.innerWidth;
  camera.aspect = window.innerWidth / window.innerHeight; camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

// ---------------- loop ----------------
// pin progress, smoothed here and snapped on the first frame so a refresh mid-page is correct
// (asm: the hero pin, dive: the steps pin)
const asm = { v: -1 }, dive = { v: -1 };
const follow = (o, target, dt) => {
  o.v = o.v < 0 ? target : o.v + (target - o.v) * Math.min(1, dt * 5);
  if (Math.abs(target - o.v) < 1e-4) o.v = target;
};
const seg = (a, s, e) => Math.min(1, Math.max(0, (a - s) / (e - s)));
let lastT = 0, drawn = true;
// the HTML chips that ride on the globe: "Pakistan" on the home marker, and a short note where a payment lands
const chipHome = document.querySelector('.gchip.home');
const chipPool = [...document.querySelectorAll('.gchip.ev')];
const NOTES = ['Invoice sent ✓', 'Payment received ✓', 'Bank rec matched ✓', 'Report delivered ✓', 'Books closed ✓'];
const live = []; let noteN = 0;
const wp = new THREE.Vector3(), cp = new THREE.Vector3(), nrm = new THREE.Vector3();
// screen position of a point on the globe (local, radius 1), and whether it faces the viewer
function onScreen(local, out) {
  wp.copy(local).applyMatrix4(globe.spin.matrixWorld);
  nrm.copy(wp).sub(globe.group.position).normalize();
  cp.copy(camera.position).sub(wp).normalize();
  out.face = nrm.dot(cp);
  wp.project(camera);
  out.x = (wp.x + 1) / 2 * innerWidth; out.y = (1 - wp.y) / 2 * innerHeight;
  return out;
}
const sp = {};
const place = (el, p, a) => { el.style.transform = `translate(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px)`; el.style.opacity = a.toFixed(2); };
function tick() {
  const t = clock.getElapsedTime();
  const mob = isMobile();
  const dt = Math.min(0.1, t - lastT); lastT = t;
  mouse.sx += (mouse.x - mouse.sx) * 0.06; mouse.sy += (mouse.y - mouse.sy) * 0.06;

  camera.position.set(mouse.sx * 0.5, -mouse.sy * 0.35, 10);
  camera.lookAt(0, 0, 0);

  // the globe: swings gently round Pakistan (or is dragged), tilts with the mouse, turns to face Pakistan and comes a
  // little closer over the hero pin, then rises away as the next section comes up
  follow(asm, heroPin.progress, dt);
  follow(dive, stepsPin.progress, dt);
  const gOn = heroOut.scrollTrigger.progress < 1;
  globe.group.visible = gOn;
  const lp = heroOut.scrollTrigger.progress > 0 ? G : P.globe; // until the hero leaves, use the live fitted pose
  if (gOn) {
    if (!drag.on) { drag.vel *= 0.94; drag.off += drag.vel; }
    const swing = reduced ? 0 : Math.sin(t * 0.13) * 0.45;
    apply(globe.group, lp, mob, (reduced ? 0 : Math.sin(t * 0.9) * 0.03) - intro.v * 0.6);
    globe.group.scale.multiplyScalar(1 + 0.12 * asm.v - intro.v * 0.15);
    globe.spin.rotation.set(0.42 - 0.12 * asm.v + mouse.sy * 0.25, -THREE.MathUtils.degToRad(HOME.lon) + (0.3 + swing) * (1 - asm.v) + drag.off + mouse.sx * 0.4 + intro.v * 1.4, 0);
    globe.group.updateMatrixWorld(true);
    globe.setDotPx(globeRpx * (1 + 0.12 * asm.v), renderer.getPixelRatio());
    const landed = globe.update(t);
    // chips: the home label, and a note at each landing (two at most on screen)
    const fadeOut = 1 - Math.min(1, heroOut.scrollTrigger.progress * 3);
    const h = onScreen(globe.home, sp);
    place(chipHome, h, Math.max(0, Math.min(1, (h.face - 0.15) * 4)) * fadeOut * (1 - intro.v));
    landed.forEach((i) => { if (!reduced && globeRpx > 120) live.push({ i, born: t, el: chipPool[noteN % chipPool.length], text: NOTES[noteN++ % NOTES.length] }); });
    while (live.length > chipPool.length) live.shift();
    chipPool.forEach((el) => { if (!live.some((c) => c.el === el)) el.style.opacity = 0; });
    live.forEach((c) => {
      const age = t - c.born;
      const b = c.el.firstElementChild; if (b.textContent !== c.text) b.textContent = c.text;
      const q = onScreen(globe.ends[c.i], sp);
      const a = Math.min(1, age * 4) * Math.max(0, 1 - Math.max(0, age - 1.6) * 2) * Math.max(0, Math.min(1, (q.face - 0.1) * 4)) * fadeOut;
      place(c.el, q, a);
    });
    for (let k = live.length - 1; k >= 0; k--) if (t - live[k].born > 2.2) live.splice(k, 1);
  } else { chipHome.style.opacity = 0; chipPool.forEach((el) => { el.style.opacity = 0; }); }
  // the client folder (src/folder.js) after the list (keyed to the pin once it is over: the smoothed dive.v can
  // stop just short of 1 on slow phones)
  const done = stepsPin.progress >= 1 && dive.v > 0.97;
  folder.update(done ? 1 : dive.v, t, mob, viewW, window.innerHeight);
  // once the list has faded the canvas clears to the Toolkit cream behind the folder; when the pin is over the
  // section itself takes the cream and runs on into the Toolkit
  const creamA = done ? 0 : seg(dive.v, PH.stepsEnd, PH.folderIn[0]);
  renderer.setClearColor(creamA > 0 ? creamCol : 0x000000, creamA);
  const folderOn = folder.group.visible || creamA > 0;
  if (done !== stepsDone) { stepsDone = done; stepsEl.style.backgroundColor = done ? CREAM : ''; }
  // calculator: floating numbers → built → powered → a sum typed, all on the #calc pin
  follow(cAsm, calcPin.progress, dt);
  apply(calcPivot, C, mob, Math.sin(t * 1.3) * 0.04);
  calcPivot.rotation.y += mouse.sx * 0.2;
  calcPivot.updateMatrixWorld(true);
  if (Math.abs(mob ? C.my : C.y) < 6) { calc3d.assemble(cAsm.v, t, mob ? 0.7 : 1); calc3d.tape.feed(dt, t); }
  const pw = seg(cAsm.v, ...CASM.power);
  const state = pw <= 0 ? 'off' : pw < 0.55 ? 'test' : 'on';
  if (state !== lcdState) {
    lcdState = state;
    if (state === 'off') calc3d.lcd.draw('', '');
    else if (state === 'test') calc3d.lcd.draw('', '8.8.8.8.8.8.8.8.8.8.8.8.');
    else calc3d.lcd.draw(...lastLCD);
  }
  if (cAsm.v >= CASM.type[0] - 0.01 || demoStage > 0) {
    demoTo(Math.min(DEMO.length, Math.floor(seg(cAsm.v, ...CASM.type) * (DEMO.length + 0.999))));
  }

  // nothing 3D in view (Toolkit, work, numbers, contact): skip the GPU work, after one frame to clear the canvas
  const show = gOn || folderOn || Math.abs(mob ? C.my : C.y) < 6;
  if (show || drawn) renderer.render(scene, camera);
  drawn = show;
  requestAnimationFrame(tick);
}
tick();
window.__portfolio = { G, C, globe, P, asm, cAsm, dive, calc, pins: { hero: heroPin, steps: stepsPin, calc: calcPin } };
