// CV builder: the visitor picks the sections and a style, sees the page, and downloads it as a PDF.
// Everything below comes from Ali's own CV (Downloads/cv.pdf) and the contact details already on the site.
import { gsap } from 'gsap';
import { SITE, EXPERIENCE, SKILLS, TOOLS, EDUCATION, CV_SUMMARY } from './content.js';

const CV = {
  name: SITE.name,
  role: 'Accounting & Finance graduate, Pakistan',
  contact: [SITE.email, '+92 ' + SITE.phone.display.slice(1), SITE.linkedin.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '')],
  summary: CV_SUMMARY,
  experience: EXPERIENCE.map((x) => ({ ...x, dates: x.dates.replace('–', '-') })),
  skills: SKILLS,
  software: TOOLS.map((g) => [g.group, g.tools.join(', ').replace(' (advanced)', '')]),
  education: EDUCATION.map((e) => [e.degree, e.school, e.years.replace('–', '-')]),
};

const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');

export function initCV(lenis) {
  const btns = document.querySelectorAll('.cv-btn, .cv-open'), dlg = document.getElementById('cvGen');
  const form = dlg.querySelector('form'), paper = dlg.querySelector('.cv-paper'), status = dlg.querySelector('.cv-status');
  const photoSrc = document.querySelector('.hero-photo img').src;

  const opts = () => {
    const f = new FormData(form);
    return { on: new Set(f.getAll('sec')), style: f.get('style') || 'classic' };
  };

  // ---------- live preview (HTML, sized in container units so it scales like a sheet of paper) ----------
  function preview() {
    const { on, style } = opts();
    const h = [];
    h.push(`<header class="cvp-head">${on.has('photo') ? `<img src="${photoSrc}" alt="">` : ''}<div><h3>${CV.name}</h3><p>${esc(CV.role)}</p>${on.has('contact') ? `<p class="cvp-c">${CV.contact.map(esc).join(' &middot; ')}</p>` : ''}</div></header>`);
    if (on.has('summary')) h.push(`<section><h4>Summary</h4><p>${esc(CV.summary)}</p></section>`);
    if (on.has('experience')) h.push(`<section><h4>Experience</h4>${CV.experience.map((x) => `<div class="cvp-job"><div class="cvp-row"><b>${x.role}, ${esc(x.org)}</b><span>${x.dates}</span></div><ul>${x.points.map((p) => `<li>${esc(p)}</li>`).join('')}</ul></div>`).join('')}</section>`);
    if (on.has('skills')) h.push(`<section><h4>Accounting skills</h4><p>${CV.skills.map(esc).join(' &middot; ')}</p></section>`);
    if (on.has('software')) h.push(`<section><h4>Software</h4>${CV.software.map(([k, v]) => `<p><b>${esc(k)}:</b> ${esc(v)}</p>`).join('')}</section>`);
    if (on.has('education')) h.push(`<section><h4>Education</h4>${CV.education.map(([d, s, y]) => `<div class="cvp-row"><span><b>${esc(d)}</b>, ${esc(s)}</span><span>${y}</span></div>`).join('')}</section>`);
    paper.className = `cv-paper is-${style}`;
    paper.innerHTML = `<div class="cvp-in">${h.join('')}</div>`;
  }
  form.addEventListener('change', () => { preview(); status.textContent = ''; });

  // ---------- PDF: jsPDF is fetched only when someone asks for the file, so the page itself stays light ----------
  let jsPDFp = null;
  const loadPDF = () => jsPDFp || (jsPDFp = new Promise((res, rej) => {
    const s = document.createElement('script');
    s.src = 'https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js';
    s.onload = () => (window.jspdf ? res(window.jspdf.jsPDF) : rej(new Error('jsPDF missing')));
    s.onerror = () => { jsPDFp = null; rej(new Error('load failed')); };
    document.head.appendChild(s);
  }));
  // the photo as a 3:4 JPEG (jsPDF takes JPEG/PNG, the page ships WebP)
  const photoJPG = () => new Promise((res) => {
    const im = new Image();
    im.onload = () => { const c = document.createElement('canvas'); c.width = 360; c.height = 480; const sw = Math.min(im.width, im.height * 3 / 4); c.getContext('2d').drawImage(im, (im.width - sw) / 2, 0, sw, sw * 4 / 3, 0, 0, 360, 480); res(c.toDataURL('image/jpeg', 0.9)); };
    im.onerror = () => res(null);
    im.src = photoSrc;
  });

  async function build() {
    const { on, style } = opts();
    const [JsPDF, jpg] = await Promise.all([loadPDF(), on.has('photo') ? photoJPG() : null]);
    const doc = new JsPDF({ unit: 'mm', format: 'a4' });
    const W = 210, M = 16, R = W - M, INK = [29, 26, 22], MUT = [90, 84, 76], ACC = [138, 106, 61];
    let y = 0;
    const color = (c) => doc.setTextColor(c[0], c[1], c[2]);
    const room = (need) => { if (y + need > 297 - M) { doc.addPage(); y = M; } };

    // header
    const headH = jpg ? 46 : 38;
    if (style === 'cream') { doc.setFillColor(244, 236, 220); doc.rect(0, 0, W, headH + 6, 'F'); }
    const tx = jpg ? M + 32 : M;
    if (jpg) doc.addImage(jpg, 'JPEG', M, 12, 26, 34.7);
    y = jpg ? 22 : 22;
    doc.setFont('helvetica', 'bold'); doc.setFontSize(24); color(INK); doc.text(CV.name, tx, y);
    y += 7; doc.setFont('helvetica', 'normal'); doc.setFontSize(11); color(style === 'cream' ? ACC : MUT); doc.text(CV.role, tx, y);
    if (on.has('contact')) {
      y += 6; doc.setFontSize(9); color(MUT);
      doc.splitTextToSize(CV.contact.join('   |   '), R - tx).forEach((l) => { doc.text(l, tx, y); y += 4.5; });
    }
    y = Math.max(y, jpg ? 12 + 34.7 : y) + (style === 'cream' ? 12 : 6);
    if (style !== 'cream') { doc.setDrawColor(29, 26, 22); doc.setLineWidth(0.4); doc.line(M, y - 3, R, y - 3); y += 3; }

    const heading = (t) => {
      room(14); doc.setFont('helvetica', 'bold'); doc.setFontSize(12); color(style === 'cream' ? ACC : INK); doc.text(t, M, y);
      doc.setDrawColor(200, 190, 172); doc.setLineWidth(0.2); doc.line(M, y + 2, R, y + 2); y += 8;
    };
    const para = (t, x = M, w = R - M, size = 9.5) => {
      doc.setFont('helvetica', 'normal'); doc.setFontSize(size); color(INK);
      doc.splitTextToSize(t, w).forEach((l) => { room(5); doc.text(l, x, y); y += 4.6; });
    };
    const rowRight = (t) => { doc.setFont('helvetica', 'normal'); doc.setFontSize(9); color(MUT); doc.text(t, R, y, { align: 'right' }); };

    if (on.has('summary')) { heading('Summary'); para(CV.summary); y += 4; }
    if (on.has('experience')) {
      heading('Experience');
      CV.experience.forEach((x) => {
        room(12); doc.setFont('helvetica', 'bold'); doc.setFontSize(10.5); color(INK); doc.text(`${x.role}, ${x.org}`, M, y); rowRight(x.dates); y += 5.5;
        x.points.forEach((p) => { room(6); doc.setFillColor(INK[0], INK[1], INK[2]); doc.circle(M + 1.6, y - 1.2, 0.6, 'F'); para(p, M + 5, R - M - 5); y += 0.8; });
        y += 3;
      });
      y += 1;
    }
    if (on.has('skills')) { heading('Accounting skills'); para(CV.skills.join('  ·  ')); y += 4; }
    if (on.has('software')) {
      heading('Software');
      CV.software.forEach(([k, v]) => { room(6); doc.setFont('helvetica', 'bold'); doc.setFontSize(9.5); color(INK); doc.text(`${k}:`, M, y); const kw = doc.getTextWidth(`${k}: `); para(v, M + kw, R - M - kw); y += 0.6; });
      y += 4;
    }
    if (on.has('education')) {
      heading('Education');
      CV.education.forEach(([d, s, yr]) => {
        room(6); doc.setFont('helvetica', 'bold'); doc.setFontSize(9.5); color(INK); doc.text(d, M, y);
        const dw = doc.getTextWidth(d); doc.setFont('helvetica', 'normal'); doc.text(`, ${s}`, M + dw, y); rowRight(yr); y += 5.6;
      });
    }
    doc.save('Rao-Ali-Badar-CV.pdf');
  }

  const dl = dlg.querySelector('.cv-dl');
  dl.addEventListener('click', async () => {
    if (!opts().on.size || (opts().on.size === 1 && opts().on.has('photo'))) { status.textContent = 'Pick at least one section first.'; return; }
    dl.disabled = true; status.textContent = 'Making your PDF...';
    try { await build(); status.textContent = 'Downloaded: Rao-Ali-Badar-CV.pdf'; }
    catch { status.textContent = 'The PDF tool did not load. Check your connection and try again.'; }
    finally { dl.disabled = false; }
  });

  // ---------- open / close ----------
  const box = dlg.querySelector('.cv-in');
  const open = () => {
    if (dlg.open) return;
    preview(); status.textContent = '';
    dlg.showModal(); lenis.stop();
    gsap.fromTo(box, { y: 30, opacity: 0, scale: 0.97 }, { y: 0, opacity: 1, scale: 1, duration: 0.6, ease: 'power3.out', clearProps: 'transform,opacity' });
    gsap.fromTo(paper, { y: 24, opacity: 0 }, { y: 0, opacity: 1, duration: 0.7, delay: 0.15, ease: 'power3.out', clearProps: 'transform,opacity' });
  };
  const close = () => {
    if (!dlg.open) return;
    gsap.to(box, { y: 20, opacity: 0, duration: 0.3, ease: 'power2.in', onComplete: () => { dlg.close(); gsap.set(box, { clearProps: 'transform,opacity' }); lenis.start(); } });
  };
  btns.forEach((b) => b.addEventListener('click', open));
  dlg.querySelector('.cv-x').addEventListener('click', close);
  dlg.addEventListener('cancel', (e) => { e.preventDefault(); close(); });
  dlg.addEventListener('click', (e) => { if (e.target === dlg) close(); });
}
