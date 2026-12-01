import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { buildCalculator, CASM } from './objects.js';
import { buildLaptop } from './laptop.js';
import { buildIconGrid } from './icons.js';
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
renderer.localClippingEnabled = true; // the calculator body is "scanned" in with a clipping plane

const scene = new THREE.Scene();
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.03).texture;
scene.environmentIntensity = 0.9;
scene.add(new THREE.HemisphereLight(0xfff6ea, 0xd9c8b0, 0.7));
const key = new THREE.DirectionalLight(0xfff1de, 1.8); key.position.set(-4, 8, 8); scene.add(key);
const rim = new THREE.DirectionalLight(0xffd9b8, 0.8); rim.position.set(6, 2, -4); scene.add(rim);

const FOV = 32;
const camera = new THREE.PerspectiveCamera(FOV, window.innerWidth / window.innerHeight, 0.1, 100);
camera.position.set(0, 0, 10);

// ---------------- objects ----------------
const laptop = buildLaptop();
const lapPivot = new THREE.Group(); // pivot at visual centre of the laptop
laptop.group.position.set(0, -0.05, -0.2);
lapPivot.add(laptop.group);
scene.add(lapPivot);

// financial icon buttons shown in the hero before the laptop builds
const icons = buildIconGrid();
scene.add(icons.group);

const calc3d = buildCalculator();
const calcPivot = new THREE.Group();
calcPivot.add(calc3d.group);
scene.add(calcPivot);

// ---------------- poses (desktop: x, y, ds · mobile: mx, my, ms) ----------------
// hero / steps / kit positions and scales are fitted to the layout in layoutPoses()
const P = {
  kit: { x: 0, y: 0, z: 0.4, rx: 0.95, ry: -0.3, rz: 0.04, ds: 1, mx: 0, my: 0.95, ms: 0.62 },
  hero: { x: 0, y: 0, z: 0, rx: 0.36, ry: -0.5, rz: 0, lid: 0.92, ds: 1, mx: 0, my: 0.75, ms: 0.6 },
  up: { x: 2.2, y: 6.5, z: -2, rx: -0.3, ry: -1.2, rz: 0.2, lid: 0.9, ds: 1, mx: 0, my: 7, ms: 0.62 },
  // where the laptop comes in from for the steps section (set in layoutPoses: from above on desktop, from the side on phones)
  enter: { x: 2.2, y: 6.5, z: -2, rx: -0.3, ry: -1.2, rz: 0.2, lid: 0.9, ds: 1, mx: -4.6, my: -2.2, ms: 0.55 },
  steps: { x: 1.95, y: -0.7, z: 0.9, rx: 0.3, ry: -0.42, rz: 0, lid: 1, ds: 1, mx: 0, my: -2.2, ms: 0.55 },
  down: { x: 2.4, y: -7, z: 0, rx: 0.9, ry: 0.3, rz: 0, lid: 1, ds: 1, mx: 0, my: -7, ms: 0.6 },
  // screen break section: laptop faces the viewer, then the view pushes into the screen, then it falls away
  crack: { x: 0, y: 0, z: 0, rx: 0.16, ry: 0, rz: 0, lid: 0.92, ds: 1, mx: 0, my: 0, ms: 0.5 },
  crackZoom: { x: 0, y: 0, z: 0, rx: 0.16, ry: 0, rz: 0, lid: 0.92, ds: 2, mx: 0, my: 0, ms: 1 },
  crackOut: { x: 0, y: -9, z: 0, rx: 0.7, ry: 0.15, rz: 0, lid: 0.92, ds: 2, mx: 0, my: -9, ms: 1 },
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
function fitPose(pivot, meshes, s, band, mob, maxScale) {
  const kx = mob ? 'mx' : 'x', ky = mob ? 'my' : 'y', ks = mob ? 'ms' : 'ds';
  const wpp = (2 * Math.tan((FOV * Math.PI) / 360) * (10 - s.z)) / innerHeight; // world units per px at the pose depth
  const bx = (band.x0 + band.x1) / 2, by = (band.y0 + band.y1) / 2;
  s[kx] = 0; s[ky] = 0; s[ks] = 1;
  const measure = () => { apply(pivot, s, mob); pivot.updateMatrixWorld(true); return screenRect(meshes); };
  // perspective makes size and position interact, so refine scale and centre a few times
  for (let pass = 0; pass < 4; pass++) {
    let r = measure();
    s[ks] = Math.min(maxScale, s[ks] * Math.min((band.x1 - band.x0) / (r.x1 - r.x0), (band.y1 - band.y0) / (r.y1 - r.y0)) * 0.98);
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
function fitScreen(s, band, mob, maxScale) {
  laptop.assemble(1);
  laptop.lidPivot.rotation.x = -s.lid * 1.88;
  fitPose(lapPivot, [laptop.screenMesh], s, band, mob, maxScale);
}
function layoutCrack(vw, vh, mob) {
  fitLaptop(P.crack, { x0: vw * (mob ? 0.06 : 0.22), x1: vw * (mob ? 0.94 : 0.78), y0: vh * 0.2, y1: vh * 0.8 }, mob, mob ? 0.8 : 1.4);
  fitScreen(P.crackZoom, { x0: vw * 0.06, x1: vw * 0.94, y0: vh * 0.1, y1: vh * 0.9 }, mob, 8);
  const ky = mob ? 'my' : 'y', ks = mob ? 'ms' : 'ds', kx = mob ? 'mx' : 'x';
  P.crackOut[kx] = P.crackZoom[kx]; P.crackOut[ks] = P.crackZoom[ks];
  P.crackOut[ky] = P.crackZoom[ky] - 5 - 4 * P.crackZoom[ks];
}
const rel = (el, sec) => { const a = el.getBoundingClientRect(), b = sec.getBoundingClientRect(); return { top: a.top - b.top, bottom: a.bottom - b.top, left: a.left, right: a.right }; };
const ICON_Z = 0.5;
function placeIcons(band) {
  const wpp = (2 * Math.tan((FOV * Math.PI) / 360) * (10 - ICON_Z)) / innerHeight;
  const bw = band.x1 - band.x0, bh = band.y1 - band.y0;
  const cell = Math.min(bw / 4.4, bh / 3.4, 150);
  icons.layout(((band.x0 + band.x1) / 2 - innerWidth / 2) * wpp, -((band.y0 + band.y1) / 2 - innerHeight / 2) * wpp, ICON_Z, cell * wpp);
}
function layoutPoses() {
  const vw = innerWidth, vh = innerHeight, mob = vw < 860;
  camera.aspect = vw / vh; camera.updateProjectionMatrix();
  camera.position.set(0, 0, 10); camera.lookAt(0, 0, 0); camera.updateMatrixWorld();
  const hero = document.getElementById('hero'), steps = document.getElementById('steps');
  const nav = 74;
  if (!mob) {
    // hero: centred between the nav and the headline / intro text
    const h1 = rel(hero.querySelector('h1'), hero), side = rel(hero.querySelector('.hero-side'), hero);
    const bottom = Math.min(h1.top, side.top) - 28;
    const w = Math.min(vw * 0.5, 760);
    const heroBand = { x0: vw / 2 - w / 2, x1: vw / 2 + w / 2, y0: nav + 16, y1: bottom };
    fitLaptop(P.hero, heroBand, false, 1.35);
    placeIcons(heroBand);
    // steps: right of the list, fully on screen
    const list = rel(steps.querySelector('.steps-list'), steps);
    fitLaptop(P.steps, { x0: list.right + 40, x1: vw - vw * 0.04, y0: nav + 20, y1: vh - 40 }, false, 1.3);
    P.kit.x = P.hero.x; P.kit.y = P.hero.y - 0.15 * P.hero.ds; P.kit.ds = P.hero.ds;
    P.up.x = P.steps.x; P.up.ds = P.hero.ds;
    Object.assign(P.enter, P.up);
    // leaves to the right, so it never crosses the Toolkit heading
    Object.assign(P.down, { x: P.steps.x + 6.5, y: P.steps.y - 0.3, z: P.steps.z, rx: P.steps.rx, ry: P.steps.ry - 0.5, ds: P.steps.ds });
    layoutCrack(vw, vh, false);
  } else {
    const badge = rel(hero.querySelector('.badge'), hero);
    const heroBand = { x0: vw * 0.05, x1: vw * 0.95, y0: 66, y1: badge.top - 18 };
    fitLaptop(P.hero, heroBand, true, 0.75);
    placeIcons(heroBand);
    const list = rel(steps.querySelector('.steps-list'), steps);
    fitLaptop(P.steps, { x0: vw * 0.04, x1: vw * 0.96, y0: list.bottom + 28, y1: vh - 18 }, true, 0.7);
    P.kit.mx = P.hero.mx; P.kit.my = P.hero.my - 0.1 * P.hero.ms; P.kit.ms = P.hero.ms;
    P.up.ms = P.hero.ms;
    // phones: slide in from the left and out to the right at the laptop's own height, never across text
    const wppS = (2 * Math.tan((FOV * Math.PI) / 360) * (10 - P.steps.z)) / vh;
    Object.assign(P.enter, { mx: -4.6, my: P.steps.my - vh * 0.14 * wppS, ms: P.steps.ms, z: P.steps.z, rx: P.steps.rx, ry: P.steps.ry + 0.5, rz: 0, lid: 1 });
    Object.assign(P.down, { mx: 4.6, my: P.steps.my, ms: P.steps.ms, z: P.steps.z, rx: P.steps.rx, ry: P.steps.ry - 0.5, rz: 0 });
    // calculator: below the text, fully on screen; leaves to the right
    const calcSec = document.getElementById('calc');
    const ctext = rel(calcSec.querySelector('.calc-text'), calcSec);
    fitPose(calcPivot, [calc3d.inner.children[0]], P.cOn, { x0: vw * 0.1, x1: vw * 0.9, y0: ctext.bottom + 30, y1: vh - 24 }, true, 0.7);
    Object.assign(P.cAbove, { mx: 4.6, my: P.cOn.my, ms: P.cOn.ms });
    layoutCrack(vw, vh, true);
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
function pressKey(k, silent = false) {
  const e = calc3d.buttons.find((b) => b.key === k || (k === 'DEL' && b.key === '►'));
  if (e) {
    gsap.killTweensOf(e.group.position);
    gsap.timeline().to(e.group.position, { y: e.baseY - 0.04, duration: 0.05 }).to(e.group.position, { y: e.baseY, duration: 0.22, ease: 'back.out(3)' });
  }
  if (!silent) click();
  calc.press(k);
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

// the sum typed on the calculator as the section is scrolled (same one as the first demo chip)
const DEMO = ['C', '1', '2', '5', '0', '0', '0', '×', '1', '8', '%', '='];
let demoStage = -1;
function demoTo(n) {
  if (n === demoStage) return;
  if (n === demoStage + 1 && n > 0) pressKey(DEMO[n - 1], true);
  else { calc.reset(); DEMO.slice(0, n).forEach((k) => calc.press(k)); }
  demoStage = n;
}

// ---------------- UI (creates pins first), then 3D scroll poses ----------------
const intro = { v: 1 };
let readyAt = Infinity;
const { heroPin, crackPin, calcPin } = initUI({
  onReady: () => { readyAt = clock.getElapsedTime(); gsap.to(intro, { v: 0, duration: 2.2, ease: 'power3.out' }); },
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
pose(P.steps, P.down, '#skills', 'top bottom', 'top 55%', L);
// screen break: comes in from the side; inside the pin the loop pushes into the screen, breaks it and drops it away
// (driven from crackPin.progress: start/end offsets inside a pinned trigger get shifted by the pin)
const crackIn = pose(P.down, P.crack, '#crack', 'top bottom', 'top top', L);
pose(P.cBelow, P.cOn, '#calc', 'top bottom', 'top top', C);
pose(P.cOn, P.cAbove, '#numbers', 'top 90%', 'top 10%', C);
ScrollTrigger.addEventListener('refreshInit', layoutPoses);
ScrollTrigger.refresh();

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight; camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

// ---------------- loop ----------------
// assembly progress follows the pins; smoothed here, and snapped on the first frame so a refresh mid-page is correct
const asm = { v: -1 }, crk = { v: -1 };
const W = {};
const V = {};
const VK = ['x', 'y', 'z', 'rx', 'ry', 'rz', 'ds', 'mx', 'my', 'ms'];
const ease = (k) => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2);
const follow = (o, target, dt) => {
  o.v = o.v < 0 ? target : o.v + (target - o.v) * Math.min(1, dt * 5);
  if (Math.abs(target - o.v) < 1e-4) o.v = target;
};
const seg = (a, s, e) => Math.min(1, Math.max(0, (a - s) / (e - s)));
let lastScreen = 0, bootAt = 0, lastT = 0, powered = false;
function tick() {
  const t = clock.getElapsedTime();
  const mob = isMobile();
  const dt = Math.min(0.1, t - lastT); lastT = t;
  mouse.sx += (mouse.x - mouse.sx) * 0.06; mouse.sy += (mouse.y - mouse.sy) * 0.06;

  camera.position.set(mouse.sx * 0.5, -mouse.sy * 0.35, 10);
  camera.lookAt(0, 0, 0);

  // laptop: assemble from scattered keys, then gentle float + mouse tilt + intro rise
  follow(asm, heroPin.progress, dt);
  const open = laptop.assemble(asm.v);
  let lp = heroOut.scrollTrigger.progress > 0 ? L : P.hero; // until the hero leaves, use the live fitted pose
  // screen break pin: push into the screen, then drop away once it has shattered
  follow(crk, crackPin.progress, dt);
  if (crk.v > 0) {
    const zt = ease(seg(crk.v, 0, 0.42)), ot = ease(seg(crk.v, 0.8, 1));
    VK.forEach((k) => { W[k] = P.crack[k] + (P.crackZoom[k] - P.crack[k]) * zt + (P.crackOut[k] - P.crackZoom[k]) * ot; });
    W.lid = P.crack.lid;
    lp = W;
  }
  const e = ease(Math.min(1, asm.v / 0.85));
  VK.forEach((k) => { V[k] = P.kit[k] + (lp[k] - P.kit[k]) * e; });
  apply(lapPivot, V, mob, Math.sin(t * 1.1) * 0.04 - intro.v * 3);
  lapPivot.rotation.y += mouse.sx * 0.2 + intro.v * 1.2;
  lapPivot.rotation.x += mouse.sy * 0.1;
  laptop.lidPivot.rotation.x = -lp.lid * 1.88 * open;
  lapPivot.updateMatrixWorld(true);
  // hero icons fly onto their keyboard spots and become keys
  icons.update(t - readyAt, asm.v, laptop.spotWorld);
  // screen break: cracks spread, then the glass shatters towards the viewer
  laptop.breakScreen(seg(crk.v, 0.4, 0.56), seg(crk.v, 0.56, 0.84));
  if (crackIn.scrollTrigger.progress > 0) setMode('dash'); // the breaking screen always shows the dashboard
  // the screen powers on (and boots) once the lid is mostly open; skip drawing while off screen
  const on = open > 0.55 && intro.v < 0.6;
  if (on && !powered) bootAt = heroPin.progress < 1 ? t : t - 9; // the boot screen only plays in the hero
  powered = on;
  const lapOnScreen = Math.abs(mob ? V.my : V.y) < 9;
  if (open > 0.02 && lapOnScreen && t - lastScreen > 1 / 30) {
    laptop.screen.draw(t, on, t - bootAt, screenMode, t - modeStart);
    lastScreen = t;
  }

  // calculator: floating numbers → built → powered → a sum typed, all on the #calc pin
  follow(cAsm, calcPin.progress, dt);
  apply(calcPivot, C, mob, Math.sin(t * 1.3) * 0.04);
  calcPivot.rotation.y += mouse.sx * 0.2;
  calcPivot.updateMatrixWorld(true);
  if (Math.abs(mob ? C.my : C.y) < 6) calc3d.assemble(cAsm.v, t, mob ? 0.7 : 1);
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

  renderer.render(scene, camera);
  requestAnimationFrame(tick);
}
tick();
window.__portfolio = { L, C, P, asm, cAsm, crk, calc };
