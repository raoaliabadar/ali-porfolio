# Rao Ali Badar — Portfolio

Accounts & CRM Assistant portfolio, live at https://raoali-accounting.vercel.app.

The page is a **dot reel**: one red-orange dot drives a single scroll-scrubbed GSAP timeline through about 15 scenes (count, intro, two case studies, a bank-reconciliation card, a wall of skills, experience, type that moves, a halftone portrait, contact and a footer). It moves only when you scroll, swipe or use the arrow keys, and stops on the footer.

## Commands
```bash
npm install
npm run dev     # http://localhost:3000, rebuilds and reloads on save
npm run build   # dist/index.html, one self-contained file
```

## Editing content
Everything you read on the page comes from `src/content.js`. Leave a field empty and the part that uses it is hidden; nothing is made up to fill it.

## Structure
- `src/content.js`: content
- `scripts/reel-markup.mjs`: the scenes' HTML, written from content.js at build time
- `src/reel/engine.ts`: timeline, dot, measuring, canvas effects
- `src/reel/reel.css`, `src/reel.html`: styles and page shell
- `scripts/build.mjs`, `scripts/dev.mjs`, `scripts/render.mjs`: build, dev server, SEO tags and sitemap

Pushing to `main` deploys to Vercel.
