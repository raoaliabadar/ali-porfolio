// The ink mark beside the "What I do" list (markup: scripts/ink-svg.mjs). The page holds every version in its
// finished state; one is shown (INK_VARIANT in content.js, or ?ink=<name> to preview another). It plays once,
// in about 1.2 s, when the section scrolls into view. With reduced motion it simply stays finished.
import { gsap } from 'gsap';

// stroke-dash a line or path to "undrawn"
const undraw = (els) => els.forEach((el) => { const L = el.getTotalLength(); gsap.set(el, { strokeDasharray: L + 1, strokeDashoffset: L + 1 }); });
const wipeFrom0 = (els) => els.forEach((r) => { r.dataset.w = r.getAttribute('width'); r.setAttribute('width', 0); });

const PLAYERS = {
  stamp(svg, tl) {
    const stamp = svg.querySelector('.stamp'), bleed = svg.querySelector('.bleed');
    tl.from(svg.querySelectorAll('.row'), { opacity: 0, x: -8, stagger: 0.05, duration: 0.35, ease: 'power2.out' })
      // pressed down: from above and a little larger, a quick squash on contact, then the ink spreads a touch
      .fromTo(stamp, { opacity: 0, scale: 1.45, svgOrigin: '300 306' }, { opacity: 1, scale: 1, duration: 0.32, ease: 'power3.in' }, 0.3)
      .to(stamp, { scale: 0.97, duration: 0.07, ease: 'power1.out', svgOrigin: '300 306' })
      .to(stamp, { scale: 1, duration: 0.25, ease: 'power2.out', svgOrigin: '300 306' })
      .fromTo(bleed, { opacity: 0 }, { opacity: 0.28, duration: 0.5, ease: 'power2.out' }, '<-0.1');
  },
  ledger(svg, tl) {
    const lines = [...svg.querySelectorAll('.draw.rule')], dbl = [...svg.querySelectorAll('.dbl')];
    const wipes = [...svg.querySelectorAll('.wipe')];
    undraw([...lines, ...dbl]); wipeFrom0(wipes);
    tl.to(lines, { strokeDashoffset: 0, duration: 0.4, stagger: 0.03, ease: 'power2.out' });
    wipes.forEach((r, i) => tl.to(r, { attr: { width: +r.dataset.w }, duration: 0.18, ease: 'power1.out' }, 0.32 + i * 0.1));
    tl.to(dbl, { strokeDashoffset: 0, duration: 0.22, stagger: 0.06, ease: 'power2.out' })
      .from(svg.querySelector('.t-bal'), { opacity: 0, duration: 0.25 }, '<');
  },
  signature(svg, tl) {
    const wipe = svg.querySelector('.wipe'), line = svg.querySelector('.sig-line');
    undraw([line]); wipeFrom0([wipe]);
    tl.to(line, { strokeDashoffset: 0, duration: 0.3, ease: 'power2.out' })
      .to(wipe, { attr: { width: +wipe.dataset.w }, duration: 0.75, ease: 'power1.inOut' })
      .from(svg.querySelector('g.fade'), { opacity: 0, scale: 0.8, svgOrigin: '393 206', duration: 0.28, ease: 'back.out(2)' }, '-=0.1');
  },
  chart(svg, tl) {
    const line = svg.querySelector('.ink-line');
    undraw([line]);
    tl.to(line, { strokeDashoffset: 0, duration: 0.95, ease: 'power2.out' })
      .from(svg.querySelector('.area'), { opacity: 0, duration: 0.5, ease: 'power1.out' }, 0.35)
      .from(svg.querySelector('.end-dot'), { scale: 0, svgOrigin: '424 112', duration: 0.3, ease: 'back.out(2.4)' }, 0.85);
  },
  original(svg, tl) {
    const blot = svg.querySelector('.blot'), splats = svg.querySelectorAll('.splat');
    tl.from(svg.querySelector('.nib'), { opacity: 0, y: -16, duration: 0.3, ease: 'power2.out' })
      .from(svg.querySelector('.drop'), { attr: { cy: 70 }, opacity: 0, duration: 0.32, ease: 'power2.in' })
      .to(svg.querySelector('.drop'), { attr: { cy: 230 }, duration: 0.2, ease: 'power2.in' })
      .set(svg.querySelector('.drop'), { opacity: 0 })
      .from(blot, { scale: 0.05, svgOrigin: '246 230', duration: 0.45, ease: 'power3.out' }, '<')
      .from(splats, { scale: 0, transformOrigin: '50% 50%', duration: 0.3, stagger: 0.03, ease: 'back.out(2)' }, '<0.05')
      .from(svg.querySelectorAll('text.fade'), { opacity: 0, y: 6, duration: 0.3, stagger: 0.08, ease: 'power2.out' }, '-=0.15');
  },
};

export function initInk() {
  const stage = document.querySelector('.ink-stage');
  if (!stage) return;
  const want = new URLSearchParams(location.search).get('ink');
  const figs = [...stage.querySelectorAll('.ink-fx')];
  if (want && figs.some((f) => f.dataset.ink === want)) figs.forEach((f) => { f.hidden = f.dataset.ink !== want; });
  const fig = figs.find((f) => !f.hidden);
  if (!fig || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const svg = fig.querySelector('svg'), play = PLAYERS[fig.dataset.ink];
  if (!play) return;
  // rewind to the start now (paused); play once when a good part of it is actually on screen (an observer, so a
  // nav jump that skips past the section doesn't use it up off screen)
  const tl = gsap.timeline({ paused: true });
  play(svg, tl);
  tl.progress(0);
  const io = new IntersectionObserver((es) => {
    if (!es.some((e) => e.isIntersecting)) return;
    io.disconnect(); tl.play(0);
  }, { threshold: 0.4 });
  io.observe(svg);
}
