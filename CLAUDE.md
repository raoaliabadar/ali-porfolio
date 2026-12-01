# CLAUDE.md — project guide for AI coding assistants

This file tells Claude Code (or any coding agent) how this project works, so changes stay consistent and high quality. Read it fully before editing.

## What this is
A single-page, scroll-driven 3D portfolio for an **Accounting & Finance graduate**. The look is premium fintech: warm cream background, big tight grotesk type, smooth scrolling, pinned scroll storytelling, and a few 3D objects in a fixed WebGL canvas behind the HTML.

Stack: **Three.js 0.187**, **GSAP 3 + ScrollTrigger**, **Lenis**, bundled with **esbuild**. No framework, no TypeScript.

## Commands
- `npm run dev`: dev server at http://localhost:3000 with auto-rebuild and live reload
- `npm run build`: writes `dist/index.html`, one self-contained file with the JS inlined
- `npm run preview`: builds, then serves `dist/`

After every change, run `npm run build` and make sure it succeeds.

## Architecture (file → responsibility)
| File | Responsibility |
|---|---|
| `src/template.html` | All HTML content, all CSS (design tokens in `:root`), section markup. `/*__BUNDLE__*/` is replaced by the JS bundle at build time; never remove it. |
| `src/main.js` | Renderer, lights, camera (fixed at z=10, looking at the origin), 3D objects, **poses**, the calculator's raycast and keyboard input, and the render loop. |
| `src/ui.js` | `initUI()`: Lenis setup, loader, and **every** GSAP/ScrollTrigger animation (pins, reveals, marquees, horizontal gallery, counters, odometer, page progress line, work-card tilt, magnetic buttons, cursor). |
| `src/laptop.js` | `buildLaptop()` plus `assemble(a, t, spread)`: at `a = 0` every key is a floating, tumbling $ tile (instanced, site palette); they glide to their slots centre-outwards and turn into keys just above them, then deck, trackpad, hinge and lid arrive, the lid opens and coins drop beside it (`a = 1`). `breakScreen(c, s)` draws cracks on the screen and shatters the glass. Timeline in `ASM`. Keys are one `InstancedMesh`; legend quads are moved on the CPU, and only while keys are still moving. `fitMeshes` are what the layout fit measures. |
| `src/objects.js` | Procedural models: `buildCalculator()` (with `assemble(a, t, spread)`, timeline in `CASM`: numbers circle, the body is scanned in with a clipping plane, keys rise and each number lands on its key), `makeCoin()`, `aoBlob()`. Spare, currently unused: `buildNotebook()`, `buildOrb()`, `buildPanels()`. |
| `src/textures.js` | Canvas textures. `createScreen().draw(time, power, bootT, mode, modeT)` has the modes `'dash' \| 'ledger' \| 'crm'` (all screen figures are labelled "Sample data"). Site copy must stay real: no invented numbers. `createLCD()` draws real 7-segment digits. |
| `src/calc.js` | `Calculator` class (C, ►/DEL, %, ÷ × − +, 00, ., =). Accountant-style `%` and thousands separators. |

## Key concepts
1. **3D poses.** In `main.js`, the object `P` holds named poses `{x, y, z, rx, ry, rz, lid, ds, mx, my, ms}`. `ds` is the desktop scale; `mx`, `my` and `ms` are the mobile position and scale, used when width is under 860px. `P.hero`, `P.steps` and `P.kit` are not hand-tuned: `layoutPoses()` fits the finished laptop into the free area of the layout (between nav and headline in the hero, right of / below the list in steps) by projecting its meshes, and runs again on every ScrollTrigger refresh. Pose tweens use function values with `invalidateOnRefresh`, so they follow. `P.enter` is where the laptop comes in from for steps (from above on desktop, from the left on phones), on phones `P.cAbove` leaves to the right, so 3D objects never travel across text. On phones the calculator's `P.cOn` is fitted below `.calc-text` as well (`fitPose()`). The helper `pose(from, to, trigger, start, end, target)` scrubs an object between two poses over a ScrollTrigger range. The live state objects are `L` (laptop), `C` (calculator) and `K` (coins). During the hero pin the laptop is blended from `P.kit` to `L` by the assembly progress (`asm.v`, smoothed in the render loop and snapped on the first frame so a refresh mid-page is correct).
2. **ScrollTrigger order matters.** `initUI()` creates all the **pinned** sections first (`#hero`, `#unify`, `#steps`, `#work`) plus `#calc` after `#work`, and returns `{ heroPin, stepsPin, calcPin }`. The 3D `pose()` triggers are created afterwards, then `ScrollTrigger.refresh()` runs. Keep that order. Create new pins inside `initUI()` in document order.
3. **Laptop screen** content is switched with `setMode('dash'|'ledger'|'crm')`, which `ui.js` calls from the `#steps` pin. To add a mode, add a branch in `createScreen().draw()`.
4. **Calculator picking** uses window pointer events plus a raycast against `calc3d.pickables`. It is only active when `calcVisible()`. The canvas has `pointer-events:none`. Interactive HTML (`a`, `button`) is excluded through `isUI()`.
5. **Smooth scroll.** Lenis drives ScrollTrigger (`lenis.on('scroll', ScrollTrigger.update)`). For in-page links use `data-goto="#id"`, which calls `lenis.scrollTo`. `window.__lenis` is exposed for debugging.

## Sections (in order)
`#hero` (pinned for 170%: floating $ tiles glide in and become the keyboard, then the laptop builds itself, driven by `heroPin.progress`, and coins drop onto stacks beside it at the end) → `#unify` (pinned; letters light up and `.fcard` cards float past) → `#steps` (pinned for 400%: the first 55% walks Reconcile, Report and Automate, which drive the laptop screen; then the list fades, the laptop moves to the centre, the view pushes into its screen, cracks spread, the glass shatters and it drops away. Poses `P.crack`, `P.crackZoom`, `P.crackOut` are blended from `stepsPin.progress` in the loop, because start/end offsets inside a pinned trigger get shifted by the pin) → `#skills` (velocity marquees and skill cards) → `#work` (pinned horizontal gallery of `.pcard`) → `#crack` (pinned for 180%, no HTML content: the laptop comes in, the view pushes into its screen, cracks spread and the glass shatters (`laptop.breakScreen(c, s)`), then it drops away; poses `P.crack`, `P.crackZoom`, `P.crackOut` are blended from `crackPin.progress` in the loop, because start/end offsets inside a pinned trigger get shifted by the pin) → `#calc` (pinned for 160%: the calculator builds itself from floating numbers, the LCD runs a segment test, then `125000 × 18 % =` is typed as you scroll; usable once built) → `#numbers` (odometer roll: `[data-odo]` elements hold the real value in the HTML; JS builds the digit columns) → `#contact` (green block).

## Design system
- Colours (CSS vars): `--bg #f3ede3` (cream), `--ink #1b1916`, `--green #1f5c45`, `--orange #e4572e`, `--blue #3f6fd8`, `--gold #c99a3b`. Inside canvas textures, use the `C` palette in `textures.js`.
- Fonts: **Inter Tight** (display: 600, letter-spacing about -0.045em) and **Inter** (body), loaded from Google Fonts.
- Motion language: ease `power3.out` / `power4.out` for reveals and `ease:'none'` + `scrub` for scroll-linked motion. Masked line reveals use `.mask > span` with `yPercent:105`. Nothing bounces except magnetic buttons.
- Radii: cards 22–32px, buttons are pills. Shadows are soft and warm: `rgba(60,40,20,.35)`.

## Rules / guardrails
- **Keep the build a single self-contained file.** Inline everything. The only allowed external request is Google Fonts. If you add a `.glb` model, put it in `assets/` and inline it as a base64 data URI in `scripts/build.mjs`, compressed first with `npx @gltf-transform/cli optimize in.glb out.glb --compress meshopt --texture-compress webp --texture-size 1024`. Load it with `GLTFLoader` + `MeshoptDecoder`, and only use models whose license allows it (CC0 or CC-BY with credit in the footer).
- **Performance.** Aim for 60fps on a mid-range laptop. Reuse geometries and materials. Don't add real-time shadows or post-processing without a reason. Throttle canvas-texture redraws (the screen redraws at about 30fps). Keep total JS under about 1.5 MB.
- **Responsive.** Every new 3D pose needs mobile values (`mx`, `my`, `ms`). Every new section needs a `@media (max-width:860px)` rule. Test at 390×844 and 1440×900.
- **Accessibility.** Use real headings, links and buttons. Keep text contrast AA. Don't hide content behind animations only: content must still be readable if JS animations fail.
- Don't rename section ids or remove `data-goto`, `data-count`, `data-odo`, `data-seq` or `data-mode` hooks without updating `ui.js` too.
- Match the existing code style: ES modules, 2-space indentation, small focused functions, comments only where intent isn't obvious.

## How to verify a change
1. `npm run build` passes.
2. `npm run dev`, then scroll the whole page top to bottom and back up. Check that the pins release cleanly, no element jumps, and the 3D objects reach their poses.
3. Resize to mobile width and check again.
4. The calculator still works: test `125000 × 18 % =`, which should give `22,500.`
5. The browser console shows no errors.
