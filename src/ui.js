import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';
import { initCV } from './cv.js';
import { initFinance } from './finance.js';

// Annual-report layout (2026-12-15): no loader, cursor, marquees or card tilt. What moves is accounting work:
// the bank reconciliation in the hero ticks off once on load, the journal entry in "What I do" is written as the
// list moves on (pinned), the calculator builds itself (pinned, main.js), and the key figures roll in.
// Every one of them holds its finished state in the HTML.

const money = (v) => v.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const clamp01 = (v) => Math.min(1, Math.max(0, v));

// ---------- hero: statement lines matched one by one; the duplicate is flagged, removed, and the difference goes to 0.00 ----------
function playRecon() {
  const fig = document.querySelector('.recon');
  if (!fig) return;
  const rows = [...fig.querySelectorAll('tbody tr')];
  const diff = fig.querySelector('.diff');
  const dupRow = rows.find((r) => r.classList.contains('dup'));
  const dupAmt = dupRow ? Math.abs(parseFloat(dupRow.cells[3].textContent.replace(/,/g, ''))) : 0;
  const status = rows.map((r) => r.querySelector('.st').innerHTML);
  // rewind to the unmatched state
  fig.classList.add('run');
  rows.forEach((r) => { r.classList.add('todo'); r.classList.remove('dup'); r.querySelector('.st').textContent = '—'; });
  diff.textContent = money(dupAmt);
  const tl = gsap.timeline({ delay: 0.6 });
  rows.forEach((r, i) => {
    if (r === dupRow) {
      tl.add(() => { r.classList.remove('todo'); r.classList.add('flag'); r.querySelector('.st').innerHTML = '✕<span class="stx"> Duplicate</span>'; })
        .add(() => { r.classList.remove('flag'); r.classList.add('dup'); r.querySelector('.st').innerHTML = status[i]; }, '+=0.8');
      const o = { v: dupAmt };
      tl.to(o, { v: 0, duration: 0.6, ease: 'power2.out', onUpdate: () => { diff.textContent = money(o.v); } }, '<');
    } else {
      tl.add(() => { r.classList.remove('todo'); r.classList.add('flash'); r.querySelector('.st').innerHTML = status[i]; })
        .add(() => r.classList.remove('flash'), '+=0.35');
    }
  });
  tl.add(() => fig.classList.add('done'), '+=0.2');
}

export function initUI({ onReady, pressKey, setMode }) {
  // ---------- smooth scroll (Lenis) wired into ScrollTrigger ----------
  const lenis = new Lenis({ duration: 1.05, smoothWheel: true });
  lenis.on('scroll', ScrollTrigger.update);
  gsap.ticker.add((time) => lenis.raf(time * 1000));
  window.__lenis = lenis;
  document.querySelectorAll('[data-goto]').forEach((a) => a.addEventListener('click', (e) => {
    e.preventDefault(); lenis.scrollTo(a.dataset.goto, { duration: 1.2, offset: a.dataset.goto === '#hero' ? 0 : -10 });
  }));

  initCV(lenis);
  onReady();
  playRecon();

  // ---------- WHAT I DO: pinned; each step writes the next part of the journal entry, then it is posted ----------
  const steps = [...document.querySelectorAll('.step')];
  const descs = [...document.querySelectorAll('.step-desc span')];
  const je = document.querySelector('.je');
  const lines = je ? [...je.querySelectorAll('.je-l')] : [];
  // line k is written over [from, to] of the pin: Dr with step 1, Cr with step 2, total + narration with step 3
  const LINE_AT = [[0.04, 0.2], [0.34, 0.5], [0.64, 0.76], [0.7, 0.82]];
  const POST_AT = 0.88;
  let cur = -1;
  const setStep = (i) => {
    if (i === cur) return; cur = i;
    steps.forEach((s, j) => { s.classList.toggle('on', j === i); s.classList.toggle('past', j < i); });
    descs.forEach((d, j) => d.classList.toggle('on', j === i));
    setMode(steps[i].dataset.mode);
  };
  const writeEntry = (p) => {
    // clipped cell by cell (clip-path on a table row is not reliable), so a row is written left to right
    lines.forEach((el, k) => {
      const [a, b] = LINE_AT[Math.min(k, LINE_AT.length - 1)];
      const q = clamp01((p - a) / (b - a));
      const parts = el.tagName === 'TR' ? [...el.cells] : [el];
      parts.forEach((c, j) => {
        const f = clamp01(q * parts.length - j);
        c.style.clipPath = f >= 1 ? '' : `inset(0 ${(100 * (1 - f)).toFixed(1)}% 0 0)`;
      });
    });
    je.classList.toggle('posted', p >= POST_AT);
  };
  setStep(0);
  if (je) { je.classList.add('run'); writeEntry(0); }
  const stepsPin = ScrollTrigger.create({
    trigger: '#steps', start: 'top top', end: '+=180%', pin: true,
    onUpdate: (s) => {
      setStep(Math.min(2, Math.floor((s.progress / 0.95) * 3)));
      if (je) writeEntry(s.progress);
    },
  });

  // ---------- services: the operations list ticks on item by item as it scrolls past ----------
  document.getElementById('services').classList.add('ticks');
  document.querySelectorAll('#services .ops-card').forEach((c) => {
    const items = [...c.querySelectorAll('li')];
    ScrollTrigger.create({
      trigger: c, start: 'top 80%', end: () => '+=' + Math.max(window.innerHeight * 0.6, c.offsetHeight * 0.7), invalidateOnRefresh: true,
      onUpdate: (s) => { const n = Math.round(s.progress * items.length); items.forEach((li, k) => li.classList.toggle('on', k < n)); },
      onLeave: () => items.forEach((li) => li.classList.add('on')),
    });
  });

  initFinance({});

  // ---------- CALC: held in place while the calculator builds itself (main.js reads the progress) ----------
  const calcPin = ScrollTrigger.create({ trigger: '#calc', start: 'top top', end: '+=110%', pin: true });

  // ---------- key figures: odometer roll (the real value stays in the HTML and in aria-label) ----------
  const odoCols = [];
  document.querySelectorAll('[data-odo]').forEach((el) => {
    const txt = el.textContent.trim();
    el.setAttribute('aria-label', txt);
    el.innerHTML = [...txt].map((ch) => {
      if (!/\d/.test(ch)) return ch;
      const digits = '0123456789' + ch;
      return `<span class="odo" aria-hidden="true"><em>${ch}</em><span>${[...digits].map((d) => `<i>${d}</i>`).join('')}</span></span>`;
    }).join('');
    odoCols.push(...el.querySelectorAll('.odo > span'));
  });
  if (odoCols.length) {
    gsap.fromTo(odoCols, { yPercent: 0 }, {
      yPercent: (-100 * 10) / 11, duration: 1.6, ease: 'power3.out', stagger: 0.06,
      scrollTrigger: { trigger: '.num-grid', start: 'top 85%' },
    });
  }

  // ---------- calculator demo chips ----------
  document.querySelectorAll('[data-seq]').forEach((btn) => btn.addEventListener('click', () => {
    btn.dataset.seq.split(' ').forEach((k, i) => setTimeout(() => pressKey(k), i * 150));
  }));

  // the hero is no longer pinned; main.js still reads a progress from it
  return { heroPin: { progress: 0 }, stepsPin, calcPin };
}
