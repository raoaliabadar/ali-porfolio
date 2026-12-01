import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { makeCanvas, canvasTex } from './textures.js';

// ================= Hero icon buttons =================
// A fixed 4 × 3 grid of financial / notification icons shown before the laptop assembles.
// They pop in one after another (button-style), then press down and disappear in place as
// the keyboard forms. Positions never change: only scale and depth move.

const clamp01 = (v) => Math.min(1, Math.max(0, v));
const seg = (a, s, e) => clamp01((a - s) / (e - s));
const backOut = (t, s = 1.9) => 1 + (s + 1) * Math.pow(t - 1, 3) + s * Math.pow(t - 1, 2);
const easeOut = (t) => 1 - Math.pow(1 - t, 3);

const COLS = 4, ROWS = 3;
const PALETTE = [0x1f5c45, 0xe4572e, 0xb8862a, 0x3f6fd8];

// white glyphs on a 256px canvas
const GLYPHS = [
  (g) => text(g, '$', 176),
  (g) => text(g, 'Rs', 118),
  (g) => { // banknote
    g.lineWidth = 14; rrect(g, 34, 70, 188, 116, 16); g.stroke();
    g.beginPath(); g.arc(128, 128, 28, 0, 7); g.stroke();
    dot(g, 66, 128, 9); dot(g, 190, 128, 9);
  },
  (g) => { // coin stack
    g.lineWidth = 13;
    [176, 140, 104].forEach((y) => { g.beginPath(); g.ellipse(128, y, 70, 22, 0, 0, Math.PI * 2); g.stroke(); });
    g.beginPath(); g.moveTo(58, 104); g.lineTo(58, 176); g.moveTo(198, 104); g.lineTo(198, 176); g.stroke();
  },
  (g) => { // notification bell
    g.lineWidth = 14;
    g.beginPath(); g.moveTo(66, 176); g.lineTo(190, 176); g.lineTo(176, 156); g.lineTo(176, 112);
    g.bezierCurveTo(176, 66, 80, 66, 80, 112); g.lineTo(80, 156); g.closePath(); g.stroke();
    g.beginPath(); g.arc(128, 194, 14, 0, Math.PI); g.stroke();
    dot(g, 186, 70, 16);
  },
  (g) => { // trend up
    g.lineWidth = 16;
    g.beginPath(); g.moveTo(44, 186); g.lineTo(98, 128); g.lineTo(138, 158); g.lineTo(208, 78); g.stroke();
    g.beginPath(); g.moveTo(164, 76); g.lineTo(212, 74); g.lineTo(210, 122); g.stroke();
  },
  (g) => { // receipt
    g.lineWidth = 13;
    g.beginPath(); g.moveTo(66, 42); g.lineTo(190, 42); g.lineTo(190, 214);
    for (let i = 0; i < 6; i++) g.lineTo(190 - (i + 0.5) * 20.6, i % 2 ? 214 : 198);
    g.lineTo(66, 214); g.closePath(); g.stroke();
    [86, 120, 154].forEach((y, i) => { g.beginPath(); g.moveTo(92, y); g.lineTo(i === 2 ? 132 : 164, y); g.stroke(); });
  },
  (g) => { // card
    g.lineWidth = 13; rrect(g, 34, 66, 188, 128, 16); g.stroke();
    g.fillRect(34, 96, 188, 22); g.fillRect(60, 152, 46, 14);
  },
  (g) => { // check badge
    g.lineWidth = 15; g.beginPath(); g.arc(128, 128, 82, 0, 7); g.stroke();
    g.lineWidth = 18; g.beginPath(); g.moveTo(88, 130); g.lineTo(116, 158); g.lineTo(170, 100); g.stroke();
  },
  (g) => text(g, '%', 168),
  (g) => { // wallet
    g.lineWidth = 13; rrect(g, 40, 72, 178, 128, 18); g.stroke();
    rrect(g, 150, 112, 68, 48, 12); g.stroke(); dot(g, 174, 136, 9);
    g.beginPath(); g.moveTo(58, 72); g.lineTo(160, 42); g.lineTo(176, 72); g.stroke();
  },
  (g) => { // pie chart
    g.lineWidth = 14; g.beginPath(); g.arc(122, 134, 76, 0, 7); g.stroke();
    g.beginPath(); g.moveTo(140, 116); g.lineTo(140, 40); g.arc(140, 116, 76, -Math.PI / 2, 0); g.closePath(); g.fill();
  },
];
function text(g, s, size) {
  g.font = `700 ${size}px Inter, "Helvetica Neue", Arial, sans-serif`;
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(s, 128, 136);
}
function rrect(g, x, y, w, h, r) {
  g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
}
function dot(g, x, y, r) { g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); }

function glyphTexture(draw) {
  const [c, g] = makeCanvas(256, 256);
  g.clearRect(0, 0, 256, 256);
  g.fillStyle = g.strokeStyle = '#ffffff';
  g.lineCap = 'round'; g.lineJoin = 'round';
  draw(g);
  return canvasTex(c);
}
function shadowTexture() {
  const [c, g] = makeCanvas(128, 128);
  const rg = g.createRadialGradient(64, 64, 6, 64, 64, 64);
  rg.addColorStop(0, 'rgba(60,40,20,0.55)'); rg.addColorStop(1, 'rgba(60,40,20,0)');
  g.fillStyle = rg; g.fillRect(0, 0, 128, 128);
  return canvasTex(c);
}

export function buildIconGrid() {
  const group = new THREE.Group();
  const tileGeo = new RoundedBoxGeometry(1, 1, 0.24, 5, 0.2);
  const glyphGeo = new THREE.PlaneGeometry(0.62, 0.62);
  const shadowGeo = new THREE.PlaneGeometry(1.5, 1.5);
  const tileMats = PALETTE.map((c) => new THREE.MeshPhysicalMaterial({ color: c, roughness: 0.5, clearcoat: 0.25, clearcoatRoughness: 0.35, envMapIntensity: 0.35 }));
  const shadowMat = new THREE.MeshBasicMaterial({ map: shadowTexture(), transparent: true, depthWrite: false });
  const tiles = GLYPHS.map((draw, i) => {
    const r = Math.floor(i / COLS), c = i % COLS;
    const holder = new THREE.Group();
    const tile = new THREE.Group();
    tile.add(new THREE.Mesh(tileGeo, tileMats[(c + r) % PALETTE.length]));
    const glyph = new THREE.Mesh(glyphGeo, new THREE.MeshBasicMaterial({ map: glyphTexture(draw), transparent: true, toneMapped: false }));
    glyph.position.z = 0.125;
    tile.add(glyph);
    const shadow = new THREE.Mesh(shadowGeo, shadowMat);
    shadow.position.set(0.06, -0.12, -0.2);
    holder.add(shadow, tile);
    holder.userData = { c, r, i, tile, shadow };
    group.add(holder);
    return holder;
  });

  // place the grid: centre (world), cell size (world). Called from the layout pass.
  function layout(cx, cy, z, cell) {
    group.position.set(cx, cy, z);
    tiles.forEach((h) => {
      const { c, r } = h.userData;
      h.position.set((c - (COLS - 1) / 2) * cell, ((ROWS - 1) / 2 - r) * cell, 0);
      h.scale.setScalar(cell * 0.72);
    });
  }

  // shown: seconds since the page became ready (pop-in), a: hero assembly progress (press-out)
  function update(shown, a) {
    let any = false;
    tiles.forEach((h) => {
      const { i, tile, shadow } = h.userData;
      const pin = seg(shown, 1.0 + i * 0.12, 1.0 + i * 0.12 + 0.5); // starts as the loader curtain lifts
      const pout = seg(a, 0.02 + i * 0.02, 0.02 + i * 0.02 + 0.08);
      // pop in like a key: grows with a slight overshoot and comes forward
      let s = pin > 0 ? 0.5 + 0.5 * backOut(pin) : 0;
      let z = -0.35 * (1 - easeOut(pin));
      // press out: dips like a pressed key, then shrinks away where it stands
      if (pout > 0) {
        if (pout < 0.4) { s *= 1 - 0.1 * (pout / 0.4); z -= 0.12 * (pout / 0.4); }
        else { s *= 0.9 * (1 - easeOut((pout - 0.4) / 0.6)); z -= 0.12; }
      }
      h.visible = s > 0.005;
      tile.scale.setScalar(Math.max(s, 0.0001));
      tile.position.z = z;
      shadow.scale.setScalar(Math.max(s, 0.0001));
      shadow.material.opacity = 1;
      any = any || h.visible;
    });
    group.visible = any;
  }

  return { group, layout, update };
}
