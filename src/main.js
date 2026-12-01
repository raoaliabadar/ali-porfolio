import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { buildCalculator, makeCoin } from './objects.js';
import { buildLaptop } from './laptop.js';
import { Calculator } from './calc.js';
import { initUI } from './ui.js';

gsap.registerPlugin(ScrollTrigger);
gsap.ticker.lagSmoothing(0);

// ---------------- renderer / scene ----------------
const canvas = document.getElementById('webgl');
const isMobile = () => window.innerWidth < 860;
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, isMobile() ? 1.6 : 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setClearColor(0x000000, 0);
renderer.toneMapping = THREE.NeutralToneMapping;

const scene = new THREE.Scene();
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.03).texture;
scene.environmentIntensity = 0.9;
scene.add(new THREE.HemisphereLight(0xfff6ea, 0xd9c8b0, 0.7));
const key = new THREE.DirectionalLight(0xfff1de, 1.8); key.position.set(-4, 8, 8); scene.add(key);
const rim = new THREE.DirectionalLight(0xffd9b8, 0.8); rim.position.set(6, 2, -4); scene.add(rim);

const camera = new THREE.PerspectiveCamera(32, window.innerWidth / window.innerHeight, 0.1, 100);
camera.position.set(0, 0, 10);

// ---------------- objects ----------------
const laptop = buildLaptop();
const lapPivot = new THREE.Group(); // pivot at visual centre of the laptop
laptop.group.position.set(0, -0.05, -0.2);
lapPivot.add(laptop.group);
scene.add(lapPivot);

const calc3d = buildCalculator();
const calcPivot = new THREE.Group();
calc3d.group.position.set(0, 0, 0);
calcPivot.add(calc3d.group);
scene.add(calcPivot);

// floating coins (Jeton-style "brand discs")
const coins = [];
const coinGroup = new THREE.Group(); scene.add(coinGroup);
for (let i = 0; i < 16; i++) {
  const c = makeCoin();
  const a = (i / 16) * Math.PI * 2 + Math.random() * 0.3;
  const r = 1.9 + Math.random() * 1.2;
  c.userData = {
    base: new THREE.Vector3(Math.cos(a) * r * 1.05, Math.sin(a) * r * 0.55 + 0.2, -1.8 - Math.random() * 3),
    rot: new THREE.Vector3(Math.random() * 6, Math.random() * 6, Math.random() * 6),
    spin: 0.2 + Math.random() * 0.5, phase: Math.random() * 6, s: 0.8 + Math.random() * 0.7,
  };
  c.scale.setScalar(c.userData.s * 1.25);
  coinGroup.add(c); coins.push(c);
}

// ---------------- poses (desktop / mobile) ----------------
const P = {
  // start of the assembly: closer and more top-down, so the keyboard forming is easy to read
  kit: { x: 1.8, y: -0.35, z: 0.9, rx: 0.95, ry: -0.3, rz: 0.04, mx: 0, my: 0.95, ms: 0.62 },
  hero: { x: 2.15, y: -0.1, z: 0, rx: 0.36, ry: -0.62, rz: 0, lid: 0.92, mx: 0, my: 0.75, ms: 0.6 },
  up: { x: 2.6, y: 6.5, z: -2, rx: -0.3, ry: -1.2, rz: 0.2, lid: 0.9, mx: 0, my: 7, ms: 0.62 },
  steps: { x: 1.95, y: -0.7, z: 0.9, rx: 0.3, ry: -0.42, rz: 0, lid: 1, mx: 0, my: -2.2, ms: 0.55 },
  down: { x: 2.4, y: -7, z: 0, rx: 0.9, ry: 0.3, rz: 0, lid: 1, mx: 0, my: -7, ms: 0.6 },
  cBelow: { x: 2.4, y: -6.5, z: 1, rx: 1.6, ry: -0.8, rz: 0.3, mx: 0, my: -6.5, ms: 0.7 },
  cOn: { x: 2.2, y: -0.15, z: 1.2, rx: 1.15, ry: -0.28, rz: 0.08, mx: 0, my: -1.25, ms: 0.66 },
  cAbove: { x: 2.4, y: 6.5, z: 0, rx: 0.4, ry: 0.6, rz: -0.2, mx: 0, my: 6.5, ms: 0.7 },
};
const L = { ...P.hero };
const C = { ...P.cBelow };
const K = { spread: 1, alpha: 1 };

const pose = (from, to, trigger, start, end, target) => {
  gsap.fromTo(target, { ...from }, {
    ...to, ease: 'none', immediateRender: false,
    scrollTrigger: { trigger, start, end, scrub: 1 },
  });
};

// ---------------- screen modes ----------------
let screenMode = 'dash', modeStart = 0;
const clock = new THREE.Clock();
const setMode = (m) => { if (m !== screenMode) { screenMode = m; modeStart = clock.getElapsedTime(); } };

// ---------------- calculator ----------------
const calc = new Calculator((expr, val) => calc3d.lcd.draw(expr, val));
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
function pressKey(k) {
  const e = calc3d.buttons.find((b) => b.key === k || (k === 'DEL' && b.key === '►'));
  if (e) {
    gsap.killTweensOf(e.group.position);
    gsap.timeline().to(e.group.position, { y: e.baseY - 0.04, duration: 0.05 }).to(e.group.position, { y: e.baseY, duration: 0.22, ease: 'back.out(3)' });
  }
  click(); calc.press(k);
}
const calcVisible = () => Math.abs(C.y - P.cOn.y) < 1.5;
function pick(ev) {
  if (!calcVisible()) return null;
  pointer.set((ev.clientX / window.innerWidth) * 2 - 1, -(ev.clientY / window.innerHeight) * 2 + 1);
  raycaster.setFromCamera(pointer, camera);
  const hit = raycaster.intersectObjects(calc3d.pickables, false)[0];
  return hit ? hit.object.userData.entry : null;
}
const isUI = (el) => el.closest && el.closest('a,button,input,textarea,.nav');
function setHover(e) {
  if (hovered === e) return;
  if (hovered) gsap.to(hovered.mat, { emissiveIntensity: 0, duration: 0.2 });
  hovered = e;
  document.body.classList.toggle('hover-key', !!e);
  if (e) gsap.to(e.mat, { emissiveIntensity: 0.25, duration: 0.2 });
}
window.addEventListener('pointermove', (e) => {
  mouse.x = e.clientX / window.innerWidth - 0.5; mouse.y = e.clientY / window.innerHeight - 0.5;
  setHover(isUI(e.target) ? null : pick(e));
});
window.addEventListener('pointerdown', (e) => { if (!isUI(e.target)) { const en = pick(e); if (en) pressKey(en.key); } });
const keyMap = { '/': '÷', '*': '×', x: '×', '-': '−', '+': '+', Enter: '=', '=': '=', Escape: 'C', c: 'C', '%': '%', '.': '.', Backspace: 'DEL' };
window.addEventListener('keydown', (e) => {
  if (!calcVisible()) return;
  const k = /^[0-9]$/.test(e.key) ? e.key : keyMap[e.key];
  if (!k) return;
  e.preventDefault(); pressKey(k);
});

// ---------------- UI (creates pins first), then 3D scroll poses ----------------
const intro = { v: 1 };
const { heroPin } = initUI({
  onReady: () => gsap.to(intro, { v: 0, duration: 2.2, ease: 'power3.out' }),
  pressKey, setMode,
});
pose(P.hero, P.up, '#unify', 'top bottom', 'top top', L);
gsap.fromTo(K, { spread: 1, alpha: 1 }, { spread: 2.6, alpha: 0, ease: 'none', immediateRender: false, scrollTrigger: { trigger: '#unify', start: 'top bottom', end: 'top 20%', scrub: 1 } });
pose(P.up, P.steps, '#steps', 'top bottom', 'top top', L);
pose(P.steps, P.down, '#skills', 'top bottom', 'top 20%', L);
pose(P.cBelow, P.cOn, '#calc', 'top bottom', 'top top', C);
pose(P.cOn, P.cAbove, '#numbers', 'top 90%', 'top 10%', C);
ScrollTrigger.refresh();

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight; camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

// ---------------- loop ----------------
function apply(obj, s, mob, extraY = 0) {
  obj.position.set(mob ? s.mx : s.x, (mob ? s.my : s.y) + extraY, s.z);
  obj.rotation.set(s.rx, s.ry, s.rz);
  obj.scale.setScalar(mob ? s.ms : 1);
}
// assembly progress follows the hero pin; smoothed here, and snapped on the first frame so a refresh mid-page is correct
const asm = { v: -1 };
const V = {};
const VK = ['x', 'y', 'z', 'rx', 'ry', 'rz', 'mx', 'my', 'ms'];
const ease = (k) => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2);
let lastScreen = 0, bootAt = 0, lastT = 0, powered = false;
function tick() {
  const t = clock.getElapsedTime();
  const mob = isMobile();
  mouse.sx += (mouse.x - mouse.sx) * 0.06; mouse.sy += (mouse.y - mouse.sy) * 0.06;

  camera.position.set(mouse.sx * 0.5, -mouse.sy * 0.35, 10);
  camera.lookAt(0, 0, 0);

  // laptop: assemble from scattered keys, then gentle float + mouse tilt + intro rise
  const dt = Math.min(0.1, t - lastT); lastT = t;
  const target = heroPin.progress;
  asm.v = asm.v < 0 ? target : asm.v + (target - asm.v) * Math.min(1, dt * 5);
  if (Math.abs(target - asm.v) < 1e-4) asm.v = target;
  const open = laptop.assemble(asm.v, t, (mob ? 0.62 : 1) * (1 + intro.v * 0.8));
  const e = ease(Math.min(1, asm.v / 0.85));
  VK.forEach((k) => { V[k] = P.kit[k] + (L[k] - P.kit[k]) * e; });
  apply(lapPivot, V, mob, Math.sin(t * 1.1) * 0.06 - intro.v * 3);
  lapPivot.rotation.y += mouse.sx * 0.25 + intro.v * 1.2;
  lapPivot.rotation.x += mouse.sy * 0.12;
  laptop.lidPivot.rotation.x = -L.lid * 1.88 * open;
  // the screen powers on (and boots) once the lid is mostly open
  const on = open > 0.55 && intro.v < 0.6;
  if (on && !powered) bootAt = t;
  powered = on;
  if (open > 0.02 && t - lastScreen > 1 / 30) {
    laptop.screen.draw(t, on, t - bootAt, screenMode, t - modeStart);
    lastScreen = t;
  }

  // calculator
  apply(calcPivot, C, mob, Math.sin(t * 1.3) * 0.04);
  calcPivot.rotation.y += mouse.sx * 0.2;

  // coins gather around the laptop as it finishes assembling
  const ca = Math.min(1, Math.max(0, (asm.v - 0.62) / 0.38));
  const cIn = 1 - Math.pow(1 - ca, 3);
  coins.forEach((c) => {
    const u = c.userData;
    const sp = K.spread + intro.v * 1.5 + (1 - cIn) * 1.6;
    const cx = mob ? 0 : 2.3, cy = mob ? 1.4 : 0.9;
    c.position.set(cx + u.base.x * sp + mouse.sx * u.base.z * -0.3, cy + u.base.y * sp + Math.sin(t * 0.8 + u.phase) * 0.15, u.base.z);
    c.rotation.set(u.rot.x + t * u.spin, u.rot.y + t * u.spin * 0.7, u.rot.z);
    c.visible = cIn > 0.01 && K.alpha > 0.02 && (!mob || u.base.y > -0.2);
    c.scale.setScalar(u.s * 1.25 * cIn);
  });
  coinGroup.scale.setScalar(mob ? 0.6 : 1);

  renderer.render(scene, camera);
  requestAnimationFrame(tick);
}
tick();
window.__portfolio = { L, C, K, asm };
