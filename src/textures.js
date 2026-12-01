import * as THREE from 'three';

export function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return [c, c.getContext('2d')];
}
export function canvasTex(c, srgb = true) {
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}
export function rr(g, x, y, w, h, r) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}

const C = {
  ink: '#2a2420', mut: '#8b8077', green: '#1f5c45', green2: '#3f8a6b', terra: '#c8643b', gold: '#b8913a',
  paper: '#fbf8f2', card: '#ffffff', line: '#ece5da',
};
// same faces as the page, so the laptop screen reads as part of the site
const SANS = 'Inter, "Helvetica Neue", Arial, sans-serif';
const SERIF = '"Inter Tight", "Helvetica Neue", Arial, sans-serif';

// ---------- small text label texture ----------
export function labelTexture(text, { color = '#f2f2f2', size = 54, weight = 600, w = 128, h = 128, font = SANS } = {}) {
  const [c, g] = makeCanvas(w, h);
  g.fillStyle = color;
  g.font = `${weight} ${size}px ${font}`;
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(text, w / 2, h / 2 + 3);
  return canvasTex(c);
}

// ---------- speaker grille (dots) ----------
export function grilleTexture() {
  const [c, g] = makeCanvas(64, 512);
  g.clearRect(0, 0, 64, 512);
  g.fillStyle = 'rgba(20,20,22,0.75)';
  for (let y = 6; y < 512; y += 9) for (let x = 6; x < 64; x += 9) {
    g.beginPath(); g.arc(x + ((y / 9) % 2) * 4, y, 1.7, 0, 7); g.fill();
  }
  return canvasTex(c);
}

// ---------- brushed metal roughness/colour noise ----------
export function brushedTexture(base = '#c8cbd0') {
  const [c, g] = makeCanvas(512, 512);
  g.fillStyle = base; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 2200; i++) {
    const y = Math.random() * 512;
    const a = Math.random() * 0.06;
    g.strokeStyle = Math.random() < 0.5 ? `rgba(255,255,255,${a})` : `rgba(0,0,0,${a})`;
    g.lineWidth = Math.random() * 1.2;
    g.beginPath(); g.moveTo(0, y); g.lineTo(512, y + (Math.random() - 0.5) * 2); g.stroke();
  }
  const t = canvasTex(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

// ---------- Laptop screen: workbook views (all figures are labelled sample data) ----------
export function createScreen() {
  const W = 1280, H = 832;
  const [c, g] = makeCanvas(W, H);
  const tex = canvasTex(c);
  const invoices = [
    ['INV-001', 'Client A', 'Paid'], ['INV-002', 'Client B', 'Paid'], ['INV-003', 'Client C', 'Sent'],
    ['INV-004', 'Client D', 'Overdue'], ['INV-005', 'Client E', 'Draft'],
  ];
  const flow = [
    'Agreement signed', 'Client record created in CRM', 'Billing details added',
    'Project space set up', 'First invoice drafted', 'Welcome email sent',
  ];
  const series = Array.from({ length: 26 }, (_, i) =>
    0.3 + 0.2 * Math.sin(i * 0.5) + i * 0.019 + Math.sin(i * 1.7) * 0.04);
  const ease = (x) => 1 - Math.pow(1 - Math.min(1, Math.max(0, x)), 3);

  function wrap(text, maxW) {
    const words = text.split(' '); const out = []; let cur = '';
    for (const w of words) {
      const t = cur ? cur + ' ' + w : w;
      if (g.measureText(t).width > maxW && cur) { out.push(cur); cur = w; } else cur = t;
    }
    if (cur) out.push(cur);
    return out.length ? out : [''];
  }

  function draw(time, power, bootT, mode = 'dash', modeT = 9) {
    g.clearRect(0, 0, W, H);
    if (!power) {
      const rg = g.createLinearGradient(0, 0, W, H);
      rg.addColorStop(0, '#16171a'); rg.addColorStop(0.45, '#0b0b0d'); rg.addColorStop(1, '#141518');
      g.fillStyle = rg; g.fillRect(0, 0, W, H);
      tex.needsUpdate = true; return;
    }
    // wallpaper-ish base
    g.fillStyle = '#f6f1e8'; g.fillRect(0, 0, W, H);

    if (bootT < 1.9) {
      const p = Math.min(1, bootT / 1.6);
      g.fillStyle = '#f6f1e8'; g.fillRect(0, 0, W, H);
      g.save(); g.translate(W / 2, H / 2 - 30);
      g.strokeStyle = C.line; g.lineWidth = 6;
      g.beginPath(); g.arc(0, 0, 58, 0, 7); g.stroke();
      g.strokeStyle = C.green; g.lineCap = 'round';
      g.beginPath(); g.arc(0, 0, 58, -Math.PI / 2, -Math.PI / 2 + p * Math.PI * 2); g.stroke();
      g.fillStyle = C.ink; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.font = `600 50px ${SERIF}`; g.fillText('RA', 0, 3);
      g.font = `600 36px ${SERIF}`; g.fillText('Workbook', 0, 116);
      g.font = `500 21px ${SANS}`; g.fillStyle = C.mut;
      const m = ['Opening general ledger…', 'Loading bank statement…', 'Loading billing tracker…', 'Ready'];
      g.fillText(m[Math.min(3, Math.floor(p * 4))], 0, 160);
      g.restore(); tex.needsUpdate = true; return;
    }
    const t = bootT - 1.9;
    if (mode === 'ledger' || mode === 'crm') {
      // shared chrome
      g.fillStyle = '#efe8dc'; g.fillRect(0, 0, W, 64);
      g.fillStyle = C.ink; g.font = `700 24px ${SANS}`; g.textAlign = 'left'; g.textBaseline = 'middle';
      g.fillText('Workbook', 32, 33);
      g.fillStyle = C.mut; g.font = `600 16px ${SANS}`;
      g.fillText(mode === 'ledger' ? 'Bank reconciliation' : 'CRM workflow  ·  New client', 190, 34);
      g.textAlign = 'right'; g.fillStyle = C.terra; g.fillText('Sample data', W - 32, 34); g.textAlign = 'left';
    }
    if (mode === 'ledger') {
      const rows = [
        ['01 Mar', 'Opening balance', '', '1,240,000'], ['03 Mar', 'Client payment · INV-001', '+', '185,500'],
        ['05 Mar', 'Office rent', '−', '96,000'], ['08 Mar', 'Supplier payment', '−', '142,300'],
        ['12 Mar', 'Client payment · INV-002', '+', '264,000'], ['15 Mar', 'Salaries', '−', '410,000'],
        ['19 Mar', 'Bank charges', '−', '2,150'], ['22 Mar', 'Client payment · INV-003', '+', '120,000'],
        ['27 Mar', 'Utilities', '−', '38,700'], ['31 Mar', 'Closing balance', '=', '1,120,350'],
      ];
      g.fillStyle = C.mut; g.font = `700 15px ${SANS}`;
      ['DATE', 'DESCRIPTION', '', 'AMOUNT (Rs)', 'STATUS'].forEach((h, i) => g.fillText(h, [48, 190, 760, 860, 1080][i], 108));
      rows.forEach((r, i) => {
        const y = 150 + i * 62;
        const k = Math.min(1, Math.max(0, modeT * 2.2 - i * 0.35));
        g.globalAlpha = 0.25 + 0.75 * Math.min(1, modeT * 3 - i * 0.2 > 0 ? 1 : 0.3);
        g.fillStyle = i % 2 ? '#fbf8f2' : '#fff'; g.fillRect(28, y - 26, W - 56, 56);
        g.fillStyle = C.ink; g.font = `600 18px ${SANS}`;
        g.fillText(r[0], 48, y + 2); g.fillText(r[1], 190, y + 2);
        g.fillStyle = r[2] === '+' ? C.green2 : r[2] === '−' ? C.terra : C.ink; g.fillText(r[2], 760, y + 2);
        g.fillStyle = C.ink; g.font = `700 19px ${SANS}`; g.fillText(r[3], 860, y + 2);
        g.globalAlpha = 1;
        if (k > 0) {
          g.fillStyle = `rgba(31,92,69,${0.12 * k})`; rr(g, 1068, y - 16, 150, 34, 17); g.fill();
          g.fillStyle = C.green; g.font = `700 15px ${SANS}`; g.fillText(k >= 1 ? '✓ Matched' : 'Checking…', 1088, y + 2);
        }
      });
      const done = Math.min(rows.length, Math.max(0, Math.floor(modeT * 2.2 / 0.35)));
      g.fillStyle = C.ink; g.font = `700 20px ${SANS}`;
      g.fillText(`${done} of ${rows.length} lines matched to the ledger`, 48, 800);
      g.fillStyle = '#e7dccb'; rr(g, 520, 790, 700, 12, 6); g.fill();
      if (done) { g.fillStyle = C.green; rr(g, 520, 790, 700 * (done / rows.length), 12, 6); g.fill(); }
      tex.needsUpdate = true; return;
    }
    if (mode === 'crm') {
      // onboarding automation: each step ticks off in order, like a workflow run
      const step = modeT / 0.45;
      flow.forEach((label, i) => {
        const y = 120 + i * 96, k = Math.min(1, Math.max(0, step - i));
        if (i) { g.fillStyle = k > 0 ? C.green : C.line; g.fillRect(105, y - 62, 4, 52); }
        g.fillStyle = k >= 1 ? C.green : '#fff'; g.beginPath(); g.arc(107, y, 22, 0, 7); g.fill();
        g.strokeStyle = k > 0 ? C.green : C.line; g.lineWidth = 3; g.stroke();
        if (k >= 1) { g.fillStyle = '#fff'; g.font = `700 20px ${SANS}`; g.textAlign = 'center'; g.fillText('✓', 107, y + 1); g.textAlign = 'left'; }
        g.globalAlpha = 0.35 + 0.65 * k;
        g.fillStyle = '#fff'; rr(g, 160, y - 32, 720, 64, 16); g.fill();
        g.strokeStyle = C.line; g.lineWidth = 2; g.stroke();
        g.fillStyle = C.ink; g.font = `600 22px ${SANS}`; g.fillText(label, 188, y + 1);
        g.fillStyle = k >= 1 ? C.green : C.mut; g.font = `700 16px ${SANS}`;
        g.textAlign = 'right'; g.fillText(k >= 1 ? 'Done' : k > 0 ? 'Running…' : 'Waiting', 856, y + 1); g.textAlign = 'left';
        g.globalAlpha = 1;
      });
      // trigger card on the right
      g.fillStyle = C.card; rr(g, 920, 88, 320, 300, 20); g.fill(); g.strokeStyle = C.line; g.stroke();
      g.fillStyle = C.mut; g.font = `600 15px ${SANS}`; g.fillText('Trigger', 948, 124);
      g.fillStyle = C.ink; g.font = `600 24px ${SERIF}`; g.fillText('Deal stage:', 948, 164); g.fillText('Closed won', 948, 196);
      g.fillStyle = C.mut; g.font = `600 15px ${SANS}`; g.fillText('Runs in', 948, 252);
      g.fillStyle = C.ink; g.font = `600 20px ${SANS}`; g.fillText('HubSpot → Dubsado', 948, 286);
      const allDone = step >= flow.length;
      g.fillStyle = allDone ? 'rgba(31,92,69,0.12)' : '#f3ede3'; rr(g, 948, 322, 264, 40, 12); g.fill();
      g.fillStyle = allDone ? C.green : C.mut; g.font = `700 16px ${SANS}`;
      g.fillText(allDone ? '✓ Client ready to bill' : 'Workflow running…', 964, 343);
      tex.needsUpdate = true; return;
    }

    // sidebar
    g.fillStyle = '#efe8dc'; g.fillRect(0, 0, 220, H);
    g.fillStyle = C.ink; g.font = `600 30px ${SERIF}`; g.textAlign = 'left'; g.textBaseline = 'middle';
    g.fillText('Workbook', 28, 52);
    g.fillStyle = C.terra; g.font = `700 14px ${SANS}`; g.fillText('Sample data', 30, 82);
    ['Overview', 'General ledger', 'Reconciliation', 'Billing', 'Expenses', 'Reports'].forEach((s, i) => {
      if (i === 0) { g.fillStyle = '#fff'; rr(g, 16, 118 + i * 52, 188, 40, 10); g.fill(); }
      g.fillStyle = i === 0 ? C.ink : C.mut; g.font = `${i === 0 ? 700 : 500} 17px ${SANS}`;
      g.fillText(s, 36, 138 + i * 52);
    });

    // header
    g.fillStyle = C.ink; g.font = `600 34px ${SERIF}`;
    g.fillText('Monthly report', 250, 58);
    g.fillStyle = C.mut; g.font = `500 17px ${SANS}`;
    g.fillText('Budget vs actual, cost tracking and open invoices', 250, 92);

    // KPIs (fictional business, amounts in Rs)
    const k = [
      ['Income', 'Rs ' + Math.round(1840 * ease(t / 1.2)).toLocaleString('en-US') + 'K', 'vs budget +3.0%'],
      ['Expenses', 'Rs ' + Math.round(1265 * ease(t / 1.2)).toLocaleString('en-US') + 'K', 'vs budget −1.4%'],
      ['Net profit', 'Rs ' + Math.round(575 * ease(t / 1.2)) + 'K', 'vs budget +12%'],
    ];
    k.forEach(([l, v, d], i) => {
      const x = 250 + i * 225, y = 120;
      g.fillStyle = C.card; rr(g, x, y, 210, 118, 18); g.fill();
      g.strokeStyle = C.line; g.lineWidth = 2; g.stroke();
      g.fillStyle = C.mut; g.font = `600 15px ${SANS}`; g.fillText(l, x + 20, y + 30);
      g.fillStyle = C.ink; g.font = `600 38px ${SERIF}`; g.fillText(v, x + 20, y + 72);
      g.fillStyle = C.green2; g.font = `700 14px ${SANS}`; g.fillText(d, x + 20, y + 102);
    });

    // chart card
    const cx = 250, cy = 258, cw = 660, ch = 330;
    g.fillStyle = C.card; rr(g, cx, cy, cw, ch, 20); g.fill(); g.strokeStyle = C.line; g.stroke();
    g.fillStyle = C.ink; g.font = `700 18px ${SANS}`; g.fillText('Net profit by month', cx + 24, cy + 36);
    g.fillStyle = C.mut; g.font = `500 14px ${SANS}`; g.fillText('Jan to Dec  ·  sample business', cx + 24, cy + 60);
    g.strokeStyle = '#f1ebe1'; g.lineWidth = 1.5;
    for (let i = 0; i < 5; i++) { g.beginPath(); g.moveTo(cx + 24, cy + 100 + i * 48); g.lineTo(cx + cw - 24, cy + 100 + i * 48); g.stroke(); }
    const prog = ease(t / 2.4);
    const n = Math.max(2, Math.floor(series.length * prog));
    const px = (i) => cx + 30 + (i / (series.length - 1)) * (cw - 60);
    const py = (v) => cy + ch - 30 - v * (ch - 120);
    const fill = g.createLinearGradient(0, cy + 90, 0, cy + ch);
    fill.addColorStop(0, 'rgba(31,92,69,0.22)'); fill.addColorStop(1, 'rgba(31,92,69,0)');
    g.beginPath(); g.moveTo(px(0), py(series[0]));
    for (let i = 1; i < n; i++) g.lineTo(px(i), py(series[i]));
    g.lineTo(px(n - 1), cy + ch - 24); g.lineTo(px(0), cy + ch - 24); g.closePath();
    g.fillStyle = fill; g.fill();
    g.beginPath(); g.moveTo(px(0), py(series[0]));
    for (let i = 1; i < n; i++) g.lineTo(px(i), py(series[i]));
    g.strokeStyle = C.green; g.lineWidth = 4; g.lineJoin = 'round'; g.stroke();
    const lx = px(n - 1), ly = py(series[n - 1]);
    g.fillStyle = C.terra; g.beginPath(); g.arc(lx, ly, 7, 0, 7); g.fill();
    g.strokeStyle = 'rgba(200,100,59,0.35)'; g.lineWidth = 2;
    g.beginPath(); g.arc(lx, ly, 12 + Math.sin(time * 4) * 3, 0, 7); g.stroke();

    // bars card
    const bx = 250, by = 606, bw = 660, bh = 200;
    g.fillStyle = C.card; rr(g, bx, by, bw, bh, 20); g.fill(); g.strokeStyle = C.line; g.stroke();
    g.fillStyle = C.ink; g.font = `700 18px ${SANS}`; g.fillText('Budget vs actual', bx + 24, by + 36);
    [0.6, 0.75, 0.52, 0.88, 0.7, 0.95, 0.66, 0.8, 0.9, 0.72, 0.85, 0.98].forEach((v, i) => {
      const kk = ease(t / 1.4 - i * 0.05);
      const h = v * 110 * kk, x = bx + 32 + i * 52;
      g.fillStyle = '#e7dccb'; rr(g, x, by + bh - 22 - h * 0.9, 18, h * 0.9, 5); g.fill();
      g.fillStyle = i % 4 === 3 ? C.terra : C.green; rr(g, x + 21, by + bh - 22 - h, 18, h, 5); g.fill();
    });

    // invoice tracker
    const ax = 930, ay = 120, aw = 320, ah = 686;
    g.fillStyle = '#fffdf9'; rr(g, ax, ay, aw, ah, 22); g.fill();
    g.strokeStyle = C.line; g.lineWidth = 2; g.stroke();
    g.fillStyle = C.ink; g.font = `700 18px ${SANS}`; g.fillText('Invoice tracker', ax + 24, ay + 40);
    const tone = { Paid: C.green, Sent: C.gold, Overdue: C.terra, Draft: C.mut };
    invoices.forEach(([no, who, st], i) => {
      const yy = ay + 84 + i * 104, kk = ease(t / 0.9 - i * 0.15);
      g.globalAlpha = kk;
      g.fillStyle = '#f6f1e8'; rr(g, ax + 18, yy, aw - 36, 88, 14); g.fill();
      g.fillStyle = C.ink; g.font = `700 17px ${SANS}`; g.fillText(no, ax + 36, yy + 30);
      g.fillStyle = C.mut; g.font = `500 16px ${SANS}`; g.fillText(who, ax + 36, yy + 60);
      g.fillStyle = tone[st]; g.font = `700 15px ${SANS}`;
      g.textAlign = 'right'; g.fillText(st, ax + aw - 36, yy + 30); g.textAlign = 'left';
      g.globalAlpha = 1;
    });
    g.fillStyle = C.mut; g.font = `500 15px ${SANS}`;
    g.fillText('Overdue items get a follow-up', ax + 24, ay + ah - 34);
    tex.needsUpdate = true;
  }
  return { tex, draw };
}

// ---------- chart cards for glass panels ----------
export function chartCardTexture(kind) {
  const [c, g] = makeCanvas(640, 400);
  g.clearRect(0, 0, 640, 400);
  g.textBaseline = 'middle'; g.textAlign = 'left';
  const title = { bars: 'Variance analysis', donut: 'Expense mix', line: 'DCF valuation' }[kind];
  g.fillStyle = C.ink; g.font = `600 34px ${SERIF}`; g.fillText(title, 36, 50);
  g.fillStyle = C.mut; g.font = `600 17px ${SANS}`; g.fillText('FY 2026 · auto-generated', 36, 86);
  if (kind === 'bars') {
    [0.5, 0.8, 0.35, 0.95, 0.6, 0.75, 0.45, 0.9].forEach((v, i) => {
      g.fillStyle = i % 3 === 2 ? C.terra : C.green;
      rr(g, 44 + i * 70, 360 - v * 220, 42, v * 220, 8); g.fill();
    });
  } else if (kind === 'donut') {
    const parts = [0.38, 0.24, 0.18, 0.2], cols = [C.green, C.terra, C.gold, '#9fb8a8'];
    let a = -Math.PI / 2;
    parts.forEach((p, i) => {
      g.strokeStyle = cols[i]; g.lineWidth = 44; g.lineCap = 'butt';
      g.beginPath(); g.arc(170, 245, 100, a, a + p * Math.PI * 2 - 0.03); g.stroke();
      a += p * Math.PI * 2;
      g.fillStyle = cols[i]; rr(g, 360, 160 + i * 50, 22, 22, 5); g.fill();
      g.fillStyle = C.ink; g.font = `600 22px ${SANS}`;
      g.fillText(['Payroll', 'Operations', 'Marketing', 'R&D'][i], 396, 172 + i * 50);
    });
  } else {
    g.strokeStyle = C.green; g.lineWidth = 6; g.lineJoin = 'round';
    g.beginPath();
    for (let i = 0; i <= 20; i++) {
      const x = 40 + i * 28, y = 350 - (Math.pow(i / 20, 1.6) * 190 + Math.sin(i) * 12);
      i ? g.lineTo(x, y) : g.moveTo(x, y);
    }
    g.stroke();
    g.fillStyle = C.terra; g.font = `600 44px ${SERIF}`; g.fillText('NPV $4.6M', 330, 150);
  }
  return canvasTex(c);
}

// ---------- Calculator LCD with real 7-segment digits ----------
const SEG = {
  '0': 'abcdef', '1': 'bc', '2': 'abged', '3': 'abgcd', '4': 'fgbc', '5': 'afgcd', '6': 'afgedc',
  '7': 'abc', '8': 'abcdefg', '9': 'abcdfg', '-': 'g', 'E': 'afged', 'r': 'eg', 'o': 'cdeg',
};
function drawDigit(g, ch, x, y, w, h, on, off) {
  const t = w * 0.2, sk = 0.08, p = t * 0.55, L = h / 2 - 2 * p;
  const segs = {
    a: [x + p, y, w - 2 * p, t, 'h'], g: [x + p, y + h / 2 - t / 2, w - 2 * p, t, 'h'], d: [x + p, y + h - t, w - 2 * p, t, 'h'],
    f: [x, y + p, t, L, 'v'], b: [x + w - t, y + p, t, L, 'v'],
    e: [x, y + h / 2 + p, t, L, 'v'], c: [x + w - t, y + h / 2 + p, t, L, 'v'],
  };
  const lit = SEG[ch] || '';
  g.save(); g.transform(1, 0, -sk, 1, (y + h) * sk, 0);
  for (const [k, [sx, sy, sw, sh2, o]] of Object.entries(segs)) {
    g.fillStyle = lit.includes(k) ? on : off;
    g.beginPath();
    if (o === 'h') {
      const r = sh2 / 2;
      g.moveTo(sx + r, sy); g.lineTo(sx + sw - r, sy); g.lineTo(sx + sw, sy + r); g.lineTo(sx + sw - r, sy + sh2); g.lineTo(sx + r, sy + sh2); g.lineTo(sx, sy + r);
    } else {
      const r = sw / 2;
      g.moveTo(sx + r, sy); g.lineTo(sx + sw, sy + r); g.lineTo(sx + sw, sy + sh2 - r); g.lineTo(sx + r, sy + sh2); g.lineTo(sx, sy + sh2 - r); g.lineTo(sx, sy + r);
    }
    g.closePath(); g.fill();
  }
  g.restore();
}
export function createLCD() {
  const [c, g] = makeCanvas(768, 220);
  const tex = canvasTex(c);
  function draw(expr, value) {
    const bg = g.createLinearGradient(0, 0, 0, 220);
    bg.addColorStop(0, '#c3cbb6'); bg.addColorStop(1, '#aab49c');
    g.fillStyle = bg; g.fillRect(0, 0, 768, 220);
    // inner shadow
    const sh = g.createLinearGradient(0, 0, 0, 40);
    sh.addColorStop(0, 'rgba(0,0,0,0.22)'); sh.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = sh; g.fillRect(0, 0, 768, 40);
    g.fillStyle = 'rgba(30,36,28,0.55)'; g.font = `600 22px ${SANS}`; g.textAlign = 'left'; g.textBaseline = 'middle';
    g.fillText(expr ? expr.slice(-34) : '', 26, 30);
    // digits right aligned, 12 places
    const on = '#1d2219', off = 'rgba(40,50,35,0.07)';
    const s = value === 'Error' ? 'Error' : value;
    const chars = []; // {ch, dot, comma}
    for (const ch of s) {
      if (ch === '.') { if (chars.length) chars[chars.length - 1].dot = true; else chars.push({ ch: '0', dot: true }); }
      else if (ch === ',') { if (chars.length) chars[chars.length - 1].comma = true; }
      else chars.push({ ch: ch === 'E' ? 'E' : ch === 'r' ? 'r' : ch === 'o' ? 'o' : ch });
    }
    const N = 12, dw = 46, dh = 112, gap = 13, right = 744, top = 66;
    for (let i = 0; i < N; i++) {
      const idx = chars.length - N + i;
      const x = right - (N - i) * (dw + gap);
      const item = idx >= 0 ? chars[idx] : null;
      drawDigit(g, item ? item.ch : ' ', x, top, dw, dh, on, off);
      g.fillStyle = item && item.dot ? on : off;
      g.beginPath(); g.arc(x + dw + 5, top + dh - 4, 4.5, 0, 7); g.fill();
      if (item && item.comma) { g.fillStyle = on; g.beginPath(); g.moveTo(x + dw + 3, top + dh + 2); g.lineTo(x + dw + 9, top + dh + 2); g.lineTo(x + dw + 2, top + dh + 16); g.closePath(); g.fill(); }
    }
    tex.needsUpdate = true;
  }
  return { tex, draw };
}

// soft round sprite (steam / dust)
export function softSprite() {
  const [c, g] = makeCanvas(128, 128);
  const rg = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  rg.addColorStop(0, 'rgba(255,255,255,0.9)'); rg.addColorStop(0.4, 'rgba(255,255,255,0.35)'); rg.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = rg; g.fillRect(0, 0, 128, 128);
  return canvasTex(c);
}

// keyboard legends: one atlas texture + one merged mesh of quads, each quad sits on its key
// keyY: centre height of the key caps; per-key quad offsets are stored so keys can move independently
export function keyboardLegendMesh(keys, y, keyY = y) {
  const labeled = keys.filter((k) => k.label);
  const quads = [];
  const cols = 10, cell = 96, rows = Math.ceil(labeled.length / cols);
  const [c, g] = makeCanvas(cols * cell, rows * cell);
  g.clearRect(0, 0, c.width, c.height);
  g.fillStyle = 'rgba(238,238,240,0.95)';
  g.textBaseline = 'middle';
  const pos = [], uv = [], idx = [];
  labeled.forEach((k, i) => {
    const cx = (i % cols) * cell, cy = Math.floor(i / cols) * cell;
    const small = k.label.length > 1 && !/[▲▼◀▶]/.test(k.label);
    if (small) { g.font = `600 22px ${SANS}`; g.textAlign = 'left'; g.fillText(k.label, cx + 8, cy + cell - 18); }
    else { g.font = `500 ${k.label.length > 1 ? 26 : 40}px ${SANS}`; g.textAlign = 'center'; g.fillText(k.label, cx + cell / 2, cy + cell / 2 + 2); }
    // quad: square, side = key depth; small labels anchored bottom-left of key
    const s = k.d * 0.95;
    const qx = small ? k.x - k.w / 2 + s / 2 : k.x;
    const x0 = qx - s / 2, x1 = qx + s / 2, z0 = k.z - s / 2, z1 = k.z + s / 2;
    const b = pos.length / 3;
    pos.push(x0, y, z0, x1, y, z0, x1, y, z1, x0, y, z1);
    const dy = y - keyY;
    quads.push({ ki: keys.indexOf(k), b, off: [[x0, z0], [x1, z0], [x1, z1], [x0, z1]].map(([px, pz]) => new THREE.Vector3(px - k.x, dy, pz - k.z)) });
    const u0 = cx / c.width, u1 = (cx + cell) / c.width, v0 = 1 - cy / c.height, v1 = 1 - (cy + cell) / c.height;
    uv.push(u0, v0, u1, v0, u1, v1, u0, v1);
    idx.push(b, b + 2, b + 1, b, b + 3, b + 2);
  });
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  geo.userData.quads = quads;
  return new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: canvasTex(c), transparent: true, depthWrite: false }));
}
