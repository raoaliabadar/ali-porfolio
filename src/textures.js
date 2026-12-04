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

// repeatable pseudo-random number in 0..1 for a pair of numbers
const hash = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };

const C = {
  ink: '#17201c', mut: '#6f7a75', green: '#1f5c45', green2: '#3f8a6b', terra: '#5fa585', gold: '#a9cdbb',
  paper: '#fafbfa', card: '#ffffff', line: '#e6ebe8',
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

  // crack overlay, or null: { net, c, dead } where net = { impact: [x, y], segs, chips } in canvas px (see laptop.js),
  // c = how far the cracks have run (0..1), dead = how far the panel has died (0..1)
  let crack = null;
  const setCrack = (v) => { crack = v; };
  const poly = (pts) => { g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); };
  const CRACK_W = [0.9, 1.6, 2.6];
  // strokes the born segments of one width class at a time (one path per class keeps it fast)
  function strokeCracks(segs, c, style, wk, wadd, off, pick) {
    g.strokeStyle = style;
    CRACK_W.forEach((w, wc) => {
      g.lineWidth = w * wk + wadd; g.beginPath();
      segs.forEach((s) => {
        if (s.wc !== wc || s.b > c || !pick(s)) return;
        g.moveTo(s.x0 + off, s.y0 + off); g.lineTo(s.x1 + off, s.y1 + off);
      });
      g.stroke();
    });
  }
  function draw(time, power, bootT, mode = 'dash', modeT = 9) {
    drawBase(time, power, bootT, mode, modeT);
    if (!crack) return;
    const { net, c, dead = 0 } = crack, [ix, iy] = net.impact;
    if (dead > 0) drawDeadPanel(time, net, dead);
    // glass chips round the impact each tilt a little, so each catches the light differently;
    // a chip that has fallen out leaves a black hole with a bright broken edge
    net.chips.forEach((ch) => {
      if (ch.b > c) return;
      poly(ch.poly);
      if (ch.out) {
        g.fillStyle = '#010102'; g.fill();
        g.strokeStyle = 'rgba(235,245,250,0.75)'; g.lineWidth = 1.2; g.stroke();
      } else { g.fillStyle = `rgba(235,245,250,${ch.a})`; g.fill(); }
    });
    // cracks: a soft dark line, a crisp shadow, then a bright refraction line whose brightness varies along the crack
    g.lineCap = 'round'; g.lineJoin = 'round';
    strokeCracks(net.segs, c, 'rgba(0,0,0,0.16)', 1, 3, 0.6, () => true);
    strokeCracks(net.segs, c, 'rgba(0,0,0,0.62)', 1, 0.6, 0.8, () => true);
    const lit = 1 - dead * 0.35;
    [0.4, 0.7, 1].forEach((lv, l) => strokeCracks(net.segs, c, `rgba(255,255,255,${(lv * lit).toFixed(2)})`, 0.7, 0.2, 0, (s) => s.l === l));
    // crushed glass right at the impact
    const rb = 30 * Math.min(1, c * 10);
    const burst = g.createRadialGradient(ix, iy, 0, ix, iy, rb + 1);
    burst.addColorStop(0, 'rgba(255,255,255,0.95)'); burst.addColorStop(0.35, 'rgba(240,248,252,0.6)'); burst.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = burst; g.beginPath(); g.arc(ix, iy, rb + 1, 0, 7); g.fill();
    tex.needsUpdate = true;
  }
  // a broken LCD: liquid crystal leaks out along the cracks as black ink with a rainbow fringe, rows of the
  // picture tear and slip, stuck coloured columns flicker, then the backlight gives out
  function drawDeadPanel(time, net, dead) {
    const [ix, iy] = net.impact;
    // tearing: a few bands of the picture shift sideways, changing every few frames
    if (dead < 0.55) {
      const fr = Math.floor(time * 14);
      for (let i = 0; i < 4; i++) {
        if (hash(i, fr) > 0.35 + dead) continue;
        const y = hash(fr, i * 3.3) * H, h = 4 + hash(i * 1.7, fr) * 46, dx = (hash(fr * 0.3, i) - 0.5) * 120 * Math.min(1, dead * 4);
        g.drawImage(c, 0, y, W, h, dx, y, W, h);
      }
    }
    // ink along the cracks: wide near the impact, thinning out, spreading further as the panel dies
    const R = 50 + 260 * ease(Math.min(1, dead * 1.4));
    const ink = net.segs.filter((s) => s.d < R && s.wc > 0);
    g.lineCap = 'round'; g.lineJoin = 'round';
    [[0, 'rgba(110,80,190,0.16)', 9], [1, 'rgba(60,200,230,0.12)', 4], [2, 'rgba(2,2,4,0.94)', 0]].forEach(([, col, extra]) => {
      g.strokeStyle = col;
      for (let band = 0; band < 4; band++) {
        const w = 15 * (1 - (band + 0.5) / 4) * Math.min(1, dead * 3) + 1;
        g.lineWidth = w + extra; g.beginPath();
        ink.forEach((s) => {
          if (Math.min(3, Math.floor((s.d / R) * 4)) !== band) return;
          g.moveTo(s.x0, s.y0); g.lineTo(s.x1, s.y1);
        });
        g.stroke();
      }
    });
    // the black pool at the impact, ragged at the edge
    const pr = 18 + 105 * ease(Math.min(1, dead * 1.3));
    const halo = g.createRadialGradient(ix, iy, pr * 0.5, ix, iy, pr * 2.2);
    halo.addColorStop(0, 'rgba(0,0,0,0.55)'); halo.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = halo; g.beginPath(); g.arc(ix, iy, pr * 2.2, 0, 7); g.fill();
    const rim = [];
    for (let i = 0; i < 40; i++) { const a = (i / 40) * 6.283, r = pr * (0.62 + 0.5 * hash(i, 4.4) + 0.2 * hash(i * 0.5 | 0, 8.1)); rim.push([ix + Math.cos(a) * r, iy + Math.sin(a) * r * 0.85]); }
    poly(rim);
    g.strokeStyle = 'rgba(110,80,190,0.18)'; g.lineWidth = 8; g.stroke();
    g.fillStyle = '#010103'; g.fill();
    // stuck columns of single colours, coming on one by one and flickering
    const cols = ['#ff2bd6', '#28ff8a', '#ffffff', '#2b7bff', '#ffe23d'];
    for (let i = 0; i < 11; i++) {
      if (hash(i, 5.5) > dead * 2.4) continue;
      const x = (hash(i, 9.9) * W) | 0, w = 1 + ((hash(i, 2.2) * 5) | 0);
      g.globalAlpha = 0.5 + 0.5 * Math.sin(time * 37 + i * 2.1);
      g.fillStyle = cols[i % cols.length]; g.fillRect(x, 0, w, H);
    }
    g.globalAlpha = 1;
    // the backlight flickers, then goes out (the cracks stay visible on the dark glass)
    const flicker = dead > 0.3 && dead < 0.5 && Math.sin(time * 70) > 0.6 ? 0.45 : 0;
    g.fillStyle = `rgba(2,2,3,${Math.min(0.97, Math.max(flicker, (dead - 0.42) / 0.38))})`;
    g.fillRect(0, 0, W, H);
  }
  // ---------- boot screen: dark green, the monogram draws itself, the name rises letter by letter ----------
  const BOOT_END = 3.3, BOOT_OUT = 0.6;
  const NAME = 'Rao Ali Badar';
  const k01 = (x) => Math.min(1, Math.max(0, x));
  function drawBoot(bt) {
    // the panel lights from black into a deep green glow
    g.fillStyle = '#040605'; g.fillRect(0, 0, W, H);
    g.globalAlpha = k01(bt / 0.5);
    const bg = g.createRadialGradient(W / 2, H * 0.42, 40, W / 2, H * 0.5, W * 0.75);
    bg.addColorStop(0, '#2a7656'); bg.addColorStop(0.45, '#17493a'); bg.addColorStop(1, '#0a1e17');
    g.fillStyle = bg; g.fillRect(0, 0, W, H);
    // a soft band of light passes across once
    const sweep = k01((bt - 0.2) / 1.6);
    if (sweep > 0 && sweep < 1) {
      const sx = -300 + sweep * (W + 600);
      const lg = g.createLinearGradient(sx - 220, 0, sx + 220, 0);
      lg.addColorStop(0, 'rgba(255,255,255,0)'); lg.addColorStop(0.5, 'rgba(200,255,225,0.10)'); lg.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = lg; g.fillRect(0, 0, W, H);
    }
    g.globalAlpha = 1;

    const cx = W / 2, cy = H / 2 - 110;
    // monogram: the rounded square is drawn as a line, then fills, then "RA" fades in
    const m = ease((bt - 0.25) / 0.9), S = 132, R = 34;
    if (m > 0) {
      g.save(); g.translate(cx, cy); g.scale(0.86 + 0.14 * m, 0.86 + 0.14 * m);
      const fillIn = k01((bt - 0.95) / 0.4);
      if (fillIn > 0) { g.fillStyle = `rgba(168,224,195,${0.16 * fillIn})`; rr(g, -S / 2, -S / 2, S, S, R); g.fill(); }
      const perim = 4 * (S - 2 * R) + 2 * Math.PI * R;
      g.setLineDash([perim]); g.lineDashOffset = perim * (1 - m);
      g.strokeStyle = '#a8e0c3'; g.lineWidth = 5; g.lineCap = 'round';
      rr(g, -S / 2, -S / 2, S, S, R); g.stroke();
      g.setLineDash([]);
      const ra = k01((bt - 0.8) / 0.4);
      g.globalAlpha = ra; g.fillStyle = '#ffffff'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.font = `600 58px ${SERIF}`; g.fillText('RA', 0, 4 + 10 * (1 - ra));
      g.globalAlpha = 1; g.restore();
    }

    // the name: each letter rises and fades in, left to right
    g.font = `600 74px ${SERIF}`; g.textBaseline = 'alphabetic'; g.textAlign = 'left';
    const widths = [...NAME].map((ch) => g.measureText(ch).width), total = widths.reduce((p, q) => p + q, 0) - 2 * (NAME.length - 1);
    let x = cx - total / 2;
    [...NAME].forEach((ch, i) => {
      const e = ease((bt - 1.05 - i * 0.045) / 0.4);
      g.globalAlpha = e; g.fillStyle = '#ffffff';
      g.fillText(ch, x, cy + 170 + 34 * (1 - e));
      x += widths[i] - 2;
    });
    // subtitle, letter-spaced
    const st = ease((bt - 1.75) / 0.5);
    g.globalAlpha = st; g.fillStyle = '#a8e0c3'; g.textAlign = 'center';
    g.font = `600 21px ${SANS}`;
    const sub = 'A C C O U N T I N G   &   F I N A N C E';
    g.fillText(sub, cx, cy + 222 + 10 * (1 - st));
    g.globalAlpha = 1;

    // loading bar with what it is opening, then "Ready"
    const lp = k01((bt - 1.6) / 1.4);
    if (bt > 1.5) {
      const bw = 300, by = cy + 300;
      g.globalAlpha = k01((bt - 1.5) / 0.3);
      g.fillStyle = 'rgba(255,255,255,0.14)'; rr(g, cx - bw / 2, by, bw, 6, 3); g.fill();
      g.fillStyle = '#a8e0c3'; rr(g, cx - bw / 2, by, Math.max(6, bw * ease(lp)), 6, 3); g.fill();
      const msgs = ['Opening general ledger', 'Loading bank statement', 'Loading billing tracker', 'Ready ✓'];
      g.fillStyle = lp >= 1 ? '#ffffff' : 'rgba(255,255,255,0.62)';
      g.font = `500 19px ${SANS}`; g.textBaseline = 'middle';
      g.fillText(msgs[lp >= 1 ? 3 : Math.min(2, Math.floor(lp * 3))], cx, by + 40);
      g.globalAlpha = 1;
    }
    g.textAlign = 'left'; g.textBaseline = 'middle';
  }

  function drawBase(time, power, bootT, mode, modeT) {
    g.clearRect(0, 0, W, H);
    if (!power) {
      const rg = g.createLinearGradient(0, 0, W, H);
      rg.addColorStop(0, '#16171a'); rg.addColorStop(0.45, '#0b0b0d'); rg.addColorStop(1, '#141518');
      g.fillStyle = rg; g.fillRect(0, 0, W, H);
      tex.needsUpdate = true; return;
    }
    if (bootT < BOOT_END) { drawBoot(bootT); tex.needsUpdate = true; return; }
    drawContent(bootT - BOOT_END, mode, modeT, time);
    // the boot screen slides up and away, uncovering the dashboard as it builds
    const k = (bootT - BOOT_END) / BOOT_OUT;
    if (k < 1) {
      const e = k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
      g.save(); g.translate(0, -H * e); drawBoot(BOOT_END); g.restore();
      g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(0, H * (1 - e) - 2, W, 4);
    }
    tex.needsUpdate = true;
  }
  function drawContent(t, mode, modeT, time) {
    g.fillStyle = '#f6f8f7'; g.fillRect(0, 0, W, H);
    if (mode === 'ledger' || mode === 'crm') {
      // shared chrome
      g.fillStyle = '#eef2f0'; g.fillRect(0, 0, W, 64);
      g.fillStyle = C.ink; g.font = `700 24px ${SANS}`; g.textAlign = 'left'; g.textBaseline = 'middle';
      g.fillText('Workbook', 32, 33);
      g.fillStyle = C.mut; g.font = `600 16px ${SANS}`;
      g.fillText(mode === 'ledger' ? 'Bank reconciliation' : 'CRM workflow  ·  New client', 190, 34);
      g.textAlign = 'right'; g.fillStyle = C.terra; g.fillText('Sample data', W - 32, 34); g.textAlign = 'left';
    }
    if (mode === 'ledger') {
      const rows = [
        ['01 Mar', 'Opening balance', '', '1,240,000'], ['03 Mar', 'Client payment · INV-001', '+', '185,500'],
        ['05 Mar', 'Office rent', '−', '96,000'], ['12 Mar', 'Client payment · INV-002', '+', '264,000'],
        ['15 Mar', 'Salaries', '−', '410,000'], ['22 Mar', 'Client payment · INV-003', '+', '120,000'],
        ['31 Mar', 'Closing balance', '=', '1,303,500'],
      ];
      g.fillStyle = C.mut; g.font = `700 15px ${SANS}`;
      ['DATE', 'DESCRIPTION', '', 'AMOUNT (Rs)', 'STATUS'].forEach((h, i) => g.fillText(h, [48, 190, 760, 860, 1080][i], 108));
      rows.forEach((r, i) => {
        const y = 158 + i * 82;
        const k = Math.min(1, Math.max(0, modeT * 2.2 - i * 0.35));
        g.globalAlpha = 0.25 + 0.75 * Math.min(1, modeT * 3 - i * 0.2 > 0 ? 1 : 0.3);
        g.fillStyle = i % 2 ? '#fafbfa' : '#fff'; g.fillRect(28, y - 32, W - 56, 68);
        g.fillStyle = C.ink; g.font = `600 22px ${SANS}`;
        g.fillText(r[0], 48, y + 2); g.fillText(r[1], 190, y + 2);
        g.fillStyle = r[2] === '+' ? C.green2 : r[2] === '−' ? C.terra : C.ink; g.fillText(r[2], 760, y + 2);
        g.fillStyle = C.ink; g.font = `700 23px ${SANS}`; g.fillText(r[3], 860, y + 2);
        g.globalAlpha = 1;
        if (k > 0) {
          g.fillStyle = `rgba(31,92,69,${0.12 * k})`; rr(g, 1068, y - 16, 150, 34, 17); g.fill();
          g.fillStyle = C.green; g.font = `700 15px ${SANS}`; g.fillText(k >= 1 ? '✓ Matched' : 'Checking…', 1088, y + 2);
        }
      });
      const done = Math.min(rows.length, Math.max(0, Math.floor(modeT * 2.2 / 0.35)));
      g.fillStyle = C.ink; g.font = `700 20px ${SANS}`;
      g.fillText(`${done} of ${rows.length} lines matched to the ledger`, 48, 800);
      g.fillStyle = '#dfe6e2'; rr(g, 520, 790, 700, 12, 6); g.fill();
      if (done) { g.fillStyle = C.green; rr(g, 520, 790, 700 * (done / rows.length), 12, 6); g.fill(); }
      return;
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
      g.fillStyle = allDone ? 'rgba(31,92,69,0.12)' : '#f1f4f2'; rr(g, 948, 322, 264, 40, 12); g.fill();
      g.fillStyle = allDone ? C.green : C.mut; g.font = `700 16px ${SANS}`;
      g.fillText(allDone ? '✓ Client ready to bill' : 'Workflow running…', 964, 343);
      return;
    }

    drawDash(t, time);
  }

  // ---------- dashboard: one sample business, numbers drift a little so it reads as live ----------
  const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const REV = [128, 134, 141, 138, 152, 160, 168, 163, 171, 178, 184, 190];
  const EXP = [96, 99, 104, 101, 108, 112, 116, 113, 118, 121, 124, 127];
  const MIX = [['Payroll', 0.46, C.green], ['Rent', 0.18, C.terra], ['Software', 0.12, C.gold], ['Other', 0.24, '#9fb8a8']];
  const card = (x, y, w, h) => { g.fillStyle = C.card; rr(g, x, y, w, h, 18); g.fill(); g.strokeStyle = C.line; g.lineWidth = 2; g.stroke(); };
  const text = (s, x, y, size, col = C.mut, weight = 600, font = SANS) => { g.fillStyle = col; g.font = `${weight} ${size}px ${font}`; g.fillText(s, x, y); };
  const spark = (x, y, w, h, fn, col, prog) => {
    g.beginPath();
    for (let i = 0; i <= 20 * prog; i++) { const px = x + (i / 20) * w, py = y + h - fn(i) * h; i ? g.lineTo(px, py) : g.moveTo(px, py); }
    g.strokeStyle = col; g.lineWidth = 3; g.lineJoin = 'round'; g.stroke();
  };

  function drawDash(t, time) {
    g.textAlign = 'left'; g.textBaseline = 'middle';
    // top bar
    g.fillStyle = '#fafbfa'; g.fillRect(0, 0, W, 66);
    g.fillStyle = C.line; g.fillRect(0, 65, W, 2);
    g.fillStyle = C.green; rr(g, 22, 13, 40, 40, 11); g.fill();
    g.textAlign = 'center'; text('RA', 42, 34, 17, '#fff', 700); g.textAlign = 'left';
    text('Dashboard', 80, 34, 24, C.ink, 600, SERIF);
    g.fillStyle = 'rgba(95,165,133,0.12)'; rr(g, W - 290, 18, 128, 32, 16); g.fill();
    text('Sample data', W - 274, 35, 15, C.terra, 700);
    const pulse = 0.5 + 0.5 * Math.sin(time * 4);
    g.fillStyle = `rgba(63,138,107,${0.25 * pulse})`; g.beginPath(); g.arc(W - 136, 34, 11, 0, 7); g.fill();
    g.fillStyle = C.green2; g.beginPath(); g.arc(W - 136, 34, 5, 0, 7); g.fill();
    text('Live', W - 120, 35, 16, C.ink, 700);
    g.fillStyle = '#dfe6e2'; g.beginPath(); g.arc(W - 44, 34, 18, 0, 7); g.fill();

    // icon rail (no labels)
    g.fillStyle = '#eef2f0'; g.fillRect(0, 67, 78, H - 67);
    for (let i = 0; i < 6; i++) {
      const y = 92 + i * 62;
      if (i === 0) { g.fillStyle = C.green; rr(g, 19, y, 40, 40, 11); g.fill(); }
      g.fillStyle = i === 0 ? '#fff' : '#a3b0aa';
      if (i % 3 === 0) [0, 1, 2].forEach((k) => g.fillRect(29 + k * 8, y + 28 - (k + 1) * 5, 5, (k + 1) * 5));
      else if (i % 3 === 1) [0, 1, 2].forEach((k) => g.fillRect(28, y + 12 + k * 7, 22 - k * 5, 3));
      else { g.beginPath(); g.arc(39, y + 20, 9, 0, 7); g.lineWidth = 3; g.strokeStyle = g.fillStyle; g.stroke(); }
    }

    const grow = ease(t / 1.4);
    // KPI tiles
    const kpis = [
      ['Revenue · Mar', 184, 'K', '+3.4%', C.green, (i) => 0.3 + i * 0.025 + Math.sin(i * 0.9 + time * 0.6) * 0.08],
      ['Expenses · Mar', 124, 'K', '+2.5%', C.terra, (i) => 0.35 + i * 0.015 + Math.sin(i * 1.3 + time * 0.5) * 0.07],
      ['Net profit · Mar', 60, 'K', '+5.3%', C.green, (i) => 0.25 + i * 0.03 + Math.sin(i * 0.7 + time * 0.7) * 0.08],
      ['Cash in bank', 1.30, 'M', 'reconciled', C.gold, (i) => 0.45 + Math.sin(i * 0.5 + time * 0.4) * 0.15],
    ];
    kpis.forEach(([l, v, unit, d, col, fn], i) => {
      const x = 100 + i * 292, y = 86, w = 274;
      card(x, y, w, 132);
      text(l, x + 20, y + 30, 16);
      const live = v * grow * (1 + Math.sin(time * 0.8 + i * 2) * 0.004);
      text('Rs ' + (unit === 'M' ? live.toFixed(2) : Math.round(live)) + unit, x + 20, y + 76, 38, C.ink, 600, SERIF);
      g.fillStyle = col === C.terra ? 'rgba(95,165,133,0.12)' : col === C.gold ? 'rgba(95,165,133,0.14)' : 'rgba(31,92,69,0.1)';
      rr(g, x + 20, y + 98, d.length * 9 + 22, 24, 12); g.fill();
      text(d, x + 31, y + 111, 14, col, 700);
      spark(x + w - 104, y + 70, 86, 46, fn, col, grow);
    });

    // revenue vs expenses
    const mx = 100, my = 238, mw = 744, mh = 334;
    card(mx, my, mw, mh);
    text('Revenue vs expenses', mx + 24, my + 34, 20, C.ink, 700);
    g.fillStyle = C.green; g.beginPath(); g.arc(mx + mw - 220, my + 34, 6, 0, 7); g.fill(); text('Revenue', mx + mw - 208, my + 35, 15);
    g.fillStyle = '#c9d6cf'; g.beginPath(); g.arc(mx + mw - 116, my + 34, 6, 0, 7); g.fill(); text('Expenses', mx + mw - 104, my + 35, 15);
    const base = my + mh - 46, top = my + 72, scale = (base - top) / 200;
    g.strokeStyle = '#edf1ef'; g.lineWidth = 1.5;
    for (let i = 0; i < 4; i++) { const y = base - i * 50 * scale; g.beginPath(); g.moveTo(mx + 24, y); g.lineTo(mx + mw - 24, y); g.stroke(); }
    const slot = (mw - 48) / 12, hi = t > 2.2 ? Math.floor((time / 1.8) % 12) : -1;
    const val = (arr, i) => arr[i] * ease(t / 1.4 - i * 0.05) * (1 + Math.sin(time * 0.9 + i) * 0.025);
    const pts = [];
    MON.forEach((m, i) => {
      const x = mx + 24 + i * slot;
      if (i === hi) { g.fillStyle = 'rgba(31,92,69,0.06)'; rr(g, x + 2, top - 6, slot - 4, base - top + 30, 10); g.fill(); }
      const r = val(REV, i) * scale, e = val(EXP, i) * scale;
      g.fillStyle = C.green; rr(g, x + slot / 2 - 17, base - r, 16, r, 5); g.fill();
      g.fillStyle = '#c9d6cf'; rr(g, x + slot / 2 + 1, base - e, 16, e, 5); g.fill();
      pts.push([x + slot / 2, base - (val(REV, i) - val(EXP, i)) * scale * 2.4]);
      g.textAlign = 'center'; text(m[0], x + slot / 2, base + 22, 14, i === hi ? C.ink : C.mut, i === hi ? 700 : 600); g.textAlign = 'left';
    });
    g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
    g.strokeStyle = C.terra; g.lineWidth = 3; g.setLineDash([2, 7]); g.lineCap = 'round'; g.stroke(); g.setLineDash([]); g.lineCap = 'butt';
    if (hi >= 0) {
      const x = mx + 24 + hi * slot + slot / 2, y = base - val(REV, hi) * scale;
      const tx = Math.min(mx + mw - 190, Math.max(mx + 30, x - 85)), ty = Math.max(top - 2, y - 104);
      g.fillStyle = C.ink; rr(g, tx, ty, 170, 84, 12); g.fill();
      text(MON[hi] + ' · sample', tx + 16, ty + 22, 14, '#c6cfcb', 600);
      text('In  Rs ' + REV[hi] + 'K', tx + 16, ty + 46, 17, '#bfe3cf', 700);
      text('Out Rs ' + EXP[hi] + 'K', tx + 16, ty + 68, 17, '#e3ece8', 700);
      // pointer glides to the hovered month
      const k = ease(((time % 1.8) / 1.8) * 3);
      const px0 = mx + 24 + ((hi + 11) % 12) * slot + slot / 2;
      const cx = px0 + (x - px0) * k, cy = y + 30;
      g.save(); g.translate(cx, cy); g.fillStyle = '#fff'; g.strokeStyle = C.ink; g.lineWidth = 2;
      g.beginPath(); g.moveTo(0, 0); g.lineTo(0, 24); g.lineTo(6, 18); g.lineTo(11, 28); g.lineTo(15, 26); g.lineTo(10, 16); g.lineTo(18, 16); g.closePath(); g.fill(); g.stroke(); g.restore();
    }

    // expense mix
    const dx = 862, dy = 238, dw = 394, dh = 334;
    card(dx, dy, dw, dh);
    text('Expense mix · Mar', dx + 24, dy + 34, 20, C.ink, 700);
    const ccx = dx + 112, ccy = dy + 192, sweep = ease(t / 1.6);
    let a0 = -Math.PI / 2 + Math.sin(time * 0.3) * 0.05;
    MIX.forEach(([name, p, col], i) => {
      const a1 = a0 + p * Math.PI * 2 * sweep;
      g.strokeStyle = col; g.lineWidth = 30; g.beginPath(); g.arc(ccx, ccy, 74, a0 + 0.03, a1 - 0.03); g.stroke();
      a0 = a1;
      const ly = dy + 118 + i * 46;
      g.fillStyle = col; rr(g, dx + 222, ly - 8, 16, 16, 4); g.fill();
      text(name, dx + 248, ly + 1, 16, C.ink, 600);
      g.textAlign = 'right'; text(Math.round(p * 100) + '%', dx + dw - 24, ly + 1, 16, C.mut, 700); g.textAlign = 'left';
    });
    g.textAlign = 'center'; text('Rs 124K', ccx, ccy - 2, 24, C.ink, 600, SERIF); text('total', ccx, ccy + 24, 14); g.textAlign = 'left';

    // month-end close checklist
    const by = 592, bh = 216;
    card(100, by, 372, bh);
    text('March close', 124, by + 34, 20, C.ink, 700);
    const tasks = ['Bank reconciliation', 'Accruals', 'Payroll', 'Management report'];
    const done = Math.min(4, 1 + Math.floor((time % 10) / 2.2));
    g.fillStyle = '#eef2f0'; rr(g, 270, by + 27, 178, 12, 6); g.fill();
    g.fillStyle = C.green; rr(g, 270, by + 27, 178 * (done / 4), 12, 6); g.fill();
    tasks.forEach((s, i) => {
      const y = by + 76 + i * 36, ok = i < done;
      g.fillStyle = ok ? C.green : '#fff'; g.strokeStyle = ok ? C.green : '#cdd6d1'; g.lineWidth = 2;
      rr(g, 124, y - 11, 22, 22, 6); g.fill(); g.stroke();
      if (ok) { g.strokeStyle = '#fff'; g.lineWidth = 3; g.beginPath(); g.moveTo(129, y); g.lineTo(134, y + 5); g.lineTo(141, y - 5); g.stroke(); }
      text(s, 160, y + 1, 17, ok ? C.ink : C.mut, 600);
    });

    // invoices
    card(490, by, 372, bh);
    text('Invoices', 514, by + 34, 20, C.ink, 700);
    const paid = (time % 8) > 5.2;
    [['INV-004', paid ? 'Paid' : 'Overdue'], ['INV-005', 'Sent'], ['INV-006', 'Draft']].forEach(([no, st], i) => {
      const y = by + 82 + i * 44;
      text(no, 514, y, 17, C.ink, 700);
      const col = { Paid: C.green, Sent: C.gold, Overdue: C.terra, Draft: C.mut }[st];
      g.fillStyle = col; g.globalAlpha = 0.13; rr(g, 744, y - 14, 94, 28, 14); g.fill(); g.globalAlpha = 1;
      g.textAlign = 'center'; text(st, 791, y + 1, 15, col, 700); g.textAlign = 'left';
    });

    // cash in bank: live line scrolling left
    card(880, by, 376, bh);
    text('Cash in bank', 904, by + 34, 20, C.ink, 700);
    const f = (x) => 0.5 + Math.sin(x * 0.55) * 0.18 + Math.sin(x * 1.7) * 0.07 + x * 0.004;
    const cx0 = 904, cw0 = 328, cy0 = by + 70, ch0 = 116, off = time * 0.8;
    const line = () => { g.beginPath(); for (let i = 0; i <= 40; i++) { const px = cx0 + (i / 40) * cw0, py = cy0 + ch0 - f(i * 0.35 + off) * ch0; i ? g.lineTo(px, py) : g.moveTo(px, py); } };
    const grad = g.createLinearGradient(0, cy0, 0, cy0 + ch0);
    grad.addColorStop(0, 'rgba(95,165,133,0.28)'); grad.addColorStop(1, 'rgba(95,165,133,0)');
    line(); g.lineTo(cx0 + cw0, cy0 + ch0); g.lineTo(cx0, cy0 + ch0); g.closePath(); g.fillStyle = grad; g.fill();
    line(); g.strokeStyle = C.gold; g.lineWidth = 3; g.stroke();
    const ey = cy0 + ch0 - f(40 * 0.35 + off) * ch0;
    g.fillStyle = C.gold; g.beginPath(); g.arc(cx0 + cw0, ey, 6, 0, 7); g.fill();

    // toast when the overdue invoice is paid
    const ph = time % 8;
    if (ph > 5.2 && ph < 7.6) {
      const k = ease((ph - 5.2) / 0.35) * (1 - ease((ph - 7.2) / 0.4));
      g.globalAlpha = k;
      const tx = W - 330, ty = 82 - (1 - k) * 20;
      g.fillStyle = C.ink; rr(g, tx, ty, 306, 52, 14); g.fill();
      g.fillStyle = C.green2; g.beginPath(); g.arc(tx + 28, ty + 26, 11, 0, 7); g.fill();
      g.strokeStyle = '#fff'; g.lineWidth = 3; g.beginPath(); g.moveTo(tx + 23, ty + 26); g.lineTo(tx + 27, ty + 30); g.lineTo(tx + 34, ty + 21); g.stroke();
      text('INV-004 marked as paid', tx + 50, ty + 27, 17, '#fff', 600);
      g.globalAlpha = 1;
    }
  }
  return { tex, draw, setCrack, W, H };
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
