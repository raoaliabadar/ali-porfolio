# Changes

Live site: https://raoali-accounting.vercel.app
Repo: https://github.com/raoaliabadar/ali-porfolio

## 2026-12-01: laptop assembles from its keys

The hero laptop no longer just rises in. It now builds itself as you scroll:

1. The page opens with about 77 individual keys floating and slowly tumbling to the right of the name, each at its own position, angle and depth (seeded, so it looks the same on every load).
2. Scrolling pulls the keys in one at a time, from the centre outwards: each one arcs in, turns face-up, hovers over its slot and drops into place.
3. The aluminium deck rises up under the keyboard, the trackpad slides in, the hinge slots in from the side, and the lid lands closed on top.
4. The lid opens, the screen boots, and the soft contact shadow and the coins gather around it. The final frame matches the previous hero exactly.

The hero is pinned for 170% of the viewport while this plays, then the page carries on as before. Every step is scroll-scrubbed (nothing autoplays), and scrolling back up takes it apart again.

Code: new `src/laptop.js` (laptop model and `assemble()`), hero pin in `ui.js`, render-loop wiring in `main.js`. The legend mesh in `textures.js` now stores per-key offsets.

Checked at 1440×900 and 390×844 (phone also with reduced motion on):
- No console errors and no horizontal overflow.
- Every nav section lands at the top; the calculator still gives `22,500.`
- Refreshing halfway through the assembly restores the same frame.
- Bundle 743 KB (was 734 KB).

## 2026-11-30: new animations

The owner asked for some animations to be chosen and added without further input. Three light ones were added, each in the site's existing motion style (`power3.out` ease, scrub for scroll-linked motion, no bounce).

| Animation | Where | Details |
|---|---|---|
| Odometer roll | `#numbers` (2024, 2, 11, 16) | Each digit rolls through 0–9 once and stops on its value, staggered, when the grid scrolls into view. The real number is now written in the HTML and in `aria-label`, so it reads correctly without JS and for screen readers. Before, the HTML showed "0". A hidden copy of each digit keeps the final spacing identical to the original typography. |
| Card tilt and glare | `#work` cards | On mouse hover the card tilts up to about 4° toward the pointer, with a soft light spot that follows it. It runs only on devices with a mouse (`hover:hover and pointer:fine`), not on phones, and the card settles back when the pointer leaves. |
| Page progress line | Top of the page | A 3px orange line fills left to right as you scroll. |

Checked at 1440×900 and 375×812:
- No console errors, no horizontal overflow, all nav links land correctly.
- The calculator still gives `22,500.`
- The odometer stops on the exact values, and the tilt resets after hover.
- The hero is correct after a fast scroll down and back.

Assumption: the skill-card counters ("3 tools") were left as simple counters, so the two kinds of numbers stay distinct.

## 2026-11-30: autonomous QA pass

The working-mode instructions for this session had no task list. They only described how to work (section by section, test, commit, push, write this file). So this pass was a full QA of every section at desktop 1440×900 and mobile 375×812. Only real defects were fixed. No new content, numbers or features were added.

### How each section was checked
An automated Chrome script (puppeteer) loaded the site at both sizes and did the following:
- Took screenshots of every section at several scroll points. Pinned sections were captured at the start, middle and end.
- Logged console errors and warnings, and any failed requests.
- Checked for horizontal page overflow, and for text pushed outside the viewport.
- Clicked every in-page link (`data-goto`) and recorded where it landed.
- Typed `125000 × 18 % =` on the calculator.
- Scrolled quickly from top to bottom and back, then compared the hero with its first state.

### Results by section
| Section | 1440px | 375px | Change |
|---|---|---|---|
| Hero | OK | OK | none |
| Unify (Accurate numbers) | OK | OK | none (see note 1) |
| What I do (steps) | OK | OK | none |
| Toolkit (skills) | OK | OK | none |
| Selected work | OK | Label wrapped | `.pcard .kind` stays on one line (`white-space:nowrap`), so "Client work" no longer breaks onto two lines on phones |
| Calculator | OK, shows `22,500.` | OK, shows `22,500.` | none |
| Numbers | OK | OK | none |
| Contact | OK | OK | none |

Across all sections:
- No console errors at either size.
- No horizontal overflow.
- Every nav link lands on its section. Contact lands about 80px past its top because of its slide-up animation, and the heading stays fully visible.

### Deploy
- The Vercel project `raoali-accounting` is now connected to the GitHub repo. A push to `main` deploys automatically, so manual `vercel deploy` is no longer needed.

### Assumptions
- With no task list, "everything" was read as "make sure every section works and looks right at 1440px and 375px". No redesign was attempted while the owner was away.

### Skipped, and why
1. **Unify floating cards pass behind the headline.** The cards are layered behind the big text on purpose, as a depth effect (z-index 1 under 2). They are not a bug, so they were left as designed.
2. **No section menu on phones.** The nav pill is hidden under 860px by the original design. Adding a mobile menu would be a new feature, so it is left for the owner to decide.
3. **CGPA, certifications, models count and `cv.pdf`.** These are still not provided, and no figures were invented.
4. **Reduced-motion.** Animations are not turned off for "reduce motion", which matches the owner's earlier choice for his other portfolio.

## Earlier on 2026-11-30
- Added real details, and removed the AI chat and invented figures from the laptop screen (screen figures are labelled "Sample data").
- Fixed the hero paragraph overlapping the laptop, and the "Email me" button stuck 24px too high (GSAP had cached the start offset as `yPercent:-50`; fixed with `clearProps:'transform'`).
- Replaced the broken "Automate" icon with an SVG arrow, and fixed the "3tools" spacing.
- The logo now turns light over the green contact block.
- Phone layout fixes for the hero badge, the steps laptop and the work heading.
- Added Open Graph tags and an inline SVG favicon.
- Deployed to Vercel.
