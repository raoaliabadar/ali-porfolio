import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { buildCalculator, CASM } from './objects.js';
import { buildLaptop } from './laptop.js';
import { Calculator } from './calc.js';
import { initUI } from './ui.js';
import { LITE } from './lite.js';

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
const laptop = buildLaptop();
const lapPivot = new THREE.Group(); // pivot at visual centre of the laptop
laptop.group.position.set(0, -0.05, -0.2);
lapPivot.add(laptop.group);
scene.add(lapPivot);

const calc3d = buildCalculator();
const calcPivot = new THREE.Group();
calcPivot.add(calc3d.group);
scene.add(calcPivot);

// ---------------- poses (desktop: x, y, ds · mobile: mx, my, ms) ----------------
// hero / steps / kit positions and scales are fitted to the layout in layoutPoses()
const P = {
  kit: { x: 0, y: 0, z: 0.4, rx: 0.1, ry: 0, rz: 0, ds: 1, mx: 0, my: 0.95, ms: 0.62 },
  hero: { x: 0, y: 0, z: 0, rx: 0.36, ry: -0.5, rz: 0, lid: 0.92, ds: 1, mx: 0, my: 0.75, ms: 0.6 },
  up: { x: 2.2, y: 6.5, z: -1, rx: 0.22, ry: -0.85, rz: 0.08, lid: 0.9, ds: 1, mx: 0, my: 7, ms: 0.62 },
  // where the laptop comes in from for the steps section (set in layoutPoses: from above on desktop, from the side on phones)
  enter: { x: 2.2, y: 6.5, z: -2, rx: -0.3, ry: -1.2, rz: 0.2, lid: 0.9, ds: 1, mx: -4.6, my: -2.2, ms: 0.55 },
  steps: { x: 1.95, y: -0.7, z: 0.9, rx: 0.3, ry: -0.42, rz: 0, lid: 1, ds: 1, mx: 0, my: -2.2, ms: 0.55 },
  // end of the steps pin: laptop faces the viewer, the view pushes in until its screen fills most of the window,
  // then dives through it (the screen covers the whole window)
  focus: { x: 0, y: 0, z: 0, rx: 0.16, ry: 0, rz: 0, lid: 0.92, ds: 1, mx: 0, my: 0, ms: 0.5 },
  screenFill: { x: 0, y: 0, z: 0, rx: 0.16, ry: 0, rz: 0, lid: 0.92, ds: 2, mx: 0, my: 0, ms: 1 },
  dive: { x: 0, y: 0, z: 0, rx: 0.16, ry: 0, rz: 0, lid: 0.92, ds: 3, mx: 0, my: 0, ms: 2 },
  cBelow: { x: 2.4, y: -6.5, z: 1, rx: 1.6, ry: -0.8, rz: 0.3, ds: 1, mx: 0, my: -6.5, ms: 0.7 },
  cOn: { x: 2.2, y: -0.15, z: 1.2, rx: 1.15, ry: -0.28, rz: 0.08, ds: 1, mx: 0, my: -1.25, ms: 0.66 },
  cAbove: { x: 2.4, y: 6.5, z: 0, rx: 0.4, ry: 0.6, rz: -0.2, ds: 1, mx: 0, my: 6.5, ms: 0.7 },
};

function apply(obj, s, mob, extraY = 0) {
  obj.position.set(mob ? s.mx : s.x, (mob ? s.my : s.y) + extraY, s.z);
  obj.rotation.set(s.rx, s.ry, s.rz);
  obj.scale.setScalar(mob ? s.ms : s.ds);
}

// ---------------- fitting the laptop into a free area of the layout ----------------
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
// the finished laptop, lid open at s.lid
function fitLaptop(s, band, mob, maxScale) {
  laptop.assemble(1);
  laptop.lidPivot.rotation.x = -s.lid * 1.88;
  fitPose(lapPivot, laptop.fitMeshes, s, band, mob, maxScale);
}
// the laptop's screen alone fills the band (used to push into the screen)
function fitScreen(s, band, mob, maxScale, cover = false) {
  laptop.assemble(1);
  laptop.lidPivot.rotation.x = -s.lid * 1.88;
  fitPose(lapPivot, [laptop.screenMesh], s, band, mob, maxScale, cover);
}
// the name spelled in keys (assembly at 0) fills the band
function fitKit(band, mob, maxScale) {
  laptop.assemble(0, 0, 0);
  laptop.lidPivot.rotation.x = 0;
  fitPose(lapPivot, laptop.kitMeshes, P.kit, band, mob, maxScale);
}
function layoutDive(vw, vh, mob) {
  fitLaptop(P.focus, { x0: vw * (mob ? 0.06 : 0.22), x1: vw * (mob ? 0.94 : 0.78), y0: vh * 0.2, y1: vh * 0.8 }, mob, mob ? 0.8 : 1.4);
  // push in until the screen is most of the window, with the laptop's frame still in view
  fitScreen(P.screenFill, mob ? { x0: vw * 0.04, x1: vw * 0.96, y0: vh * 0.18, y1: vh * 0.7 } : { x0: vw * 0.17, x1: vw * 0.83, y0: vh * 0.12, y1: vh * 0.78 }, mob, 60);
  // through the glass: the screen covers the window with room to spare
  const os = mob ? 0.05 : 0.02;
  fitScreen(P.dive, { x0: -vw * os, x1: vw * (1 + os), y0: -vh * os, y1: vh * (1 + os) }, mob, 200, true);
}
const rel = (el, sec) => { const a = el.getBoundingClientRect(), b = sec.getBoundingClientRect(); return { top: a.top - b.top, bottom: a.bottom - b.top, left: a.left, right: a.right }; };
function layoutPoses() {
  const vw = innerWidth, vh = innerHeight, mob = vw < 860;
  camera.aspect = vw / vh; camera.updateProjectionMatrix();
  camera.position.set(0, 0, 10); camera.lookAt(0, 0, 0); camera.updateMatrixWorld();
  const hero = document.getElementById('hero'), steps = document.getElementById('steps');
  const nav = 74;
  if (!mob) {
    // hero: right of the photo + intro column, where the keys spell the name
    const kn = rel(hero.querySelector('.kname'), hero), side = rel(hero.querySelector('.hero-side'), hero);
    const heroBand = { x0: side.right + 40, x1: kn.right, y0: nav + 16, y1: vh * 0.86 };
    fitLaptop(P.hero, heroBand, false, 1.35);
    // steps: right of the list, fully on screen
    const list = rel(steps.querySelector('.steps-list'), steps);
    fitLaptop(P.steps, { x0: list.right + 40, x1: vw - vw * 0.04, y0: nav + 20, y1: vh - 40 }, false, 1.3);
    fitKit({ x0: kn.left, x1: kn.right, y0: kn.top, y1: kn.bottom }, false, 9);
    P.up.x = P.steps.x; P.up.ds = P.hero.ds;
    Object.assign(P.enter, P.up);
    layoutDive(vw, vh, false);
  } else {
    const badge = rel(hero.querySelector('.hero-photo'), hero); // the photo card is the first thing under the name on phones
    const heroBand = { x0: vw * 0.05, x1: vw * 0.95, y0: 66, y1: badge.top - 18 };
    fitLaptop(P.hero, heroBand, true, 0.75);
    const list = rel(steps.querySelector('.steps-list'), steps);
    fitLaptop(P.steps, { x0: vw * 0.04, x1: vw * 0.96, y0: list.bottom + 28, y1: vh - 18 }, true, 0.7);
    const knm = rel(hero.querySelector('.kname'), hero);
    fitKit({ x0: knm.left, x1: knm.right, y0: knm.top, y1: knm.bottom }, true, 9);
    P.up.ms = P.hero.ms;
    // phones: slide in from the left at the laptop's own height, never across text
    const wppS = (2 * Math.tan((FOV * Math.PI) / 360) * (10 - P.steps.z)) / vh;
    Object.assign(P.enter, { mx: -4.6, my: P.steps.my - vh * 0.14 * wppS, ms: P.steps.ms, z: P.steps.z, rx: P.steps.rx, ry: P.steps.ry + 0.5, rz: 0, lid: 1 });
    // calculator: below the text, fully on screen; leaves to the right
    const calcSec = document.getElementById('calc');
    const ctext = rel(calcSec.querySelector('.calc-text'), calcSec);
    fitPose(calcPivot, [calc3d.inner.children[0]], P.cOn, { x0: vw * 0.1, x1: vw * 0.9, y0: ctext.bottom + 30, y1: vh - 24 }, true, 0.7);
    Object.assign(P.cAbove, { mx: 4.6, my: P.cOn.my, ms: P.cOn.ms });
    layoutDive(vw, vh, true);
  }
}

// ---------------- screen modes ----------------
let screenMode = 'dash', modeStart = 0;
const clock = new THREE.Clock();
const setMode = (m) => { if (m !== screenMode) { screenMode = m; modeStart = clock.getElapsedTime(); } };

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
const isUI = (el) => el.closest && el.closest('a,button,input,label,textarea,.nav,.me-card,.cv-gen');
function setHover(e) {
  if (hovered === e) return;
  if (hovered) gsap.to(hovered.mat, { emissiveIntensity: 0, duration: 0.2 });
  hovered = e;
  document.body.classList.toggle('hover-key', !!e);
  if (e) gsap.to(e.mat, { emissiveIntensity: 0.25, duration: 0.2 });
}
// pointer over the page (NDC), for the name spelled in keys; off when it leaves the window
const namePtr = new THREE.Vector2();
let namePtrOn = false;
document.addEventListener('pointerleave', () => { namePtrOn = false; });
window.addEventListener('pointermove', (e) => {
  namePtr.set((e.clientX / window.innerWidth) * 2 - 1, -(e.clientY / window.innerHeight) * 2 + 1); namePtrOn = true;
  mouse.x = e.clientX / window.innerWidth - 0.5; mouse.y = e.clientY / window.innerHeight - 0.5;
  setHover(isUI(e.target) ? null : pick(e));
});
window.addEventListener('pointerdown', (e) => { if (!isUI(e.target)) { const en = pick(e); if (en) pressKey(en.key); } });
const keyMap = { '/': '÷', '*': '×', x: '×', '-': '−', '+': '+', Enter: '=', '=': '=', Escape: 'C', c: 'C', '%': '%', '.': '.', Backspace: 'DEL' };
const meCard = document.getElementById('meCard'), cvGen = document.getElementById('cvGen');
window.addEventListener('keydown', (e) => {
  if (meCard.open || cvGen.open) return; // typing inside a dialog must not reach the name or the calculator
  if (asm.v < 0.04 && e.key.length === 1) laptop.pokeKey(e.key.toUpperCase()); // the name: that letter's key pops out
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
  pressKey, setMode,
});
layoutPoses();
const L = { ...P.hero };
const C = { ...P.cBelow };

// function-based values, so poses follow layoutPoses() after a resize
const pose = (from, to, trigger, start, end, target) => {
  const fn = (o) => Object.fromEntries(Object.keys(o).map((k) => [k, () => o[k]]));
  return gsap.fromTo(target, fn(from), {
    ...fn(to), ease: 'none', immediateRender: false,
    scrollTrigger: { trigger, start, end, scrub: 1, invalidateOnRefresh: true },
  });
};
const heroOut = pose(P.hero, P.up, '#unify', 'top bottom', 'top top', L);
// phones: start once the text is nearly in place, rising with it, so the laptop never crosses it
pose(P.enter, P.steps, '#steps', () => (isMobile() ? 'top 14%' : 'top bottom'), 'top top', L);
pose(P.cBelow, P.cOn, '#calc', 'top bottom', 'top top', C);
pose(P.cOn, P.cAbove, '#numbers', 'top 90%', 'top 10%', C);
ScrollTrigger.addEventListener('refreshInit', layoutPoses);
ScrollTrigger.refresh();

// compile every shader now, with every part shown, so none compiles mid-scroll (that was a visible stall on phones)
laptop.assemble(1); calc3d.assemble(1, 0, 1);
renderer.compile(scene, camera);

window.addEventListener('resize', () => {
  viewW = window.innerWidth;
  camera.aspect = window.innerWidth / window.innerHeight; camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

// ---------------- loop ----------------
// assembly progress follows the pins; smoothed here, and snapped on the first frame so a refresh mid-page is correct
const asm = { v: -1 }, dive = { v: -1 };
const W = {};
let zoomAmt = 0;
// past this point the Toolkit section's top has reached the top of the window (no layout read per frame)
const skillsTop = ScrollTrigger.create({ trigger: '#skills', start: 'top top', end: 'top top-=1' });
const V = {};
const VK = ['x', 'y', 'z', 'rx', 'ry', 'rz', 'ds', 'mx', 'my', 'ms'];
const ease = (k) => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2);
const follow = (o, target, dt) => {
  o.v = o.v < 0 ? target : o.v + (target - o.v) * Math.min(1, dt * 5);
  if (Math.abs(target - o.v) < 1e-4) o.v = target;
};
const seg = (a, s, e) => Math.min(1, Math.max(0, (a - s) / (e - s)));
let screenLit = false, lastScreen = 0, bootAt = 0, lastT = 0, powered = false, drawn = true, heroDone = false;
const BOOT_DONE = 4;
document.addEventListener('click', (e) => { if (e.target.closest && e.target.closest('[data-goto]')) heroDone = true; }, true); // nav jumps are never held
// each redraw re-uploads the 1280×832 screen texture; phones redraw it less often
const SCREEN_FPS = LITE ? 20 : 30;
function tick() {
  const t = clock.getElapsedTime();
  const mob = isMobile();
  const dt = Math.min(0.1, t - lastT); lastT = t;
  mouse.sx += (mouse.x - mouse.sx) * 0.06; mouse.sy += (mouse.y - mouse.sy) * 0.06;

  const calm = 1 - zoomAmt; // no mouse parallax while the laptop screen fills the window
  camera.position.set(mouse.sx * 0.5 * calm, -mouse.sy * 0.35 * calm, 10);
  camera.lookAt(0, 0, 0);

  // laptop: keys spell the name, then build the laptop, then gentle float + mouse tilt + intro rise
  follow(asm, heroPin.progress, dt);
  if (namePtrOn && asm.v < 0.3) { raycaster.setFromCamera(namePtr, camera); laptop.setPointer(raycaster.ray); } else laptop.setPointer(null);
  const open = laptop.assemble(asm.v, t, intro.v);
  let lp = heroOut.scrollTrigger.progress > 0 ? L : P.hero; // until the hero leaves, use the live fitted pose
  // end of the steps pin: the laptop moves to the centre, the view pushes in until the screen fills the window,
  // then dives through it: the screen covers everything and fades to cream, which becomes the next page
  // (driven from the pin's progress: start/end offsets inside a pinned trigger get shifted by the pin)
  follow(dive, seg(stepsPin.progress, 0.55, 1), dt);
  zoomAmt = 0;
  if (dive.v > 0) {
    const mt = ease(seg(dive.v, 0.03, 0.2)), zt = ease(seg(dive.v, 0.16, 0.42)), dz = ease(seg(dive.v, 0.42, 0.74));
    VK.forEach((k) => { W[k] = lp[k] + (P.focus[k] - lp[k]) * mt + (P.screenFill[k] - P.focus[k]) * zt + (P.dive[k] - P.screenFill[k]) * dz; });
    zoomAmt = Math.max(zt, dz);
    W.lid = lp.lid + (P.focus.lid - lp.lid) * mt;
    lp = W;
  }
  const e = ease(Math.min(1, asm.v / 0.9));
  VK.forEach((k) => { V[k] = P.kit[k] + (lp[k] - P.kit[k]) * e; });
  // after the dive the screen (showing the Toolkit) fills the window until the real Toolkit section has slid up over it
  // (keyed to the pin itself: the smoothed dive.v could stop just short of 1 on slow phones and leave the laptop showing)
  lapPivot.visible = !(stepsPin.progress >= 1 && dive.v > 0.97 && skillsTop.progress > 0);
  apply(lapPivot, V, mob, (Math.sin(t * 1.1) * 0.04 - intro.v * 0.8) * (1 - zoomAmt));
  lapPivot.rotation.y += (mouse.sx * 0.2 + intro.v * 0.3) * (1 - zoomAmt);
  lapPivot.rotation.x += mouse.sy * 0.1 * (1 - zoomAmt);
  // the name tilts further with the mouse, so the depth of the key blocks shows
  lapPivot.rotation.y += mouse.sx * 0.35 * (1 - e); lapPivot.rotation.x += mouse.sy * 0.3 * (1 - e);
  laptop.lidPivot.rotation.x = -lp.lid * 1.88 * open;
  lapPivot.updateMatrixWorld(true);
  // inside the screen the next section (Toolkit) opens and builds itself while the view dives in
  // (starts as the view pushes in, so the spreadsheet tunnel is already running when the screen fills the window)
  laptop.screen.setPortal(seg(dive.v, 0.2, 0.74), mob);
  // the screen powers on (and boots) once the lid is mostly open; skip drawing while off screen
  const on = open > 0.97 && intro.v < 0.6;
  if (on && !powered) bootAt = heroPin.progress < 1 ? t : t - 9; // the boot screen only plays in the hero
  powered = on;
  // the page waits at the end of the hero until the laptop is built and its boot screen has played out
  // (boot = 3.3 s + 0.6 s slide away, see textures.js); after that, or after a nav link, scrolling is free for good
  if (!heroDone) {
    if (on && t - bootAt > BOOT_DONE) heroDone = true;
    else {
      const lim = heroPin.end - 2, ln = window.__lenis;
      if (ln && ln.scroll > lim) ln.scrollTo(lim, { immediate: true, force: true });
    }
  }
  laptop.setBacklight(on ? Math.min(1, Math.max(0, (t - bootAt - 0.4) / 1.2)) : 0);
  const lapOnScreen = lapPivot.visible && Math.abs(mob ? V.my : V.y) < 9;
  if ((open > 0.02 || on !== screenLit) && lapOnScreen && t - lastScreen > 1 / SCREEN_FPS) {
    screenLit = on;
    laptop.screen.draw(t, on, t - bootAt, screenMode, t - modeStart);
    lastScreen = t;
  }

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
  const show = lapOnScreen || Math.abs(mob ? C.my : C.y) < 6;
  if (show || drawn) renderer.render(scene, camera);
  drawn = show;
  requestAnimationFrame(tick);
}
tick();
window.__portfolio = { L, C, P, asm, cAsm, dive, calc, pins: { hero: heroPin, steps: stepsPin, calc: calcPin } };
