// The dot reel's markup, written from src/content.js at build time (the home page since 2026-12-24).
// "ı" (dotless i) marks the letters whose tittle is played by the dot; src/reel/engine.ts animates it all.
import { pathToFileURL } from 'node:url';
import path from 'node:path';

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const dotless = (s) => esc(s).replace('i', 'ı');
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
/** "Set up X, automated Y, and moved Z." → ["Set up X", "Automated Y", "Moved Z"] */
const steps = (s) => s.replace(/\.$/, '').split(/,\s*(?:and\s+)?/).map((p) => cap(p.trim())).filter(Boolean);

export async function reelMarkup() {
  const C = await import(pathToFileURL(path.resolve('src/content.js')).href + '?t=' + Date.now());
  const { SITE, SKILLS, TOOLS, EXPERIENCE, EDUCATION, CASES, COUNTS } = C;
  const [first, ...rest] = SITE.name.split(' ');
  const shortName = `${first} ${rest[0] ?? ''}`.trim();
  const lastName = rest.slice(1).join(' ');
  const p1 = CASES[0];
  const p2 = CASES.find((c) => c.mock === 'invoice') ?? CASES[CASES.length - 1];
  const tiles = [...SKILLS.map((t) => ({ t, k: 'Skill' })), ...TOOLS.flatMap((g) => g.tools.map((t) => ({ t, k: g.group })))];
  const count = COUNTS.tools;
  const nCases = CASES.length;
  const caseLabel = 'case studies';
  const wa = SITE.whatsapp ? `https://wa.me/${SITE.whatsapp}` : '';
  const links = [
    [`mailto:${SITE.email}`, SITE.email],
    [`tel:${SITE.phone.tel}`, SITE.phone.display],
    wa && [wa, 'WhatsApp ↗', true],
    SITE.linkedin && [SITE.linkedin, 'LinkedIn ↗', true],
    SITE.instagram && [SITE.instagram, 'Instagram ↗', true],
  ].filter(Boolean);
  const ext = 'target="_blank" rel="noopener noreferrer"';
  const card = { total: 8, start: 12500 };

  const sr = `<article class="sr-only">
  <h1>${esc(SITE.name)}: ${esc(SITE.positioning)}</h1>
  <p>${esc(SITE.intro)}</p>
  <h2>Work</h2>
  ${CASES.map((c) => `<section><h3>${esc(c.title)} (${esc(c.kind)})</h3><p>${esc(c.problem)}</p><p>${esc(c.did)}</p>${c.result ? `<p>${esc(c.result)}</p>` : ''}</section>`).join('')}
  <h2>Experience</h2>
  ${EXPERIENCE.map((e) => `<section><h3>${esc(e.role)}, ${esc(e.dates)}</h3><ul>${e.points.map((p) => `<li>${esc(p)}</li>`).join('')}</ul></section>`).join('')}
  <h2>Education</h2>
  <ul>${EDUCATION.map((e) => `<li>${esc(e.degree)}, ${esc(e.school)}, ${esc(e.years)}</li>`).join('')}</ul>
  <h2>Skills</h2><p>${esc(SKILLS.join(', '))}</p>
  <h2>Tools</h2><p>${esc(TOOLS.flatMap((g) => g.tools).join(', '))}</p>
</article>`;

  const project = (n, p, cls, vis) => `
    <section class="sc ${cls}" aria-hidden="true">
      <div class="split">
        <div class="txt">
          <p class="kick fade">0${n} · ${esc(p.kind)}</p>
          <div class="hl hl-mid ${cls}-hl"><span class="ln">${esc(p.title)}</span></div>
          <p class="desc fade">${esc(p.did)}</p>
          <p class="tools fade">${esc(p.tools.join(' · '))}</p>
        </div>
        ${vis}
      </div>
    </section>`;

  const vis5 = `<div class="vis s5-vis">
          <span class="guide gh g-top"></span><span class="guide gh g-bot"></span>
          <span class="guide gv g-left"></span><span class="guide gv g-right"></span>
          <div class="shot s5-shot">
            <div class="mock pipe">
              <div class="mock-bar"><i></i><i></i><i></i><span>Client pipeline</span></div>
              <div class="pipe-cols">${['New', 'Contacted', 'Onboarding', 'Active']
                .map((c, i) => `<div class="pipe-col"><b>${c}</b>${'<span class="pipe-card"><em></em><em></em></span>'.repeat(4 - (i % 2))}</div>`).join('')}</div>
            </div>
            <div class="s5-cover"></div>
            <span class="s5-scan"></span>
            <div class="lens"><div class="lens-in"><div class="mock flow">
              <div class="mock-bar"><i></i><i></i><i></i><span>Workflow automation</span></div>
              <div class="flow-steps">${steps(p1.did).map((a, i) => `<div class="flow-step"><span class="flow-n">0${i + 1}</span><span>${esc(a)}</span></div>`).join('')}</div>
            </div></div></div>
            <span class="lens-ring"></span>
          </div>
        </div>`;

  const vis6 = `<div class="vis s6-vis">
          <div class="poster po-a"><span class="po-k">01</span><b>Invoice</b><span class="po-rows"><em></em><em></em><em></em><em></em></span><span class="po-f">Prepared · checked · sent</span></div>
          <div class="poster po-b"><span class="po-k">02</span><b>Monthly cycle</b><span class="po-cal">${Array.from({ length: 28 }, (_, i) => `<em${i ? '' : ' class="on"'}></em>`).join('')}</span><span class="po-f">One billing date</span></div>
          <div class="poster po-c"><span class="po-k">03</span><b>Payments</b><span class="po-chips"><em>Sent</em><em>Paid</em><em class="red">Overdue</em></span><span class="po-f">Overdue flagged weekly</span></div>
        </div>`;

  return `${sr}
<div class="reel" id="reel" data-theme="light">
  <div class="r-bg"></div>
  <div class="r-cover"></div>
  <svg class="r-arc" viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="49" pathLength="100"/></svg>
  <canvas class="r-fx r-fx-back" aria-hidden="true"></canvas>
  <canvas class="r-portrait" role="img" aria-label="Rao Ali Badar drawn in animated dots. Move the pointer or drag across the portrait to scatter them."></canvas>
  <div class="r-scenes">
    <section class="sc sc-center s1" aria-hidden="true">
      <div class="s1-zoom">
        <div class="hl hl-giant s1-num"><span class="ln">${count}<span class="plus">+</span></span></div>
        <p class="cap s1-cap">tools I work with</p>
      </div>
    </section>
    <section class="sc sc-center s2" aria-hidden="true">
      <div class="hl hl-word s2-hi"><span class="ln">Hı</span></div>
    </section>
    <section class="sc s3" aria-hidden="true">
      <div class="hl hl-big s3-hl">
        <span class="ln s3-l1">Hı, I'm</span>
        <span class="ln">${esc(SITE.name)}<span class="stop">.</span></span>
      </div>
    </section>
    <section class="sc s4" aria-hidden="true">
      <div class="hl hl-big s4-hl">
        <span class="ln s4-l1"><span class="s4-outline">I balance</span><span class="s4-fill">I balance</span></span>
        <span class="ln">the books<span class="stop">.</span></span>
      </div>
    </section>
    ${project(1, p1, 's5', vis5)}
    ${project(2, p2, 's6', vis6)}
    <section class="sc s7" aria-hidden="true"><span class="toggle"></span></section>
    <section class="sc s8 dark" aria-hidden="true">
      <div class="split">
        <div class="txt"><div class="hl hl-big s8-hl"><span class="ln">I reconcile</span><span class="ln">accounts</span></div></div>
        <div class="vis s8-vis">
          <div class="wall">${tiles.concat(tiles).map((t) => `<div class="tile"><span class="tile-face"><small>${esc(t.k)}</small><b>${esc(t.t)}</b></span><span class="tile-dot"></span></div>`).join('')}</div>
          <div class="ui">
            <div class="ui-head"><b>Bank reconciliation</b><span>Sample data</span></div>
            <div class="ui-bars">
              <span class="ui-lbl">Bank statement</span><span class="ui-bar"><i class="ui-bank"></i></span>
              <span class="ui-lbl">General ledger</span><span class="ui-bar"><i class="ui-ledger"></i></span>
            </div>
            <div class="ui-slider">
              <span class="ui-lbl">Lines matched <b class="ui-matched">0 / ${card.total}</b></span>
              <span class="ui-track"><i class="ui-fill"></i></span>
              <span class="ui-lbl">Difference <b class="ui-diff">${card.start.toLocaleString('en-US')}.00</b></span>
            </div>
            <div class="ui-chart">
              <span class="ui-lbl">Reconciliation progress <b class="ui-pct">0%</b></span>
              <svg viewBox="0 0 300 90" preserveAspectRatio="none"><polyline class="ui-grid" points="0,89 300,89"/><polyline class="ui-line" points=""/></svg>
            </div>
            <button class="ui-btn" type="button" tabindex="-1"><span class="ui-btn-a">Reconcile</span><span class="ui-btn-b">Reconciled ✓</span></button>
          </div>
        </div>
      </div>
    </section>
    <section class="sc sc-center s9 dark" aria-hidden="true">
      <div class="hl hl-mid s9-hl"><span class="ln">${SKILLS.length} skills<span class="stop">.</span></span></div>
    </section>
    <section class="sc sx dark" id="experience" aria-hidden="true">
      <div class="split split-x">
        <div class="txt">
          <div class="hl hl-big sx-hl"><span class="ln">Experience</span></div>
          <ul class="edu fade">${EDUCATION.map((e) => `<li><b>${esc(e.degree)}</b><span>${esc(e.school)} · ${esc(e.years)}</span></li>`).join('')}</ul>
        </div>
        <div class="roles">${EXPERIENCE.map((e) => `<div class="role fade"><span class="role-mark"></span><h3>${esc(e.role)}</h3><p class="role-when">${esc(e.dates)}</p><ul>${e.points.map((p) => `<li>${esc(p)}</li>`).join('')}</ul></div>`).join('')}</div>
      </div>
    </section>
    <section class="sc s10 dark" aria-hidden="true">
      <div class="hl hl-big s10-hl"><span class="ln">I make</span><span class="ln">numbers move<span class="stop">.</span></span></div>
      <div class="words">
        <div class="hl hl-word word w-close"><span class="ln">Cl<span class="ring-o">o</span>se</span></div>
        <div class="hl hl-word word w-bill"><span class="ln">${dotless('Bill')}</span></div>
        <div class="hl hl-word word w-audit"><span class="ln">${dotless('Audit')}</span></div>
        <div class="hl hl-word word w-send"><span class="ln">Send<span class="stop">.</span></span></div>
      </div>
      <svg class="ring-svg" aria-hidden="true"><circle class="ring-paint"/></svg>
      <svg class="cursor" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 2l16 9.5-7 1.6 4.2 7.6-3 1.6-4.2-7.6L3 20z"/></svg>
    </section>
    <section class="sc sc-center s11 dark" aria-hidden="true">
      <div class="s11-box">
        <div class="hl hl-giant s11-num"><span class="ln"><span class="s11-val">0</span></span></div>
        <p class="cap s11-cap">${caseLabel}</p>
      </div>
    </section>
    <section class="sc s12 dark" id="about" aria-hidden="true">
      <div class="txt">
        <div class="hl hl-mid s12-a"><span class="ln">${nCases} ${caseLabel}</span></div>
        <div class="hl hl-big s12-b">
          <span class="ln">Let's balance your</span>
          <span class="ln s12-last"><span class="serif">books</span><span class="stop">.</span></span>
        </div>
        <svg class="uline" viewBox="0 0 300 24" preserveAspectRatio="none" aria-hidden="true"><path d="M3 15 C 60 6, 120 20, 180 11 S 270 8, 297 13" pathLength="1"/></svg>
      </div>
    </section>
    <section class="sc s13 dark" id="contact" aria-label="Contact">
      <div class="txt">
        <p class="kick fade">${esc(SITE.positioning)}</p>
        <div class="hl hl-big s13-hl" aria-hidden="true">
          <span class="ln">${esc(shortName)}</span>
          <span class="ln">${esc(lastName)}<span class="stop">.</span></span>
        </div>
        <h2 class="sr-only">Contact ${esc(SITE.name)}</h2>
        <ul class="links">${links.map(([href, label, out]) => `<li><a href="${esc(href)}"${out ? ' ' + ext : ''}>${esc(label)}</a></li>`).join('')}</ul>
      </div>
    </section>
    <footer class="sc sf" id="footer" aria-label="Footer">
      <div class="sf-in">
        <div class="sf-main">
          <div class="hl hl-big sf-hl" aria-hidden="true"><span class="ln">${esc(SITE.name)}<span class="stop">.</span></span></div>
          <p class="sf-pos fade">${esc(SITE.positioning)}${SITE.badges[1] ? ` · ${esc(SITE.badges[1])}` : ''}</p>
        </div>
        <ul class="sf-links fade">${links.map(([href, label, out]) => `<li><a href="${esc(href)}"${out ? ' ' + ext : ''}>${esc(label)}</a></li>`).join('')}</ul>
        <div class="sf-bar fade">
          <span>© ${new Date().getFullYear()} ${esc(SITE.name)}</span>
          <button class="sf-top" type="button">Back to start ↑</button>
        </div>
      </div>
    </footer>
  </div>
  <canvas class="r-fx r-fx-front" aria-hidden="true"></canvas>
  <div class="dot" aria-hidden="true"><span class="dot-l dot-c">${esc(p1.title.charAt(0))}</span><span class="dot-l dot-b">${esc(p2.title.charAt(0))}</span></div>
  <nav class="r-nav" aria-label="Scenes">
    <a href="#work" data-jump="work">Work</a>
    <a href="#about" data-jump="about">About</a>
    <a href="#experience" data-jump="experience">Experience</a>
    <a href="#contact" data-jump="contact">Contact</a>
  </nav>
  <div class="r-ctrl">
    <button type="button" class="r-play" aria-label="Play" aria-pressed="true"><svg viewBox="0 0 16 16" aria-hidden="true"><path class="i-pause" d="M4 3h3v10H4zM9 3h3v10H9z"/><path class="i-play" d="M4 2.5l9 5.5-9 5.5z"/></svg></button>
    <span class="r-hint">Scroll, swipe or use the arrow keys</span>
  </div>
  <div class="r-prog" aria-hidden="true"><i></i></div>
</div>`;
}
