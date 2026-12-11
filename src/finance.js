// Finance-themed pieces: the debit/credit scale, the mock-up cards (ledger, bank rec, budget chart, invoice,
// month-end close, CRM), the experience timeline, the calculator's finance tools and the contact form.
// The HTML always holds the finished state; these only rewind it and play it once when it scrolls into view.
// With prefers-reduced-motion nothing moves and the finished state stays.
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
const EASE = 'power2.out';
const money = (v) => v.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

// plays tl once, the first time el comes into view (inside the horizontal work track when `horiz` is given)
function once(el, tl, horiz) {
  tl.pause();
  ScrollTrigger.create({
    trigger: el, once: true, start: horiz ? 'left 72%' : 'top 78%', containerAnimation: horiz || undefined,
    onEnter: () => tl.play(),
  });
}

// ---------- b) debit = credit scale ----------
function balance() {
  const b = document.querySelector('.balance');
  if (!b || RM) return;
  const beam = b.querySelector('.beam'), L = b.querySelector('.pan-l'), R = b.querySelector('.pan-r');
  const dr = b.querySelector('.dr'), cr = b.querySelector('.cr'), ok = b.querySelector('.bal-ok');
  const s = { a: 9, d: 0, c: 0 };
  const draw = () => {
    const r = (s.a * Math.PI) / 180, dy = Math.sin(r) * 80;
    gsap.set(beam, { rotation: s.a, svgOrigin: '110 20' });
    gsap.set(L, { y: -dy }); gsap.set(R, { y: dy });
    dr.textContent = money(s.d); cr.textContent = money(s.c);
  };
  draw(); gsap.set(ok, { opacity: 0 });
  const tl = gsap.timeline({ onUpdate: draw })
    .to(s, { d: 48250, duration: 0.9, ease: EASE }, 0)
    .to(s, { a: -6, duration: 0.6, ease: EASE }, 0)
    .to(s, { c: 48250, duration: 1.1, ease: EASE }, 0.3)
    .to(s, { a: 0, duration: 0.8, ease: 'power3.out' }, 0.7)
    .to(ok, { opacity: 1, duration: 0.4, ease: EASE }, 1.3);
  tl.pause();
  ScrollTrigger.create({ trigger: '#unify', start: 'top 35%', once: true, onEnter: () => tl.play() });
}

// ---------- d) general ledger: rows type in, then the stamp ----------
function ledger(m, horiz) {
  const rows = m.querySelectorAll('.gl-row:not(.gl-h)'), stamp = m.querySelector('.stamp');
  gsap.set(rows, { clipPath: 'inset(0 100% 0 0)' });
  gsap.set(stamp, { opacity: 0, scale: 1.6 });
  once(m, gsap.timeline()
    .to(rows, { clipPath: 'inset(0 0% 0 0)', duration: 0.5, ease: 'none', stagger: 0.32 })
    .to(stamp, { opacity: 1, scale: 1, duration: 0.45, ease: 'power3.out' }, '+=0.15'), horiz);
}

// ---------- g) month-end close: five steps fill one by one ----------
function close(m, horiz) {
  const bar = m.querySelector('.close-bar i'), steps = [...m.querySelectorAll('li')];
  gsap.set(bar, { scaleX: 0 });
  steps.forEach((li) => li.classList.add('todo'));
  const tl = gsap.timeline();
  steps.forEach((li, i) => {
    tl.to(bar, { scaleX: (i + 1) / steps.length, duration: 0.5, ease: EASE })
      .add(() => li.classList.remove('todo'), '-=0.1')
      .to({}, { duration: 0.15 });
  });
  once(m, tl, horiz);
}

// ---------- c) bank rec: rows connect and turn green; one duplicate flashes red, then resolves ----------
function bankRec(m, horiz) {
  const rows = [...m.querySelectorAll('.rec-row')], foot = m.querySelector('.rec-foot');
  const dup = m.querySelector('.rec-row.dup'), label = dup && dup.querySelector('em');
  rows.forEach((r) => { if (r !== dup) r.classList.add('todo'); });
  gsap.set(m.querySelectorAll('.rec-row i'), { scaleX: 0 });
  gsap.set(foot, { opacity: 0 });
  if (dup) { dup.classList.remove('dup'); dup.classList.add('todo', 'was-dup'); gsap.set(label, { opacity: 0 }); }
  const tl = gsap.timeline();
  rows.forEach((r) => {
    if (r === dup) {
      tl.add(() => { r.classList.remove('todo'); r.classList.add('dup', 'flag'); label.textContent = 'Duplicate flagged'; })
        .to(label, { opacity: 1, duration: 0.3 })
        .fromTo(r, { x: -3 }, { x: 0, duration: 0.4, ease: 'power3.out' }, '<')
        .add(() => { r.classList.remove('flag'); label.textContent = 'Duplicate removed'; }, '+=0.6');
    } else {
      tl.to(r.querySelector('i'), { scaleX: 1, duration: 0.4, ease: EASE })
        .add(() => r.classList.remove('todo'), '-=0.15');
    }
  });
  tl.to(foot, { opacity: 1, duration: 0.4, ease: EASE });
  once(m, tl, horiz);
}

// ---------- e) budget vs actual bars + cash-flow line draw; the variance counts up ----------
function variance(m, horiz) {
  const bars = m.querySelectorAll('rect'), line = m.querySelector('.cash'), n = m.querySelector('.var-n');
  const end = parseFloat(n.textContent), o = { v: 0 };
  gsap.set(bars, { scaleY: 0 }); gsap.set(line, { strokeDashoffset: 1 }); n.textContent = '0.0';
  once(m, gsap.timeline()
    .to(bars, { scaleY: 1, duration: 0.6, ease: EASE, stagger: 0.06 })
    .to(line, { strokeDashoffset: 0, duration: 1.1, ease: 'power1.out' }, 0.3)
    .to(o, { v: end, duration: 1.1, ease: EASE, onUpdate: () => { n.textContent = o.v.toFixed(1); } }, 0.3), horiz);
}

// ---------- f) invoice prints out of the slot, then PAID ----------
function invoice(m, horiz) {
  const paper = m.querySelector('.inv-paper'), stamp = m.querySelector('.stamp');
  gsap.set(paper, { yPercent: -101 }); gsap.set(stamp, { opacity: 0, scale: 1.8 });
  once(m, gsap.timeline()
    .to(paper, { yPercent: 0, duration: 1.2, ease: 'power2.out' })
    .to(stamp, { opacity: 1, scale: 1, duration: 0.45, ease: 'power3.out' }, '+=0.1'), horiz);
}

// ---------- CRM records: rows come in, the copy is merged ----------
function crm(m, horiz) {
  const rows = m.querySelectorAll('.crm-row'), dup = m.querySelector('.crm-row.dup');
  gsap.set(rows, { opacity: 0, y: 8 });
  dup.classList.remove('dup');
  once(m, gsap.timeline()
    .to(rows, { opacity: 1, y: 0, duration: 0.4, ease: EASE, stagger: 0.18 })
    .add(() => dup.classList.add('dup'), '+=0.3')
    .to(dup, { opacity: 0.6, duration: 0.4 }), horiz);
}

const PLAY = { 'm-gl': ledger, 'm-close': close, 'm-rec': bankRec, 'm-var': variance, 'm-inv': invoice, 'm-crm': crm };

export function initFinance({ horiz }) {
  if (!RM) {
    balance();
    document.querySelectorAll('.mock').forEach((m) => {
      const k = Object.keys(PLAY).find((c) => m.classList.contains(c));
      if (k) PLAY[k](m, m.closest('.track-h') ? horiz : null);
    });
    // the experience timeline's gold line grows with the scroll
    const tl = document.querySelector('.timeline');
    if (tl) ScrollTrigger.create({ trigger: tl, start: 'top 70%', end: 'bottom 60%', onUpdate: (s) => tl.style.setProperty('--tp', s.progress.toFixed(3)) });
  }
  tools();
  contactForm();
}

// ---------- calculator: finance tools (tabs, PKR / USD formatting) ----------
function tools() {
  const tabs = [...document.querySelectorAll('.tool-tabs [role=tab]')];
  if (!tabs.length) return;
  let cur = 'PKR';
  const fmt = (v) => (isFinite(v) ? new Intl.NumberFormat('en-US', { style: 'currency', currency: cur, currencyDisplay: cur === 'PKR' ? 'code' : 'symbol', minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(v) : '—');
  const num = (f, k) => parseFloat(String(f.elements[k].value).replace(/[, ]/g, ''));
  const cell = (label, value, cls = '') => `<span>${label}<b class="${cls}">${value}</b></span>`;
  const CALC = {
    gst: (f) => { const a = num(f, 'a'), r = num(f, 'r'), t = (a * r) / 100; return cell('Tax', fmt(t)) + cell('Total', fmt(a + t)); },
    emi: (f) => {
      const p = num(f, 'p'), r = num(f, 'r') / 1200, n = Math.round(num(f, 'n'));
      const e = r ? (p * r * (1 + r) ** n) / ((1 + r) ** n - 1) : p / n;
      return cell('Monthly EMI', fmt(e)) + cell('Total paid', fmt(e * n)) + cell('Interest', fmt(e * n - p));
    },
    var: (f) => {
      const b = num(f, 'b'), a = num(f, 'a'), d = a - b, pc = (d / b) * 100;
      return cell('Variance', fmt(d)) + cell('Variance %', isFinite(pc) ? (pc > 0 ? '+' : '') + pc.toFixed(1) + '%' : '—', Math.abs(pc) > 5 ? 'bad' : 'ok')
        + cell('Status', isFinite(pc) ? (d > 0 ? 'Over budget' : d < 0 ? 'Under budget' : 'On budget') : '—');
    },
  };
  const forms = [...document.querySelectorAll('.tf[data-tool]')];
  const run = (f) => { f.parentElement.querySelector('.tool-out').innerHTML = CALC[f.dataset.tool](f); };
  forms.forEach((f) => { f.addEventListener('input', () => run(f)); run(f); });

  const select = (t, focus) => {
    tabs.forEach((x) => {
      const on = x === t;
      x.setAttribute('aria-selected', on); x.tabIndex = on ? 0 : -1;
      document.getElementById(x.getAttribute('aria-controls')).classList.toggle('off', !on);
    });
    if (focus) t.focus();
  };
  tabs.forEach((t, i) => {
    t.addEventListener('click', () => select(t));
    t.addEventListener('keydown', (e) => {
      const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
      if (d) { e.preventDefault(); select(tabs[(i + d + tabs.length) % tabs.length], true); }
    });
  });
  document.querySelectorAll('.cur button').forEach((b, _, all) => b.addEventListener('click', () => {
    cur = b.dataset.cur;
    all.forEach((x) => x.setAttribute('aria-pressed', x === b));
    forms.forEach(run);
  }));
}

// ---------- contact form: Formspree when content.js has an endpoint, otherwise the visitor's email app ----------
function contactForm() {
  const f = document.querySelector('.c-form');
  if (!f) return;
  const status = f.querySelector('.f-status');
  f.addEventListener('submit', async (e) => {
    e.preventDefault();
    const d = new FormData(f);
    if (!f.getAttribute('action')) {
      const body = `${d.get('message')}\n\n${d.get('name')} (${d.get('email')})`;
      location.href = `mailto:${f.dataset.mail}?subject=${encodeURIComponent('Portfolio enquiry from ' + d.get('name'))}&body=${encodeURIComponent(body)}`;
      status.textContent = 'Your email app should open with the message filled in.';
      return;
    }
    const btn = f.querySelector('button'); btn.disabled = true; status.textContent = 'Sending...';
    try {
      const r = await fetch(f.action, { method: 'POST', body: d, headers: { Accept: 'application/json' } });
      if (!r.ok) throw new Error(r.status);
      f.reset(); status.textContent = 'Thanks, your message was sent. I usually reply within a day.';
    } catch {
      status.textContent = `It didn't send. Please email ${f.dataset.mail} instead.`;
    } finally { btn.disabled = false; }
  });
}
