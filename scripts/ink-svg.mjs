// The ink mark beside the "What I do" list: five SVG versions, all in the page, one shown (INK_VARIANT in
// content.js, or ?ink=<name> in the URL to preview another). Each SVG holds its finished state; src/inkfx.js
// rewinds it and plays it once when the section comes into view (nothing moves with reduced motion).
// Hooks for inkfx.js: .draw (stroked, drawn on), .wipe (clip rect grown left to right), .pop (scaled in),
// .fade (faded in), .drop / .stamp / .bleed (variant-specific).

const VB = 'viewBox="0 0 480 360"';
const card = (h = 320) => `<rect class="paper" x="20" y="20" width="440" height="${h}" rx="12"/>`;
const head = (title) => `<text class="t-h" x="44" y="58">${title}</text><g class="smp"><rect x="384" y="44" width="56" height="20" rx="10"/><text x="412" y="58">Sample</text></g><line class="rule-h" x1="44" y1="74" x2="436" y2="74"/>`;
// the soft, slightly uneven edge real ink has on paper
const ROUGH = (id, scale = 2.2) => `<filter id="${id}" x="-10%" y="-10%" width="120%" height="120%"><feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed="7"/><feDisplacementMap in="SourceGraphic" scale="${scale}" xChannelSelector="R" yChannelSelector="G"/></filter>`;

// A) the original idea, as ink: a drop falls from a pen nib and spreads into a blot that reads "Dr = Cr ✓"
const original = () => `<svg ${VB} role="img" aria-label="An ink drop falls from a pen nib and spreads into a blot reading Dr equals Cr">
  <defs>${ROUGH('ink-r-o', 5)}</defs>
  <g class="nib fade"><path d="M222 26 h36 l-4 44 l-14 30 l-14 -30 z" fill="var(--ink)"/><path d="M240 62 v32" stroke="var(--bg)" stroke-width="2.5" stroke-linecap="round"/><circle cx="240" cy="60" r="4" fill="var(--bg)"/><rect x="216" y="14" width="48" height="16" rx="5" fill="var(--gold)"/></g>
  <circle class="drop" cx="240" cy="118" r="9" fill="var(--ink)"/>
  <g filter="url(#ink-r-o)">
    <path class="pop blot" d="M240 158 C300 150 338 178 334 222 C346 262 318 300 268 298 C238 316 186 312 168 284 C134 270 138 222 158 200 C162 170 200 160 240 158 Z" fill="var(--ink)"/>
    ${[[352, 190, 7], [130, 250, 6], [356, 280, 4], [150, 176, 4], [300, 322, 5], [196, 318, 3]].map(([x, y, r]) => `<circle class="pop splat" cx="${x}" cy="${y}" r="${r}" fill="var(--ink)"/>`).join('')}
  </g>
  <text class="fade t-blot" x="246" y="242" text-anchor="middle">Dr = Cr</text>
  <text class="fade t-blot-ok" x="246" y="272" text-anchor="middle">balanced ✓</text>
</svg>`;

// B) fountain-pen signature under a statement, with a small "Approved" note
const signature = () => `<svg ${VB} role="img" aria-label="A sample statement signed Rao Ali Badar in ink and marked approved">
  <defs><clipPath id="ink-sig-clip"><rect class="wipe" x="40" y="200" width="300" height="100"/></clipPath></defs>
  ${card()}${head('STATEMENT OF ACCOUNTS')}
  ${[[96, 300], [118, 360], [140, 250], [162, 330]].map(([y, w]) => `<rect class="bar" x="44" y="${y}" width="${w}" height="8" rx="4"/>`).join('')}
  <text class="t-lab" x="44" y="206">Prepared and approved by</text>
  <text class="sig" x="52" y="262" clip-path="url(#ink-sig-clip)">Rao Ali Badar</text>
  <path class="draw sig-line" d="M44 280 C120 274 220 284 320 276"/>
  <text class="t-cap" x="44" y="306">Rao Ali Badar · Accounts</text>
  <g class="fade" transform="rotate(-6 393 206)"><rect class="ok-box" x="350" y="190" width="86" height="32" rx="6"/><text class="t-ok" x="393" y="211" text-anchor="middle">Approved ✓</text></g>
</svg>`;

// C) "RECONCILED ✓" rubber stamp pressed onto a bank statement (the default)
const stamp = () => {
  const rows = [['01 Mar', 'Opening balance', '52,400.00'], ['04 Mar', 'Client receipt', '45,000.00'], ['07 Mar', 'Rent', '-30,000.00'], ['12 Mar', 'Supplier payment', '-12,350.00'], ['28 Mar', 'Client receipt', '28,800.00']];
  return `<svg ${VB} role="img" aria-label="A sample bank statement for March, closing balance 83,850.00, stamped reconciled">
  <defs>${ROUGH('ink-r-s', 3)}<filter id="ink-blur"><feGaussianBlur stdDeviation="2.4"/></filter></defs>
  ${card()}${head('BANK STATEMENT · MARCH')}
  ${rows.map(([d, t, a], i) => `<g class="row"><text class="t-d" x="44" y="${104 + i * 28}">${d}</text><text class="t-r" x="110" y="${104 + i * 28}">${t}</text><text class="t-n" x="436" y="${104 + i * 28}" text-anchor="end">${a}</text></g>`).join('')}
  <line class="rule-h" x1="44" y1="236" x2="436" y2="236"/>
  <text class="t-r b" x="44" y="262">Closing balance</text><text class="t-n b" x="436" y="262" text-anchor="end">83,850.00</text>
  <g class="stamp" transform="rotate(-7 300 306)">
    <g class="bleed" filter="url(#ink-blur)" opacity=".28"><rect x="192" y="282" width="216" height="48" rx="8" fill="none" stroke="var(--ok)" stroke-width="6"/></g>
    <g filter="url(#ink-r-s)"><rect x="192" y="282" width="216" height="48" rx="8" fill="none" stroke="var(--ok)" stroke-width="4"/><rect x="199" y="289" width="202" height="34" rx="5" fill="none" stroke="var(--ok)" stroke-width="1.5"/><text class="t-stamp" x="300" y="314" text-anchor="middle">RECONCILED ✓</text></g>
  </g>
</svg>`;
};

// D) ledger: ruled lines draw across, figures are written into Dr and Cr, totals get the double underline
const ledger = () => {
  const rows = [['03 Mar', 'Bank', '45,000.00', ''], ['03 Mar', 'Sales', '', '45,000.00'], ['05 Mar', 'Rent', '30,000.00', ''], ['05 Mar', 'Bank', '', '30,000.00']];
  let clips = '', body = '';
  rows.forEach((r, i) => {
    const y = 140 + i * 34;
    body += `<text class="t-d" x="44" y="${y}">${r[0]}</text><text class="t-r" x="112" y="${y}">${r[1]}</text>`;
    [[r[2], 330, 246], [r[3], 436, 352]].forEach(([v, x, x0], k) => {
      if (!v) return;
      clips += `<clipPath id="ink-l${i}${k}"><rect class="wipe" x="${x0}" y="${y - 20}" width="${x - x0 + 2}" height="26"/></clipPath>`;
      body += `<text class="t-ink" x="${x}" y="${y}" text-anchor="end" clip-path="url(#ink-l${i}${k})">${v}</text>`;
    });
  });
  return `<svg ${VB} role="img" aria-label="A sample general ledger: debits 75,000.00 equal credits 75,000.00, double underlined">
  <defs>${clips}<clipPath id="ink-lt"><rect class="wipe" x="240" y="268" width="200" height="30"/></clipPath></defs>
  ${card()}${head('GENERAL LEDGER')}
  <text class="t-col" x="44" y="100">Date</text><text class="t-col" x="112" y="100">Particulars</text><text class="t-col" x="330" y="100" text-anchor="end">Dr</text><text class="t-col" x="436" y="100" text-anchor="end">Cr</text>
  ${[112, 146, 180, 214, 248].map((y) => `<line class="draw rule" x1="44" y1="${y}" x2="436" y2="${y}"/>`).join('')}
  <line class="draw rule" x1="100" y1="84" x2="100" y2="300"/><line class="draw rule" x1="240" y1="84" x2="240" y2="300"/><line class="draw rule" x1="346" y1="84" x2="346" y2="300"/>
  ${body}
  <text class="t-r b" x="112" y="284">Total</text>
  <g clip-path="url(#ink-lt)"><text class="t-ink b" x="330" y="284" text-anchor="end">75,000.00</text><text class="t-ink b" x="436" y="284" text-anchor="end">75,000.00</text></g>
  ${[[250, 330], [356, 436]].map(([a, b]) => `<line class="draw dbl" x1="${a}" y1="294" x2="${b}" y2="294"/><line class="draw dbl" x1="${a}" y1="299" x2="${b}" y2="299"/>`).join('')}
  <text class="fade t-bal" x="44" y="324">Balanced ✓</text>
</svg>`;
};

// E) ink-to-chart: an ink stroke that draws a rising cash-flow line
const chart = () => `<svg ${VB} role="img" aria-label="A sample cash-flow line chart drawn in ink, rising from January to June">
  ${card()}${head('CASH FLOW')}
  ${[120, 170, 220, 270].map((y) => `<line class="rule" x1="44" y1="${y}" x2="436" y2="${y}"/>`).join('')}
  ${['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun'].map((m, i) => `<text class="t-col" x="${64 + i * 72}" y="300" text-anchor="middle">${m}</text>`).join('')}
  <path class="fade area" d="M64 262 C100 254 112 244 136 246 C168 250 186 236 208 226 C236 214 254 210 280 200 C312 188 330 170 352 160 C380 148 400 126 424 112 L424 280 L64 280 Z"/>
  <path class="draw ink-line" d="M64 262 C100 254 112 244 136 246 C168 250 186 236 208 226 C236 214 254 210 280 200 C312 188 330 170 352 160 C380 148 400 126 424 112"/>
  <g class="pop end-dot"><circle cx="424" cy="112" r="11" fill="var(--gold)" opacity=".25"/><circle cx="424" cy="112" r="5.5" fill="var(--gold)"/></g>
</svg>`;

export const INK = { original, signature, stamp, ledger, chart };

export function inkStage(chosen) {
  const pick = INK[chosen] ? chosen : 'stamp';
  return `<div class="ink-stage">
${Object.entries(INK).map(([k, f]) => `      <figure class="ink-fx ink-${k}" data-ink="${k}"${k === pick ? '' : ' hidden'}>${f()}</figure>`).join('\n')}
    </div>`;
}
