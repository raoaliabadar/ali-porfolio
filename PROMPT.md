# Prompts for extending this portfolio with Claude Code

## How to use
1. Open CMD in this project folder and run `npm install` (first time only).
2. Start Claude Code: `claude`
3. Copy **Prompt 1** below, fill in the `[brackets]`, and paste it in.
4. For later changes, use the smaller task prompts in Prompts 2–8.

Keep `npm run dev` running in a second CMD window. The browser reloads automatically at http://localhost:3000.

---

## Prompt 1: Master prompt (use at the start of a session)

```
You are a senior creative front-end developer who builds Awwwards-level websites with Three.js, GSAP/ScrollTrigger and Lenis. You are working on my personal portfolio (I am an Accounting & Finance graduate).

FIRST: read CLAUDE.md, README.md and every file in src/ and scripts/ so you fully understand the architecture (poses in main.js, all animations in ui.js, procedural models in objects.js, canvas textures in textures.js). Do not change anything yet.

THEN: give me a short plan (bullet points) for the tasks below: which files you will touch and how. Wait for my "go" before editing.

TASKS:
1. [Describe what you want, e.g. "Add a new pinned section after #steps called 'Certifications' where 3D gold coins stack up one per certificate as I scroll"]
2. [e.g. "Add a subtle hover tilt + glare effect to the project cards in #work"]
3. [e.g. "Replace all placeholder content with my real details: name …, email …, LinkedIn …, phone …, CGPA …, projects …"]

QUALITY BAR (must follow):
- Keep the existing design system (cream background, Inter Tight / Inter, colours in :root) and motion language described in CLAUDE.md. New animations must feel consistent: smooth, purposeful, no gimmicky bounces.
- Scroll-linked motion uses ScrollTrigger with scrub. Create new pins inside initUI() in document order, then 3D pose() triggers after.
- Every new 3D pose or section must also work on mobile (mx/my/ms values + @media max-width:860px rules).
- Keep the build a single self-contained dist/index.html (no new external requests except Google Fonts).
- Keep performance at about 60fps: reuse geometries/materials, no unnecessary shadows or post-processing.
- Make small, focused edits. Don't rewrite files that don't need to change.

WHEN DONE:
- Run `npm run build` and fix any error.
- Walk me through how to check each change at http://localhost:3000 (which section, what should happen).
- Summarise the files you changed in 3–5 bullets.
```

---

## Prompt 2: Add a new animation

```
Read CLAUDE.md first. Add this animation: [describe it, e.g. "when the #numbers section enters, each number rolls up like an odometer, digit by digit"].
Match the existing motion language (power3/power4 eases, scrub for scroll-linked motion), make it work on mobile, respect prefers-reduced-motion, then run npm run build and tell me how to see it.
```

## Prompt 3: Add a new section

```
Read CLAUDE.md first. Add a new section [name] between [#a] and [#b].
Content: [paste your text / items].
Design: follow the existing type scale, spacing and card styles. Give it one signature scroll animation that fits the fintech style (for example a pinned reveal, parallax cards, or a 3D object moving to a new pose defined in P with mobile values).
Add it to the nav pill. Update CLAUDE.md "Sections" list. Build and verify.
```

## Prompt 4: Put in my real content

```
Read CLAUDE.md first. Replace every placeholder in src/template.html (and the loader name) with my real details:
- Name: [ ]
- Tagline (1 sentence): [ ]
- Email / LinkedIn URL / Phone: [ ]
- CGPA / number of certifications / models built: [ ]
- Projects (title, 1-line description, tags, one big stat each): [ ]
- CV: link the "Download CV" buttons to cv.pdf. I will put cv.pdf in the project root, so copy it into dist/ in scripts/build.mjs.
Keep all data-* hooks intact. Build and show me a summary.
```

## Prompt 5: Add a real 3D model (.glb)

```
Read CLAUDE.md first. I put a model at assets/[file].glb (license: [CC0 / CC-BY by …]).
1. Optimise it with gltf-transform (meshopt + webp, 1024px textures).
2. Inline it as a base64 data URI via scripts/build.mjs and load it with GLTFLoader + MeshoptDecoder.
3. Place it in the [section] section with a new pose in P (desktop + mobile values), scale it to fit nicely, and give it a subtle idle float.
4. Add the credit to the footer if the license needs it.
Keep the bundle size reasonable and tell me the final dist size.
```

## Prompt 6: Polish pass (do this before sharing the link)

```
Read CLAUDE.md first. Do a professional polish pass on the whole site:
- Check every section at 1440×900, 1280×720, 768×1024 and 390×844. Fix overlaps between text and 3D objects, cut-off objects and awkward spacing.
- Make sure the pins release cleanly when scrolling down and back up quickly, and that nav links (data-goto) land on the right spot.
- Add prefers-reduced-motion support (disable scrub/pins and heavy motion, keep content readable).
- Add SEO/meta: title, description, Open Graph tags, favicon (inline SVG), theme-color.
- Check performance: no console errors, smooth scrolling, canvas texture redraws throttled.
List what you fixed.
```

## Prompt 7: Fix a bug

```
Read CLAUDE.md first. Bug: [what you see, which section, desktop/mobile, steps to reproduce].
Expected: [what should happen].
Find the root cause before changing code, explain it in 1–2 sentences, make the smallest correct fix, build, and tell me how to confirm it's fixed.
```

## Prompt 8: Deploy

```
Read CLAUDE.md and README.md. Help me publish this site on GitHub Pages using the included .github/workflows/deploy.yml. My GitHub username is [ ] and the repo name is [ ]. Give me the exact git commands to run in CMD, one step at a time, and tell me what to click in GitHub Settings → Pages.
```
