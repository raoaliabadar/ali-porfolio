import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { PH, seg, smooth, clamp01 } from './phases.js';

// The manila client file the ink turns into at the end of "What I do". Modelled in code: a back panel with a
// filing tab, a front cover cut a little lower so the tab shows, and three typed pages inside (the services,
// accounting areas and CRM platforms from the owner's main portfolio). The cover swings open on its left edge,
// the pages fan out (on phones they are dealt one at a time, large enough to read), then the halves part.

const easeIO = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

// folder units: panel 2.2 wide; back 2.8 tall with a tab on top; the cover stops 0.18 lower
const W = 2.2, T = 0.022;
const BACK = [-1.4, 1.4], FRONT = [-1.4, 1.22], TAB = { x: [0.12, 1.02], h: 0.27 };
const HX = -W / 2; // the cover's hinge (left edge)
const TOP = BACK[1] + TAB.h, H = TOP - BACK[0], CY = (TOP + BACK[0]) / 2;
const W_OPEN = 2 * W;
const PW = 1.9, PHh = 2.47; // page size (A4-ish)

const INK = '#17120c', SOFT = '#3b3226', ACC = '#6e4f24';
const DISPLAY = '"Inter Tight", Inter, Arial, sans-serif', BODY = 'Inter, Arial, sans-serif';

// ---- the owner's data (from the main portfolio's content file) ----
const PAGES = [
  {
    no: '01', title: 'Services',
    rows: [
      ['Invoicing & Billing', 'Invoices · Monthly billing · Follow-ups'],
      ['Financial Records', 'Records · Transactions · Expenses'],
      ['CRM & Automation', 'Workflows · Automation · Configuration'],
      ['Customer Data', 'Client records · Cleanup · Communication'],
      ['Reporting', 'Reports · Spreadsheets · Process improvement'],
    ],
  },
  {
    no: '02', title: 'Accounting',
    list: [
      'Invoice preparation & management', 'Billing & payment tracking', 'Financial record maintenance',
      'Transaction & expense tracking', 'Data verification & accuracy', 'Spreadsheet management',
      'Financial reporting support', 'Monthly billing operations', 'Follow-ups & reconciliation support',
    ],
  },
  {
    no: '03', title: 'CRM platforms',
    grid: [
      ['HubSpot', 'Workflow automation'], ['Zoho CRM', 'Workflow automation'],
      ['GoHighLevel', 'CRM management'], ['Stripe', 'Billing'],
      ['HoneyBook', 'Billing & clients'], ['Dubsado', 'Billing & clients'],
      ['Intercom', 'Customer support'], ['Jira', 'Project management'],
      ['Confluence', 'Project management'], ['Baserow', 'Platform admin'],
      ['Auth0', 'Platform admin'],
    ],
  },
];

// ---- canvas paper ----
function rng(seed) { let s = seed; return () => ((s = (s * 16807) % 2147483647) / 2147483647); }

function fibres(g, w, h, seed, base, dark, light, n) {
  g.fillStyle = base; g.fillRect(0, 0, w, h);
  const r = rng(seed);
  for (let i = 0; i < n; i++) {
    const x = r() * w, y = r() * h, l = 3 + r() * 14, a = r() * Math.PI;
    g.strokeStyle = r() < 0.5 ? dark : light;
    g.globalAlpha = 0.05 + r() * 0.08;
    g.lineWidth = 0.6 + r();
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke();
  }
  g.globalAlpha = 1;
  // edges a touch darker, as handled card stock is
  const v = g.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.35, w / 2, h / 2, Math.max(w, h) * 0.75);
  v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(70,45,10,0.16)');
  g.fillStyle = v; g.fillRect(0, 0, w, h);
}

function canvasTex(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d');
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  const paint = () => { g.clearRect(0, 0, w, h); draw(g, w, h); t.needsUpdate = true; };
  paint();
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(paint);
  return t;
}

const MANILA = '#e4c690', MAN_D = '#a9804a', MAN_L = '#f6e3b8';

function stamp(g, x, y, rot, text, size) {
  g.save(); g.translate(x, y); g.rotate(rot);
  g.font = `800 ${size}px ${DISPLAY}`;
  const tw = g.measureText(text).width, pad = size * 0.45;
  g.strokeStyle = ACC; g.fillStyle = ACC; g.globalAlpha = 0.78; g.lineWidth = size * 0.11;
  g.strokeRect(-tw / 2 - pad, -size * 0.85, tw + pad * 2, size * 1.6);
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(text, 0, -size * 0.04);
  g.restore(); g.globalAlpha = 1;
}

function drawCover(g, w, h) {
  fibres(g, w, h, 7, MANILA, MAN_D, MAN_L, 2600);
  const m = w * 0.1;
  g.fillStyle = SOFT; g.font = `600 ${w * 0.03}px ${BODY}`; g.textBaseline = 'alphabetic';
  g.fillText('CLIENT FILE', m, h * 0.12);
  g.fillStyle = INK; g.font = `600 ${w * 0.105}px ${DISPLAY}`;
  g.fillText('Rao Ali', m, h * 0.24); g.fillText('Badar', m, h * 0.335);
  g.fillStyle = ACC; g.font = `600 ${w * 0.042}px ${DISPLAY}`;
  g.fillText('Accountant & CRM Specialist', m, h * 0.4);
  // typed form lines
  const rows = [['Focus', 'Accounting · CRM · Automation'], ['Based in', 'Pakistan'], ['Contents', 'Services · Accounting · CRM']];
  rows.forEach(([k, v], i) => {
    const y = h * (0.53 + i * 0.085);
    g.fillStyle = SOFT; g.font = `600 ${w * 0.026}px ${BODY}`; g.fillText(k.toUpperCase(), m, y - h * 0.03);
    g.fillStyle = INK; g.font = `500 ${w * 0.04}px ${BODY}`; g.fillText(v, m, y);
    g.strokeStyle = 'rgba(42,35,26,.35)'; g.lineWidth = 2;
    g.beginPath(); g.moveTo(m, y + h * 0.014); g.lineTo(w - m, y + h * 0.014); g.stroke();
  });
  stamp(g, w * 0.66, h * 0.86, -0.12, 'ACCOUNTS & CRM', w * 0.05);
}

function drawInside(g, w, h) {
  fibres(g, w, h, 11, '#e9cf9c', MAN_D, MAN_L, 2200);
  const m = w * 0.1;
  g.fillStyle = SOFT; g.font = `600 ${w * 0.03}px ${BODY}`;
  g.fillText('INDEX', m, h * 0.12);
  g.fillStyle = INK; g.font = `600 ${w * 0.075}px ${DISPLAY}`;
  g.fillText('In this file', m, h * 0.2);
  PAGES.forEach((p, i) => {
    const y = h * (0.32 + i * 0.09);
    g.fillStyle = ACC; g.font = `700 ${w * 0.045}px ${DISPLAY}`; g.fillText(p.no, m, y);
    g.fillStyle = INK; g.font = `500 ${w * 0.048}px ${BODY}`; g.fillText(p.title, m + w * 0.12, y);
    g.strokeStyle = 'rgba(42,35,26,.25)'; g.setLineDash([4, 8]); g.lineWidth = 2;
    g.beginPath(); g.moveTo(m, y + h * 0.022); g.lineTo(w - m, y + h * 0.022); g.stroke(); g.setLineDash([]);
  });
}

function drawBackInside(g, w, h) { fibres(g, w, h, 19, '#e7cc97', MAN_D, MAN_L, 2200); }

function drawTab(g, w, h) {
  fibres(g, w, h, 23, MANILA, MAN_D, MAN_L, 300);
  // a white sticker label, typed
  const lx = w * 0.07, ly = h * 0.2, lw = w * 0.86, lh = h * 0.62;
  g.fillStyle = '#fbf8f1'; g.fillRect(lx, ly, lw, lh);
  g.strokeStyle = 'rgba(42,35,26,.15)'; g.lineWidth = 2; g.strokeRect(lx, ly, lw, lh);
  g.fillStyle = INK; g.textBaseline = 'middle';
  g.font = `700 ${h * 0.24}px ${DISPLAY}`; g.fillText('RAO ALI BADAR', lx + lw * 0.05, ly + lh * 0.34);
  g.fillStyle = ACC; g.font = `600 ${h * 0.2}px ${BODY}`; g.fillText('Accounts & CRM', lx + lw * 0.05, ly + lh * 0.72);
}

function drawPage(p) {
  return (g, w, h) => {
    fibres(g, w, h, 31 + Number(p.no), '#fbf8f1', '#cfc4b0', '#ffffff', 900);
    const m = w * 0.09;
    g.textBaseline = 'alphabetic';
    g.fillStyle = SOFT; g.font = `600 ${w * 0.026}px ${BODY}`;
    g.fillText('RAO ALI BADAR · CLIENT FILE', m, h * 0.075);
    g.textAlign = 'right'; g.fillText(`${p.no} / 03`, w - m, h * 0.075); g.textAlign = 'left';
    g.fillStyle = INK; g.fillRect(m, h * 0.09, w - 2 * m, 3);
    g.font = `600 ${w * 0.09}px ${DISPLAY}`; g.fillText(p.title, m, h * 0.19);
    g.fillStyle = 'rgba(42,35,26,.2)';
    if (p.rows) {
      p.rows.forEach(([t, s], i) => {
        const y = h * (0.29 + i * 0.13);
        g.fillStyle = ACC; g.font = `700 ${w * 0.04}px ${DISPLAY}`; g.fillText(`0${i + 1}`, m, y);
        g.fillStyle = INK; g.font = `600 ${w * 0.056}px ${DISPLAY}`; g.fillText(t, m + w * 0.1, y);
        g.fillStyle = SOFT; g.font = `600 ${w * 0.036}px ${BODY}`; g.fillText(s, m + w * 0.1, y + h * 0.045);
        g.fillStyle = 'rgba(42,35,26,.14)'; g.fillRect(m, y + h * 0.075, w - 2 * m, 2);
      });
    } else if (p.list) {
      p.list.forEach((t, i) => {
        const y = h * (0.28 + i * 0.075);
        g.fillStyle = ACC; g.font = `700 ${w * 0.042}px ${BODY}`; g.fillText('✓', m, y);
        g.fillStyle = INK; g.font = `500 ${w * 0.045}px ${BODY}`; g.fillText(t, m + w * 0.075, y);
        g.fillStyle = 'rgba(42,35,26,.12)'; g.fillRect(m, y + h * 0.024, w - 2 * m, 2);
      });
    } else {
      const cw = (w - 2 * m) / 2;
      p.grid.forEach(([t, s], i) => {
        const x = m + (i % 2) * cw, y = h * (0.28 + Math.floor(i / 2) * 0.112);
        g.fillStyle = INK; g.font = `600 ${w * 0.05}px ${DISPLAY}`; g.fillText(t, x, y);
        g.fillStyle = SOFT; g.font = `600 ${w * 0.033}px ${BODY}`; g.fillText(s, x, y + h * 0.04);
      });
    }
    if (p.no === '01') stamp(g, w * 0.7, h * 0.93, -0.08, 'ON FILE', w * 0.045);
  };
}

// a soft rectangle shadow, shared by everything that lifts off the folder
function shadowTex() {
  return canvasTex(128, 160, (g, w, h) => {
    g.filter = 'blur(10px)'; g.fillStyle = 'rgba(40,25,5,0.55)';
    g.fillRect(w * 0.16, h * 0.14, w * 0.68, h * 0.72); g.filter = 'none';
  });
}

export function buildFolder() {
  const mats = [];
  const paper = (map, extra = {}) => {
    const m = new THREE.MeshStandardMaterial({ map, roughness: 0.92, metalness: 0, transparent: true, opacity: 0, envMapIntensity: 0.45, ...extra });
    mats.push(m); return m;
  };
  const edge = paper(null, { color: '#c9a66c' });

  const coverTex = canvasTex(900, 1070, drawCover), insideTex = canvasTex(900, 1070, drawInside);
  const backTex = canvasTex(512, 652, drawBackInside), tabTex = canvasTex(512, 154, drawTab);

  const root = new THREE.Group(), tilt = new THREE.Group(), left = new THREE.Group(), right = new THREE.Group();
  root.add(tilt); tilt.add(left, right);
  const hinge = new THREE.Group(); hinge.position.set(HX, 0, T); left.add(hinge); // the cover lies on the back panel

  const add = (parent, geo, mat, x, y, z, order, ry = 0) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z); m.rotation.y = ry; m.renderOrder = order; m.frustumCulled = false;
    parent.add(m); return m;
  };

  // back panel + tab (right half)
  const bh = BACK[1] - BACK[0];
  add(right, new RoundedBoxGeometry(W, bh, T, 2, 0.03), edge, 0, (BACK[0] + BACK[1]) / 2, 0, 30);
  add(right, new THREE.PlaneGeometry(W - 0.02, bh - 0.02), paper(backTex), 0, (BACK[0] + BACK[1]) / 2, T / 2 + 0.001, 31);
  const tw = TAB.x[1] - TAB.x[0];
  const tabX = -W / 2 + (TAB.x[0] + TAB.x[1]) / 2;
  add(right, new RoundedBoxGeometry(tw, TAB.h + 0.06, T, 2, 0.05), edge, tabX, BACK[1] + TAB.h / 2 - 0.03, 0, 30);
  add(right, new THREE.PlaneGeometry(tw - 0.03, TAB.h - 0.01), paper(tabTex), tabX, BACK[1] + TAB.h / 2 - 0.005, T / 2 + 0.001, 31);

  // front cover (left half), built from the hinge out to the right
  const fh = FRONT[1] - FRONT[0], fy = (FRONT[0] + FRONT[1]) / 2;
  add(hinge, new RoundedBoxGeometry(W, fh, T, 2, 0.03), edge, W / 2, fy, 0, 36);
  add(hinge, new THREE.PlaneGeometry(W - 0.02, fh - 0.02), paper(coverTex), W / 2, fy, T / 2 + 0.001, 37);
  add(hinge, new THREE.PlaneGeometry(W - 0.02, fh - 0.02), paper(insideTex), W / 2, fy, -T / 2 - 0.001, 37, Math.PI);

  // pages: slightly curled planes; each with its own soft shadow
  const sTex = shadowTex();
  const curl = new THREE.PlaneGeometry(PW, PHh, 12, 1);
  { const a = curl.attributes.position; for (let i = 0; i < a.count; i++) { const u = a.getX(i) / (PW / 2); a.setZ(i, 0.025 * u * u); } curl.computeVertexNormals(); }
  const shadowGeo = new THREE.PlaneGeometry(PW * 1.25, PHh * 1.22);
  const pages = PAGES.map((p, i) => {
    const g = new THREE.Group();
    const mat = paper(canvasTex(900, 1170, drawPage(p)));
    const sm = new THREE.MeshBasicMaterial({ map: sTex, transparent: true, opacity: 0, depthWrite: false });
    const shadow = add(g, shadowGeo, sm, 0, 0, -0.004, 32 + i * 2);
    const mesh = add(g, curl, mat, 0, 0, 0, 33 + i * 2);
    right.add(g);
    return { g, mat, sm, shadow, mesh };
  });
  // stacked on the back panel; page 01 on top
  const STACK = (i) => ({ x: 0.02 * (i - 1), y: -0.14 + 0.012 * i, z: T / 2 + 0.012 + 0.006 * (2 - i), rz: 0.012 * (i - 1) });

  root.visible = false;
  const rect = { x: 0, y: 0, w: 0, h: 0 };

  // p: the steps pin progress (smoothed). Returns the closed folder's screen rect for the ink to gather into.
  function update(p, t, mob, vw, vh) {
    const wpp = (2 * Math.tan((32 * Math.PI) / 360) * 10) / vh; // world units per px at z = 0 (camera FOV 32, z 10)
    const visW = vw * wpp, visH = vh * wpp;
    const s = Math.min((mob ? 0.66 : 0.3) * visW / W, (mob ? 0.44 : 0.6) * visH / H);
    rect.w = (W * s) / wpp; rect.h = (H * s) / wpp;
    rect.x = (vw - rect.w) / 2; rect.y = (vh - rect.h) / 2;

    const show = seg(p, PH.folderIn), open = easeIO(seg(p, PH.open)), fan = seg(p, PH.fan), apart = seg(p, PH.apart);
    root.visible = show > 0.001 && apart < 1;
    if (!root.visible) return rect;
    const ap = easeIO(apart);

    // phones: the open folder is twice as wide, so it eases down to fit the width as it opens
    const fit = mob ? 1 + (Math.min(1, (0.92 * visW) / (W_OPEN * s)) - 1) * open : 1;
    const S = s * fit * (0.97 + 0.03 * show) * (1 + 0.12 * ap) * (mob ? 1 : 1 + 0.14 * smooth(fan));
    root.scale.setScalar(S);
    // keep what is on screen centred: the closed folder (and its tab), then the open one
    const cx = -W / 2 * open, cy = CY * (1 - open) + (BACK[0] + BACK[1]) / 2 * open;
    tilt.position.set(-cx, -cy, 0);
    const still = Math.max(open * 0.85, smooth(fan));
    tilt.rotation.set(-0.14 * (1 - open) + 0.035 * Math.sin(t * 0.7) * (1 - still), 0.2 * (1 - open) + 0.04 * Math.sin(t * 0.5) * (1 - still), 0);

    hinge.rotation.y = -Math.PI * open;
    hinge.position.z = T + 0.05 * Math.sin(Math.PI * open); // lifts a little as it swings

    // the halves part: the cover to the left, the back to the right, each swinging away on its outer edge
    const reach = (visW / 2) / S + W;
    left.position.set(-ap * reach, 0, ap * 0.1); left.rotation.set(0, ap * 0.8, 0);
    right.position.set(ap * reach, 0, ap * 0.1); right.rotation.set(0, -ap * 0.8, 0);

    const alpha = show * (1 - seg(apart, [0.5, 1]));
    mats.forEach((m) => { m.opacity = alpha; m.depthWrite = alpha > 0.98; });

    // pages: hidden under the closed cover; fanned (desktop) or dealt one by one (phones) once it is open
    const inR = (x, y) => [x + cx, y + cy]; // screen-centred point -> right-group coords (before parting)
    pages.forEach((pg, i) => {
      pg.g.visible = open > 0.02;
      if (!pg.g.visible) return;
      const st = STACK(i);
      let x = st.x, y = st.y, z = st.z, rz = st.rz, sc = 1, lift = 0, a = 1;
      if (!mob) {
        const q = smooth(clamp01((fan - i * 0.16) / 0.6));
        const [tx2, ty2] = inR((i - 1) * PW * 0.92, 0.02);
        x += (tx2 - x) * q; y += (ty2 - y) * q; rz += ((1 - i) * 0.035 - rz) * q;
        sc = 1 - 0.1 * q; lift = Math.sin(Math.PI * q) * 0.35 + q * 0.12;
        z = st.z + lift;
        // as the halves part, the outer pages go with their half and the middle one rises away
        if (i === 0) x -= 2 * ap * reach; // it sits in the right group, so it has to cover twice the distance
        if (i === 1) y += ap * visH / S;
      } else {
        // dealt: each page comes up large and centred, then slides away to the left for the next one
        const q = fan * 3 - i;
        const up = smooth(clamp01(q / 0.35)), out = i < 2 ? smooth(clamp01((q - 1) / 0.3)) : 0;
        const [tx2, ty2] = inR(0, 0.06);
        const big = (0.88 * visW) / (PW * S);
        x += (tx2 - x) * up; y += (ty2 - y) * up; rz *= 1 - up;
        sc = 1 + (big - 1) * up; lift = up * 0.6;
        z = st.z + lift + Math.sin(Math.PI * clamp01(q / 0.35)) * 0.4;
        x -= out * (visW / S) * 1.1; rz += out * 0.25;
        a = 1 - clamp01((out - 0.55) / 0.45);
      }
      pg.g.position.set(x, y, z);
      pg.g.rotation.set(0, 0, rz);
      pg.g.scale.setScalar(sc);
      // renderOrder: the page that is lifting draws over the others
      pg.mesh.renderOrder = 40 + Math.round(lift * 20) * 3 + i;
      pg.shadow.renderOrder = pg.mesh.renderOrder - 1;
      pg.mat.opacity = alpha * a; pg.mat.depthWrite = alpha * a > 0.98;
      pg.sm.opacity = alpha * a * Math.min(1, lift * 2.5) * 0.7;
      pg.shadow.position.set(lift * 0.12, -lift * 0.18, -Math.min(lift, 0.4) - 0.004);
    });
    return rect;
  }

  return { group: root, update, rect };
}
