// Writes src/content.js into the template at build time: each <!--@name--> marker becomes real HTML,
// so every text, number and link is in the page without JS (and visible to search engines).
import { pathToFileURL } from 'node:url';
import path from 'node:path';
import { inkStage } from './ink-svg.mjs';

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
// content strings may carry <em>/<b>; everything else is escaped
const rich = (s) => esc(s).replace(/&lt;(\/?)(em|b)&gt;/g, '<$1$2>');
const csvURI = (rows) => 'data:text/csv;charset=utf-8,' + encodeURIComponent('\ufeff' + rows.map((r) => r.map((c) => (/[",]/.test(c) ? `"${c.replace(/"/g, '""')}"` : c)).join(',')).join('\r\n'));
const pad2 = (n) => String(n).padStart(2, '0');

const IC = {
  dl: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3v12M7 10l5 5 5-5M5 20h14"/></svg>',
  wa: '<svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor" aria-hidden="true"><path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2zm0 18.2a8.2 8.2 0 0 1-4.2-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8-.2-.1-.4-.1-.6.1l-.8 1c-.1.2-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.3-.4.2-.4.7-1.4.1-.2 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.2 5.2 5.2 0 0 0 1.1 2.7 11.8 11.8 0 0 0 4.5 4c1.7.7 2.3.8 3.2.6.5-.1 1.5-.6 1.7-1.2.2-.6.2-1.1.2-1.2-.1-.1-.3-.2-.5-.3z"/></svg>',
  cal: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="3"/><path d="M3 10h18M8 3v4M16 3v4"/></svg>',
};

// ---------- the small animated mock-ups (ui.js plays them once when they scroll into view) ----------
const MOCK = {
  crm: () => `<div class="mock m-crm" aria-hidden="true">
<div class="mk-title">Client records <span>sample</span></div>
<div class="crm-row"><i>Ayesha K.</i><span>Lead</span><b>Follow-up set</b></div>
<div class="crm-row"><i>Bilal R.</i><span>Client</span><b>Invoice linked</b></div>
<div class="crm-row dup"><i>Bilal R. (copy)</i><span>—</span><b>Merged</b></div>
<div class="crm-row"><i>Sana M.</i><span>Client</span><b>Task created</b></div>
</div>`,
  bankrec: () => `<div class="mock m-rec" aria-hidden="true">
<div class="mk-title">Bank rec <span>sample</span></div>
<div class="rec-head"><span>Bank statement</span><span></span><span>Ledger</span></div>
${[['45,000.00', '45,000.00'], ['-30,000.00', '-30,000.00'], ['-12,500.00', '-12,500.00'], ['', '-12,500.00'], ['28,000.00', '28,000.00']]
    .map(([a, b]) => `<div class="rec-row${a ? '' : ' dup'}"><span>${a}</span><i></i><span>${b}${a ? '' : '<em>Duplicate removed</em>'}</span></div>`).join('')}
<div class="rec-foot">Difference <b>0.00 ✓</b></div>
</div>`,
  variance: () => {
    const B = [300, 60, 40, 25, 75], A = [300, 60, 49, 24.7, 78.3], k = 0.2;
    const bars = B.map((b, i) => {
      const x = 8 + i * 58;
      return `<rect class="bud" x="${x}" y="${84 - b * k}" width="20" height="${b * k}" rx="2"/><rect class="act${A[i] / b > 1.05 ? ' over' : ''}" x="${x + 22}" y="${84 - A[i] * k}" width="20" height="${A[i] * k}" rx="2"/>`;
    }).join('');
    return `<div class="mock m-var" aria-hidden="true">
<div class="mk-title">Budget vs actual <span>sample</span></div>
<svg viewBox="0 0 300 150"><g class="bars">${bars}</g><line x1="0" y1="84.5" x2="300" y2="84.5" stroke="currentColor" stroke-opacity=".25"/>
<text x="0" y="104" class="cap">Cash flow</text><path class="cash" d="M0 140 L40 132 L80 136 L120 122 L160 126 L200 114 L240 118 L300 106" pathLength="1"/></svg>
<div class="var-foot"><span><i class="k bud"></i>Budget <i class="k act"></i>Actual</span><b>Variance <span class="var-n">2.4</span>%</b></div>
</div>`;
  },
  invoice: () => `<div class="mock m-inv" aria-hidden="true">
<div class="inv-slot"></div>
<div class="inv-clip"><div class="inv-paper">
<div class="inv-top"><b>INVOICE</b><span>INV-104 · sample</span></div>
<div class="inv-line"><span>Bookkeeping, March</span><span>30,000.00</span></div>
<div class="inv-line"><span>CRM support</span><span>15,000.00</span></div>
<div class="inv-line tot"><span>Total</span><span>45,000.00</span></div>
<div class="stamp">PAID</div>
</div></div>
</div>`,
};

export async function renderTemplate(html) {
  // a fresh import each build, so the dev server picks up edits to content.js
  const url = pathToFileURL(path.resolve('src/content.js')).href + '?t=' + Date.now();
  const C = await import(url);
  const { SITE, SKILLS, TOOLS, EXPERIENCE, EDUCATION, CERTIFICATIONS, TESTIMONIALS, SERVICES, OPS, CASES, COUNTS, INK_VARIANT } = C;
  const wa = SITE.whatsapp ? `https://wa.me/${SITE.whatsapp}` : '';
  const ext = 'target="_blank" rel="noopener"';

  const person = {
    '@context': 'https://schema.org', '@type': 'Person', name: SITE.name, jobTitle: SITE.positioning.replace(/ for .*/, ''),
    description: SITE.seo.description, url: SITE.url, image: SITE.url + '/og.png', email: 'mailto:' + SITE.email, telephone: SITE.phone.tel,
    address: { '@type': 'PostalAddress', addressCountry: 'PK' },
    alumniOf: { '@type': 'CollegeOrUniversity', name: EDUCATION[0].school },
    knowsAbout: [...SKILLS, ...TOOLS.flatMap((g) => g.tools)],
    sameAs: [SITE.linkedin, SITE.instagram].filter(Boolean),
  };

  const parts = {
    seo: `<title>${esc(SITE.seo.title)}</title>
<meta name="description" content="${esc(SITE.seo.description)}" />
<link rel="canonical" href="${SITE.url}/" />
<meta property="og:type" content="website" />
<meta property="og:url" content="${SITE.url}/" />
<meta property="og:title" content="${esc(SITE.seo.title)}" />
<meta property="og:description" content="${esc(SITE.seo.description)}" />
<meta property="og:image" content="${SITE.url}/og.png" />
<meta property="og:image:width" content="1200" />
<meta property="og:image:height" content="630" />
<meta property="og:image:alt" content="${esc(SITE.name)}, ${esc(SITE.positioning)}" />
<meta name="twitter:card" content="summary_large_image" />
<meta name="twitter:title" content="${esc(SITE.seo.title)}" />
<meta name="twitter:description" content="${esc(SITE.seo.description)}" />
<meta name="twitter:image" content="${SITE.url}/og.png" />
<link rel="apple-touch-icon" href="/apple-touch-icon.png" />
<script type="application/ld+json">${JSON.stringify(person).replace(/</g, '\\u003c')}</script>`,

    ink: inkStage(INK_VARIANT),

    badges: `<div class="badges">${SITE.badges.map((b, i) => `<div class="badge">${i ? '' : '<i></i>'}${esc(b)}</div>`).join('')}</div>`,

    'hero-text': `<p class="pos">${esc(SITE.positioning)}</p>
        <p>${esc(SITE.intro)}</p>
        <div class="hero-cta">
          <button class="btn cv-open" type="button" aria-haspopup="dialog" aria-controls="cvGen">${IC.dl}Download CV</button>
          ${wa ? `<a class="btn ghost" href="${wa}" ${ext}>${IC.wa}WhatsApp me</a>` : ''}
          ${SITE.calendly ? `<a class="btn ghost" href="${esc(SITE.calendly)}" ${ext}>${IC.cal}Book a call</a>` : ''}
          <a class="btn ghost" href="#contact" data-goto="#contact">Contact details</a>
        </div>`,

    ticker: `<div class="ticker" aria-label="${esc(SITE.ticker.join(', '))}"><div class="ticker-track" aria-hidden="true">${[0, 1].map(() => `<span>${SITE.ticker.map((t) => `<i>${esc(t).replace('✓', '<b>✓</b>')}</i>`).join('')}</span>`).join('')}</div></div>`,

    experience: `<section class="exp wrap" id="experience">
    <div class="sec-head"><h2>Experience.</h2><p>Accounting roles so far, newest first, and the degree behind them.</p></div>
    <div class="exp-grid">
      <ol class="timeline">
${EXPERIENCE.map((x) => `        <li class="job"><span class="dates">${esc(x.dates)}</span><h3>${esc(x.role)}</h3><ul>${x.points.map((p) => `<li>${esc(p)}</li>`).join('')}</ul></li>`).join('\n')}
        <li class="job edu"><span class="dates">${esc(EDUCATION[0].year)}</span><h3>Education</h3><p class="org">${esc(EDUCATION[0].degree)}, ${esc(EDUCATION[0].school)}</p></li>
      </ol>
      <aside class="exp-desk" aria-label="Sample entries">
        <div class="mock m-gl" aria-hidden="true">
          <div class="mk-title">General ledger <span>sample</span></div>
          <div class="gl-row gl-h"><span>Date</span><span>Account</span><span>Dr</span><span>Cr</span></div>
${[['03-Mar', 'Bank', '45,000.00', ''], ['03-Mar', 'Sales', '', '45,000.00'], ['05-Mar', 'Rent', '30,000.00', ''], ['05-Mar', 'Bank', '', '30,000.00']].map((r) => `          <div class="gl-row">${r.map((c) => `<span>${c}</span>`).join('')}</div>`).join('\n')}
          <div class="gl-row gl-t"><span></span><span>Total</span><span>75,000.00</span><span>75,000.00</span></div>
          <div class="stamp ok">Reconciled ✓</div>
        </div>
        <div class="mock m-close" aria-hidden="true">
          <div class="mk-title">Month-end close <span>sample</span></div>
          <div class="close-bar"><i></i></div>
          <ol>${['Bank rec', 'Accruals', 'Review', 'Reports', 'Closed'].map((s) => `<li>${s}</li>`).join('')}</ol>
        </div>
      </aside>
    </div>
  </section>`,

    'skills-marquee': `<div class="marquee" data-dir="1" aria-hidden="true"><div class="track">${SKILLS.map((s) => `<span>${esc(s)}</span>`).join('')}</div></div>`,
    'skill-grid': TOOLS.map((g, i) => `<div class="sk${i === TOOLS.length - 1 ? ' dark' : ''}"><div class="num" data-count="${g.tools.length}">${g.tools.length}<small> tools</small></div><h3>${esc(g.group)}</h3><p class="tl">${g.tools.map(esc).join(', ')}</p></div>`).join('\n      '),

    services: SERVICES.map((s, i) => `<div class="svc"><span class="no">${pad2(i + 1)}</span><h3>${esc(s.title)}</h3><div><p>${esc(s.text)}</p><div class="tags">${s.tags.map((t) => `<span>${esc(t)}</span>`).join('')}</div></div></div>`).join('\n'),
    ops: OPS.map((o) => `<div class="ops-card"><h3>${rich(o.title)}</h3><p>${esc(o.text)}</p>
<ul>
${o.items.map(([t, d]) => `<li><span>${esc(t)}<small>${esc(d)}</small></span></li>`).join('\n')}
</ul>${o.note ? `\n<p class="note">${rich(o.note)}</p>` : ''}</div>`).join('\n'),

    certifications: CERTIFICATIONS.length ? `<section class="certs wrap" id="certifications">
    <div class="sec-head"><h2>Certifications &amp; learning.</h2><p>Courses finished, each with a link to check it.</p></div>
    <div class="cert-grid">
${CERTIFICATIONS.map((c) => `      <a class="cert" href="${esc(c.url)}" ${ext}><span class="cert-ic" aria-hidden="true">✓</span><h3>${esc(c.name)}</h3><p>${esc(c.issuer)}${c.year ? ` · ${esc(c.year)}` : ''}</p><span class="cert-v">Verify</span></a>`).join('\n')}
    </div>
  </section>` : '',

    cases: CASES.map((c, i) => `<article class="pcard case c${i + 1}">
        <div class="case-text"><span class="no">${pad2(i + 1)}</span><h3>${esc(c.title)}</h3>
          <dl><dt>Problem</dt><dd>${esc(c.problem)}</dd><dt>What I did</dt><dd>${esc(c.did)}</dd>${c.result ? `<dt>Result</dt><dd class="res">${esc(c.result)}</dd>` : ''}</dl></div>
        ${MOCK[c.mock] ? MOCK[c.mock]() : ''}
        <div class="meta"><div class="tags">${c.tools.map((t) => `<span>${esc(t)}</span>`).join('')}</div><div class="meta-end">${c.sample ? `<a class="sample" href="${csvURI(c.sample.rows)}" download="${esc(c.sample.file)}">${IC.dl}Sample (Excel/CSV)</a>` : ''}<span class="kind">${esc(c.kind)}</span></div></div>
      </article>`).join('\n      '),

    testimonials: TESTIMONIALS.length ? `<section class="quotes wrap" id="testimonials">
    <div class="sec-head"><h2>What clients say.</h2></div>
    <div class="quote-grid">
${TESTIMONIALS.map((t) => `      <figure class="quote"><blockquote>“${esc(t.quote)}”</blockquote><figcaption><b>${esc(t.name)}</b>${esc([t.role, t.company].filter(Boolean).join(', '))}</figcaption></figure>`).join('\n')}
    </div>
  </section>` : '',

    numbers: `<div><b class="yr" data-odo>${esc(EDUCATION[0].year)}</b><span>${esc(EDUCATION[0].degree)}, ${esc(EDUCATION[0].school)}</span></div>
      <div><b data-odo>${COUNTS.roles}</b><span>Accounting roles: ${EXPERIENCE.map((x) => esc(x.role.toLowerCase())).join(' and ')}</span></div>
      <div><b data-odo>${COUNTS.skills}</b><span>Core accounting skills on my CV</span></div>
      <div><b data-odo>${COUNTS.tools}</b><span>Business tools I use at work</span></div>`,

    'contact-reach': `<a class="mail" href="mailto:${SITE.email}">${esc(SITE.email)}</a>
    <div class="row">
      <a class="btn" href="${esc(SITE.linkedin)}" ${ext}>LinkedIn</a>
      <a class="btn ghost" href="tel:${SITE.phone.tel}">${esc(SITE.phone.display)}</a>
      ${wa ? `<a class="btn ghost" href="${wa}" ${ext}>${IC.wa}WhatsApp</a>` : ''}
      ${SITE.calendly ? `<a class="btn ghost" href="${esc(SITE.calendly)}" ${ext}>${IC.cal}Book a call</a>` : ''}
      <a class="btn ghost" href="${esc(SITE.instagram)}" ${ext}>Instagram</a>
    </div>
    <form class="c-form" ${SITE.formspree ? `action="${esc(SITE.formspree)}" method="POST"` : ''} data-mail="${SITE.email}">
      <div class="f2"><label>Name<input name="name" autocomplete="name" required></label><label>Email<input name="email" type="email" autocomplete="email" required></label></div>
      <label>Message<textarea name="message" rows="3" required></textarea></label>
      <div class="f-end"><button class="btn" type="submit">Send message</button><p class="f-status" role="status" aria-live="polite"></p></div>
    </form>`,
  };

  return html.replace(/<!--@([\w-]+)-->/g, (m, k) => {
    if (!(k in parts)) throw new Error('unknown template marker ' + m);
    return parts[k];
  });
}

export async function siteFiles() {
  const { SITE } = await import(pathToFileURL(path.resolve('src/content.js')).href + '?t=' + Date.now());
  return {
    'robots.txt': `User-agent: *\nAllow: /\n\nSitemap: ${SITE.url}/sitemap.xml\n`,
    'sitemap.xml': `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n  <url><loc>${SITE.url}/</loc><lastmod>${new Date().toISOString().slice(0, 10)}</lastmod><priority>1.0</priority></url>\n</urlset>\n`,
  };
}
