# Changes

Live site: https://raoali-accounting.vercel.app
Repo: https://github.com/raoaliabadar/ali-porfolio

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
