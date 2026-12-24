# CLAUDE.md — project guide for AI coding assistants

Read this before editing.

## What this is
Rao Ali Badar's portfolio (Accounts & CRM Assistant), live at https://raoali-accounting.vercel.app. Since 2026-12-24 the whole page is a **dot reel**: one red-orange dot drives a single scroll-scrubbed GSAP timeline through about 15 scenes, from an empty screen to a footer. The earlier scroll-driven 3D site (Three.js laptop, globe, calculator) was removed from the repo on 2026-12-24; it is in git history before that date.

Stack: **GSAP 3**, Canvas 2D, plain DOM, bundled with **esbuild** (it compiles `engine.ts` directly). No framework.

## Commands
- `npm run dev`: dev server at http://localhost:3000 with auto-rebuild and live reload
- `npm run build`: writes `dist/index.html`, one self-contained file (JS, CSS and the photo inlined)

After every change, run `npm run build` and make sure it succeeds. Pushing to `main` deploys to Vercel.

## Files
| File | Responsibility |
|---|---|
| `src/content.js` | **All content**: name, positioning, contact details, skills, tools, experience, education, case studies, SEO. Never invent entries or numbers; empty fields are hidden. Some exports (services, ops, ticker) are not used by the reel but are kept as Ali's data. |
| `scripts/reel-markup.mjs` | Writes the reel's HTML from content.js at build time (every word and count comes from there). `ı` (dotless i) marks letters whose dot is played by the red dot; `.stop` marks full stops the dot lands on. |
| `src/reel.html` | Page shell: head (`<!--@seo-->`), Google Fonts (Outfit, Playfair Display italic, JetBrains Mono), `/*__REEL_CSS__*/`, `<!--@reel-->`, `/*__BUNDLE__*/`. |
| `src/reel/reel.css` | All styles. Light `#F0EEEA` / ink `#0D0D0D`, dark `#0A0A0A` / `#F5F5F5`, secondary `#9A9A9A`, one accent `#FB3A20`. |
| `src/reel/engine.ts` | The engine: splits headlines into letters, measures letters (getBoundingClientRect + canvas font metrics) so the dot lands exactly on an "i" or full stop, builds one paused master timeline, draws canvas effects (sand, impact bursts, dot grid, halftone portrait, paper plane). Rebuilds on resize and font load. |
| `src/reel/main.js` | Entry: `startReel(#reel)`. |
| `scripts/render.mjs` | SEO head tags + JSON-LD, robots.txt, sitemap.xml. |
| `scripts/build.mjs` / `scripts/dev.mjs` | Build and dev server. `__ASSET:file__` in markup becomes a data URI from `assets/`. |

## How the engine works
- **One playhead.** The timeline is never played by GSAP; a ticker sets `tl.time(t)`. The reel moves **only when the visitor scrolls** (wheel, swipe, arrow keys) — owner's request; the play button starts autoplay on demand. It opens at `loopTo` (the dot visible) and **stops at the end** on the footer: no loop. Autoplay holds on Experience (3 s) and Contact (6 s).
- **The dot** is one element (`.dot`, 200 px base, scaled). Its state `D` is written only by timeline tweens on proxy objects (`prox`, `fly`, `ride`, `grow`, `squash`, `burst`), neutral at both ends, so scrubbing either way lands right. `cur` tracks where the dot will be while building, so each move starts from the previous one.
- **Letters** enter/exit through a per-word mask (`.w`), `yPercent` 140, expo easing.
- **Skill hops** after "11 skills." are added last: `T.shiftChildren(SH, true, 15.95)` opens a gap and holds/jumps/nav ranges are moved by `SH`.
- **Portrait**: `assets/raoali-hero.webp` (data URI on `#reel[data-portrait]`), cropped by `CROP`, sampled at 2x with an unsharp mask and drawn as a staggered fine halftone grid; the backdrop grey is keyed out.
- **Nav** highlights the scene on screen (`navRanges`) and jumps with `jumps`. `window.__reel.seek(t)` freezes the reel at a moment, for screenshots.

## Rules
- Keep the build a single self-contained file; the only external request is Google Fonts.
- Animate transform and opacity (canvas for particles), devicePixelRatio capped at 2.
- Test at 1440×900, 390×844 and 360×640: no horizontal overflow, no console errors.
- Real data only; sample figures (the reconciliation card) stay labelled "Sample data".
- Ali reads replies in Roman Urdu and checks on his phone. Push only when he says so.
