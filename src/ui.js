import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';
import { initCV } from './cv.js';
import { PH } from './phases.js';
import { initFinance } from './finance.js';
import { initInk } from './inkfx.js';

export function initUI({ onReady, pressKey, setMode }) {
  // ---------- smooth scroll (Lenis) wired into ScrollTrigger ----------
  const lenis = new Lenis({ duration: 1.15, smoothWheel: true });
  lenis.on('scroll', ScrollTrigger.update);
  gsap.ticker.add((time) => lenis.raf(time * 1000));
  lenis.stop();
  window.__lenis = lenis;
  document.querySelectorAll('[data-goto]').forEach((a) => a.addEventListener('click', (e) => {
    e.preventDefault(); lenis.scrollTo(a.dataset.goto, { duration: 1.6 });
  }));

  // ---------- loader: big counter, then curtain lifts ----------
  const count = document.querySelector('.lcount');
  const o = { v: 0 };
  gsap.to(o, {
    v: 100, duration: 1.9, ease: 'power2.inOut',
    onUpdate: () => { count.textContent = Math.round(o.v); },
    onComplete: () => {
      gsap.timeline()
        .to('#loader .lname, #loader .lcount', { yPercent: -30, opacity: 0, duration: 0.45, ease: 'power2.in' })
        .to('#loader', { clipPath: 'inset(0 0 100% 0)', duration: 1, ease: 'power4.inOut' }, '-=0.1')
        .add(() => { document.getElementById('loader').remove(); lenis.start(); });
      onReady();
      gsap.from('.hero .reveal', { y: 30, opacity: 0, duration: 1, stagger: 0.1, ease: 'power3.out', delay: 0.9 });
      gsap.from('.nav > *', { y: -24, opacity: 0, duration: 0.9, stagger: 0.08, delay: 0.8, ease: 'power3.out', clearProps: 'transform' });
    },
  });

  // ---------- nav stays fixed; it gets a frosted bar once the page has scrolled ----------
  const nav = document.querySelector('.nav');
  const navBar = (y) => nav.classList.toggle('scrolled', y > 40);
  lenis.on('scroll', ({ scroll }) => navBar(scroll));
  navBar(window.scrollY);

  initCV(lenis);

  // ---------- page progress line ----------
  gsap.to('.progress', { scaleX: 1, ease: 'none', scrollTrigger: { start: 0, end: 'max', scrub: 0.3 } });

  // ---------- generic mask + fade reveals ----------
  document.querySelectorAll('section:not(.hero) .mask > span').forEach((el) => {
    gsap.from(el, { yPercent: 105, duration: 1.1, ease: 'power4.out', scrollTrigger: { trigger: el.parentElement, start: 'top 85%' } });
  });
  document.querySelectorAll('section:not(.hero) .reveal').forEach((el) => {
    gsap.from(el, { y: 40, opacity: 0, duration: 1, ease: 'power3.out', scrollTrigger: { trigger: el, start: 'top 88%' } });
  });

  // ---------- 0) HERO: held briefly while the globe turns to face Pakistan and comes closer (main.js reads the progress) ----------
  const heroPin = ScrollTrigger.create({ trigger: '#hero', start: 'top top', end: '+=60%', pin: true });

  // ---------- 1) UNIFY: pinned statement, letters light up, cards float past ----------
  const h = document.getElementById('unifyText');
  const wrapChars = (node) => {
    [...node.childNodes].forEach((n) => {
      if (n.nodeType === 3) {
        const frag = document.createDocumentFragment();
        [...n.textContent].forEach((ch) => {
          const s = document.createElement('span'); s.className = 'ch'; s.textContent = ch; frag.appendChild(s);
        });
        n.replaceWith(frag);
      } else if (n.nodeType === 1 && n.tagName !== 'BR') wrapChars(n);
    });
  };
  wrapChars(h);
  const utl = gsap.timeline({ scrollTrigger: { trigger: '#unify', start: 'top top', end: '+=100%', pin: true, scrub: 0.8 } });
  utl.to('#unifyText .ch', { opacity: 1, stagger: 0.04, ease: 'none', duration: 0.4 }, 0);
  // on phones the cards stay in the space above and below the heading, so they never cover it
  const phone = matchMedia('(max-width:860px)').matches;
  document.querySelectorAll('.fcard').forEach((c, i) => {
    // cards drift from above to below, tilting in 3D as they pass, like cards dropped onto a desk
    const sp = parseFloat(c.dataset.speed), above = phone ? 24 : 420, below = phone ? 24 : 380, side = i % 2 ? 1 : -1;
    utl.fromTo(c, { y: -above * sp, rotate: side * (phone ? 3 : 7) * sp, rotationX: phone ? 0 : 28, rotationY: side * (phone ? 0 : 18), scale: 0.88, transformPerspective: 900 },
      { y: below * sp, rotate: -side * (phone ? 2 : 3), rotationX: phone ? 0 : -14, rotationY: -side * (phone ? 0 : 8), scale: 1, transformPerspective: 900, ease: 'none', duration: 1 }, 0);
  });

  // ---------- 2) STEPS: pinned list (Reconcile / Report / Automate) drives the laptop screen, then the screen breaks ----------
  const steps = [...document.querySelectorAll('.step')];
  const descs = [...document.querySelectorAll('.step-desc span')];
  let cur = -1;
  const setStep = (i, fromScroll = true) => {
    if (i === cur) return; cur = i;
    steps.forEach((s, j) => { s.classList.toggle('on', j === i); s.classList.toggle('past', j < i); });
    descs.forEach((d, j) => d.classList.toggle('on', j === i));
    if (fromScroll) setMode(steps[i].dataset.mode);
  };
  setStep(0, false);
  // the first STEPS_END of the pin walks the three steps (the ink mark plays beside them, inkfx.js); after that
  // the list and the mark fade out, the section takes the Toolkit cream and the client folder comes in (main.js)
  const STEPS_END = PH.stepsEnd;
  const fadeEls = [...document.querySelectorAll('.steps-list, .ink-stage')];
  const stepsPin = ScrollTrigger.create({
    trigger: '#steps', start: 'top top', end: '+=300%', pin: true,
    onUpdate: (s) => {
      setStep(Math.min(2, Math.floor((s.progress / STEPS_END) * 3)));
      const f = Math.min(1, Math.max(0, (s.progress - STEPS_END) / 0.03));
      fadeEls.forEach((el) => { el.style.opacity = 1 - f; el.style.transform = f ? `translateY(${-24 * f}px)` : ''; });
    },
    onEnter: () => setMode(steps[Math.max(0, cur)].dataset.mode),
    onEnterBack: () => setMode(steps[Math.max(0, cur)].dataset.mode),
    onLeaveBack: () => setMode('dash'),
  });

  // ---------- skills: marquees that react to scroll velocity ----------
  document.querySelectorAll('.marquee').forEach((m) => {
    const track = m.querySelector('.track');
    track.innerHTML += track.innerHTML; // duplicate for a seamless loop
    const dir = parseFloat(m.dataset.dir);
    const tw = dir > 0
      ? gsap.fromTo(track, { xPercent: 0 }, { xPercent: -50, duration: 30, ease: 'none', repeat: -1 })
      : gsap.fromTo(track, { xPercent: -50 }, { xPercent: 0, duration: 30, ease: 'none', repeat: -1 });
    ScrollTrigger.create({
      trigger: m, start: 'top bottom', end: 'bottom top',
      onUpdate: (st) => {
        const v = Math.min(6, 1 + Math.abs(st.getVelocity()) / 300);
        gsap.timeline({ overwrite: true }).to(tw, { timeScale: v, duration: 0.2 }).to(tw, { timeScale: 1, duration: 1.2 });
      },
    });
  });
  document.querySelectorAll('.sk .bar i').forEach((b) => {
    gsap.to(b, { scaleX: b.dataset.v / 100, duration: 1.6, ease: 'power3.out', scrollTrigger: { trigger: b, start: 'top 92%' } });
  });
  gsap.from('.sk', { y: 80, opacity: 0, duration: 1, stagger: 0.1, ease: 'power3.out', scrollTrigger: { trigger: '.skill-grid', start: 'top 85%' } });

  // ---------- services: rolodex ----------
  // The stage (heading + cards) is pinned; the five cards hang on a rail. Each stretch of the scroll flips the
  // front card towards the viewer and down past the rail, and the next card straightens up behind it.
  const svcSec = document.getElementById('services');
  svcSec.classList.add('rolo');
  const deck = svcSec.querySelector('.svc-list');
  const cards = [...deck.querySelectorAll('.svc')];
  deck.insertAdjacentHTML('beforeend', '<div class="rolo-rail" aria-hidden="true"></div><div class="rolo-base" aria-hidden="true"></div>');
  deck.insertAdjacentHTML('afterend', '<div class="rolo-dots" aria-hidden="true">' + cards.map(() => '<i></i>').join('') + '</div>');
  const dots = [...svcSec.querySelectorAll('.rolo-dots i')];
  const smooth = (x) => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); };
  const setDeck = (pr) => {
    const n = cards.length;
    const f = Math.min(n - 1, Math.max(0, pr * (n - 0.5) - 0.2)); // a short rest on the first and the last card
    cards.forEach((c, i) => {
      let rx, y = 0, op = 1;
      if (f > i) { const t = smooth((f - i - 0.12) / 0.76); rx = -172 * t; y = 26 * t; op = 1 - smooth((t - 0.7) / 0.3); } // flipping / flipped
      else { rx = Math.min(4, i - f) * 7; y = -Math.min(4, i - f) * 9; } // waiting behind, leaning back a little more each
      gsap.set(c, { xPercent: -50, rotationX: rx, y, opacity: op, z: f > i ? 0 : -Math.min(4, i - f) * 14 });
      c.style.zIndex = rx < -90 ? 30 + i : f > i ? 50 + i : 40 - i; // once past upright it drops behind the rail
      c.classList.toggle('back', rx < -90);
    });
    const on = Math.round(f);
    dots.forEach((d, k) => d.classList.toggle('on', k === on));
  };
  setDeck(0);
  ScrollTrigger.create({
    trigger: svcSec.querySelector('.rolo-stage'), start: 'top top', end: () => '+=' + Math.round(window.innerHeight * 0.75 * (cards.length - 0.5)),
    pin: true, invalidateOnRefresh: true, onUpdate: (st) => setDeck(st.progress),
  });

  document.getElementById('services').classList.add('ticks');
  document.querySelectorAll('#services .ops-card').forEach((c) => {
    const items = [...c.querySelectorAll('li')];
    ScrollTrigger.create({
      trigger: c, start: 'top 75%', end: () => '+=' + Math.max(window.innerHeight * 0.8, c.offsetHeight * 0.9), invalidateOnRefresh: true,
      onUpdate: (s) => { const n = Math.round(s.progress * items.length); items.forEach((li, k) => li.classList.toggle('on', k < n)); },
      onLeave: () => items.forEach((li) => li.classList.add('on')),
    });
  });

  // ---------- 3) WORK: horizontal pinned scroll ----------
  const trackH = document.querySelector('.track-h');
  const dist = () => trackH.scrollWidth - window.innerWidth;
  const htw = gsap.to(trackH, {
    x: () => -dist(), ease: 'none',
    scrollTrigger: { trigger: '#work', start: 'top top', end: () => '+=' + dist(), pin: true, scrub: 0.8, invalidateOnRefresh: true },
  });
  document.querySelectorAll('.pcard .viz').forEach((v) => {
    const c = v.closest('.pcard');
    gsap.fromTo(v, { x: 60, rotate: 4 }, {
      x: -60, rotate: -2, ease: 'none',
      scrollTrigger: { trigger: c, containerAnimation: htw, start: 'left right', end: 'right left', scrub: true },
    });
  });

  initFinance({ horiz: htw });
  initInk();

  // ---------- CALC: held in place while the calculator builds itself (main.js reads the progress) ----------
  const calcPin = ScrollTrigger.create({ trigger: '#calc', start: 'top top', end: '+=110%', pin: true });

  // ---------- counters ----------
  // The HTML already shows the real value (so it is right without JS); the count-up from 0 only starts once
  // the number is on screen, and is skipped with reduced motion.
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (!reduced) document.querySelectorAll('[data-count]').forEach((el) => {
    const end = parseFloat(el.dataset.count), o2 = { v: 0 };
    const small = el.querySelector('small');
    const suf = small ? small.outerHTML : (el.dataset.suffix || '');
    const show = () => { el.innerHTML = (end % 1 ? o2.v.toFixed(1) : Math.round(o2.v).toLocaleString('en-US')) + suf; };
    ScrollTrigger.create({ trigger: el, start: 'top 90%', once: true, onEnter: () => { o2.v = 0; show(); gsap.to(o2, { v: end, duration: 1.2, ease: 'power2.out', onUpdate: show }); } });
  });

  // ---------- nav bar turns cream while the cream contact block is under it ----------
  ScrollTrigger.create({ trigger: '.contact', start: 'top 60px', end: 'bottom top', toggleClass: { targets: '.nav', className: 'on-dark' } });

  // ---------- numbers: odometer roll ----------
  // The real value stays in the HTML (and in aria-label), so it reads correctly without JS.
  const odoCols = [];
  document.querySelectorAll('[data-odo]').forEach((el) => {
    const txt = el.textContent.trim();
    el.setAttribute('aria-label', txt);
    el.innerHTML = [...txt].map((ch) => {
      if (!/\d/.test(ch)) return ch;
      // the hidden <em> keeps the digit's real width; the column rolls one full turn 0–9, then the target
      const digits = '0123456789' + ch;
      return `<span class="odo" aria-hidden="true"><em>${ch}</em><span>${[...digits].map((d) => `<i>${d}</i>`).join('')}</span></span>`;
    }).join('');
    odoCols.push(...el.querySelectorAll('.odo > span'));
  });
  if (odoCols.length) {
    gsap.fromTo(odoCols, { yPercent: 0 }, {
      yPercent: (-100 * 10) / 11, // the target digit is the 11th row
      duration: 2, ease: 'power3.out', stagger: 0.07,
      scrollTrigger: { trigger: '.num-grid', start: 'top 85%' },
    });
  }

  // ---------- work cards: hover tilt + glare (mouse only) ----------
  if (matchMedia('(hover:hover) and (pointer:fine)').matches) {
    document.querySelectorAll('.pcard').forEach((c) => {
      gsap.set(c, { transformPerspective: 1000 });
      const rx = gsap.quickTo(c, 'rotationX', { duration: 0.6, ease: 'power3.out' });
      const ry = gsap.quickTo(c, 'rotationY', { duration: 0.6, ease: 'power3.out' });
      c.addEventListener('pointermove', (e) => {
        const r = c.getBoundingClientRect();
        const px = (e.clientX - r.left) / r.width, py = (e.clientY - r.top) / r.height;
        ry((px - 0.5) * 8); rx((0.5 - py) * 6);
        c.style.setProperty('--gx', px * 100 + '%'); c.style.setProperty('--gy', py * 100 + '%');
      });
      c.addEventListener('pointerleave', () => { rx(0); ry(0); });
    });
  }

  // ---------- contact: section slides up over the page ----------
  gsap.from('.contact', { yPercent: 12, ease: 'none', scrollTrigger: { trigger: '.contact', start: 'top bottom', end: 'top 40%', scrub: true } });

  // ---------- calculator demo chips ----------
  document.querySelectorAll('[data-seq]').forEach((btn) => btn.addEventListener('click', () => {
    btn.dataset.seq.split(' ').forEach((k, i) => setTimeout(() => pressKey(k), i * 150));
  }));

  // ---------- magnetic buttons + cursor ----------
  document.querySelectorAll('.btn, .try button, .pill a').forEach((b) => {
    b.addEventListener('pointermove', (e) => {
      const r = b.getBoundingClientRect();
      gsap.to(b, { x: (e.clientX - r.left - r.width / 2) * 0.3, y: (e.clientY - r.top - r.height / 2) * 0.4, duration: 0.4, ease: 'power3.out' });
    });
    b.addEventListener('pointerleave', () => gsap.to(b, { x: 0, y: 0, duration: 0.7, ease: 'elastic.out(1,0.4)' }));
  });
  const cur2 = document.querySelector('.cursor');
  const xTo = gsap.quickTo(cur2, 'x', { duration: 0.25, ease: 'power3' });
  const yTo = gsap.quickTo(cur2, 'y', { duration: 0.25, ease: 'power3' });
  window.addEventListener('pointermove', (e) => { xTo(e.clientX); yTo(e.clientY); });
  document.querySelectorAll('a, button, .pcard').forEach((el) => {
    el.addEventListener('pointerenter', () => cur2.classList.add('big'));
    el.addEventListener('pointerleave', () => cur2.classList.remove('big'));
  });

  return { heroPin, stepsPin, calcPin };
}
