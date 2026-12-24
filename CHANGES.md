# Changes

## 2026-12-24: the dot reel
- The owner replaced the 3D site with a dot motion reel (his brief): one red dot drives a scroll-scrubbed GSAP timeline through about 15 scenes, accounting wording, real counts from content.js only. See CLAUDE.md.
- Later the same day: nav highlights the scene on screen; the reconciliation card draws a bar chart; the dot bounces on skill tiles after "11 skills."; the reel moves only on scroll and stops on a footer (no loop); the portrait uses a finer, sharpened halftone grid.
- Cleanup: the old 3D page and its files (Three.js scenes, globe, laptop, folder, calculator, CV builder, ink mark, their scripts and assets) were removed from the repo; they are in git history before this date.

## 2026-12-12: 3D globe in the hero
- The owner found the first screen flat and picked "Globe + payments" (like Stripe). The laptop and the name spelled in keys are gone from the hero (files kept, unused); in their place a 3D globe (`src/globe.js`): land in navy dots baked from Natural Earth (`scripts/globe.mjs` → `src/globe-data.js`), a green marker on Pakistan with a "Pakistan · UTC+5" chip, gold payment arcs to eight cities landing with a green ping and a short note. Mouse tilt and drag; the hero pin is 60% (was 120%) and the page no longer waits for the laptop's boot screen.
- The name is now a visible heading beside the photo.
- Phones, "Accurate numbers": the second floating card is hidden and the fourth moved to the top right, so neither sits on the heading or the balance card.

## 2026-12-11 (2): overlaps, wording, SVG ink mark
- Overlaps: hero badges were `position:absolute` at a fixed 110px while the column under them is bottom-aligned, so on short screens (1280×720) the photo slid up over them; they are now in the column's flow, the photo height follows the window (`clamp(150px, 100vh - 520px, 340px)`) and the column is 490px so the three buttons share a row. Phones: the "Rao Ali" key name was absolutely placed at 31% and the photo rose into it on short phones (375×667); it is now in the column's flow, centred in the space above the photo. Unify: the new balance card was a `div`, which shifted every `.fcard:nth-of-type()` phone position by one and put the "Budget vs actual" card on the balance card; it is a `figure` now.
- Wording: the three "What I do" lines are first person and no longer repeat the hero's sentence; the CRM operations card, its last item and its note were rewritten (the note said "automated … through automation" and repeated "in one place").
- Experience and the PDF CV no longer name employers (owner's rule from 2026-11-28).
- Ink: the WebGL ink pot, its pour and the red flood (`src/ink.js`, `src/inkpot.js`) are gone. Beside the list there is an SVG ink mark that plays once on view: `INK_VARIANT` in content.js = `stamp` (default) | `ledger` | `signature` | `chart` | `original`; `?ink=<name>` previews any. The steps pin is 300% (was 400%); the folder now fades in on the cream.
- WhatsApp number added (923180631366).

## 2026-12-11: owner's brief: case studies, experience, finance tools, new design system
- Bugs: Toolkit marquee now shows all 11 CV skills (was 7), and every count ("In short", Toolkit cards) is computed from the lists in `src/content.js`. Counters show the real value in the HTML and only count up once on screen. One phone number in Contact (0318 0641366). Repeated "accurate / organised / less manual work" wording rewritten in Services, the operations lists and the work cards.
- Hero: positioning line "Accounts & CRM Assistant for small businesses", new intro line, badges "Open to new opportunities" and "Available for remote work · PKT (UTC+5)", Download CV button (opens the CV builder), WhatsApp / Book a call buttons that appear once their links are in content.js, ticker strip along the bottom (pauses on hover).
- New Experience section after What I do (CV roles, education) with a sample general ledger that types in and gets a "Reconciled" stamp, and a 5-step month-end close bar.
- Selected work: the nine cards became four case studies (CRM management, Bank reconciliation in Excel, Budget vs actual variance report, Billing & invoicing workflow) with Problem / What I did / Tools / Result, a live mock-up each (records merge, bank rec lines match with one duplicate flagged, bars + cash-flow line + variance count, invoice prints and gets PAID) and a sample CSV download. Client CRM result is left empty until a real figure is given.
- Debit = Credit scale under "Accurate numbers. Organised records."
- Calculator: tabs Basic, GST/VAT, Loan EMI, Variance %, with PKR/USD formatting.
- Contact: form (name, email, message) that uses Formspree once an endpoint is set, otherwise opens the email app.
- Certifications and Testimonials sections are built but stay hidden until real entries are added to content.js.
- Design: cream #F7F3EA, navy #0F2A44, gold accent, DM Serif Display headings, JetBrains Mono numbers, 12px cards.
- SEO: new title and description, Open Graph + Twitter image (og.png, 1200×630), apple-touch icon, robots.txt, sitemap.xml, JSON-LD Person.
- Not done: a static image instead of the 3D on phones and lazy-loading the 3D (the 3D is the page's core; phones already use the lighter LITE mode). Lighthouse 90+ on mobile is not expected with ~1 MB of inlined JS.

## 2026-12-10: client folder instead of the binder, and the main portfolio's content
- What I do: the leather binder (its pages were blank) is replaced by a manila client folder modelled in code. The red ink gathers into it, the cover opens on an index, and three typed pages fan out: Services, Accounting, CRM platforms. On phones the pages come up one at a time, large enough to read. Then the halves part onto the Toolkit cream. Pin is 560% so the pages can be read; the steps keep the same scroll length as before.
- New Services section after Toolkit (also in the nav): the five services, the nine accounting areas and the eight CRM capabilities, plus what was done in HubSpot and Zoho CRM. All copy from the main portfolio (branch-1); no company names, no figures.
- Selected work: five more cards (05–09: CRM data cleanup, Customer database, Financial reporting, Support workflow, Process improvement), all labelled "Demonstration" as in the main portfolio. The sample figures from the main portfolio were left out.
- Removed the binder model files (assets/binder, scripts/binder.mjs, src/binder*.js). Checked at 1440×900 and 390×844 (reduced motion on), no console errors, no sideways overflow.

## 2026-12-09: ink pours with the list, then becomes a binder that opens
- What I do: the ink pot tips over as soon as the section starts and pours a little with each step (Reconcile, Report, Automate), the ink collecting at the bottom under the text.
- Once the list is done the ink fills the page, then gathers into a leather ring binder ("Binder Notebook", Poly Haven, CC0) on the Toolkit cream. Scrolling on opens the binder, and its two halves move off to the left and right, then the Toolkit follows.
- The pin is longer (480%) to fit it. Checked at 1440×900 and 390×844, scrolling down and back up; no console errors.

## 2026-12-07 (4): no photo in the nav
- Removed the round photo on the right of the nav and the profile card it opened. The nav now ends with "Get my CV" and "Email me"; the photo stays in the hero.

## 2026-12-07 (3): cropped photo, no caption
- Hero photo cropped to a 4:5 head-to-waist portrait (`assets/raoali-hero.webp`, 640×800), so less grey background shows above and beside him. The CV photo now crops from the centre to 3:4.
- The caption next to the photo on phones ("Open to new opportunities" / "Accounting & Finance graduate") is gone; phones show the photo alone (136px wide, 96px on short phones).

## 2026-12-07 (2): whole photo, hero waits for the laptop
- Hero photo: the whole portrait, uncropped (`assets/raoali-hero.webp`, 2:3), with no name plate over it. Phones: the card shows the whole portrait next to the status line.
- The page holds at the end of the hero until the laptop is built and its boot screen has finished (about 4 s after the lid opens), then scrolling is free for the rest of the visit. Nav links are never held.
- Overlap check (text boxes at 7 widths, 16 scroll stops, plus screenshots of the 3D sections): no overlapping text. Short phones get a smaller photo card so the laptop has room above it.

## 2026-12-07: hero sides swapped
- Desktop hero: photo + intro column now on the left, the 3D keys and the laptop they build on the right (phones unchanged).

## 2026-12-06: photo in the hero, CV builder
- **Hero photo:** the portrait now sits in the hero above the intro text, with the name on a white plate. The 3D keys and the laptop moved left to make room. Phones: a short card under the name (portrait left, status + name right), which replaces the top badge there.
- **CV builder:** "Get my CV" in the nav opens a dialog: visitors tick the sections (contact, summary, experience, accounting skills, software, education, photo), pick Classic or Cream, see an A4 preview, and download `Rao-Ali-Badar-CV.pdf`. Content comes from Ali's CV (`src/cv.js`), name as on the site. jsPDF 2.5.1 is loaded from cdnjs only when Download is pressed.

## 2026-12-05 (3): spreadsheet tunnel, profile photo, shorter footer, smoother phones
- **Dive:** inside the laptop screen a window opens into a spreadsheet tunnel: walls of worksheet cells with grid lines, cell references, accounting words and a few selected cells, signs (Σ % ✓ Dr Cr) streaming out of the far end. Scrolling flies down it; then cream cells flip over from the far end outwards and tile the Toolkit page, and its heading, skills line and cards rise in. No figures in the tunnel.
- **Photo:** round avatar on the right of the nav (ring draws itself after the loader). Clicking it opens a profile card that grows out of the avatar as a circle: photo, name, "Open to new opportunities", one line about the work, Email and LinkedIn. Escape, the close button or a click outside closes it. Photos live in `assets/raoali-*.webp` and are inlined by the build (`__ASSET:name__`).
- **Footer:** contact block is about half as tall: heading and note on the left, email and buttons on the right (phones: one column, buttons in a 2 × 2 grid).
- **Phones:** lower pixel ratio, standard instead of clearcoat materials (`src/lite.js`), all shaders compiled at load, the 3D canvas is not rendered while nothing 3D is in view, the laptop screen redraws at 20 fps, no live blur on the floating cards, tunnel words cached as images. Fixed: the laptop (showing the Toolkit) could stay visible behind the rest of the page.

## 2026-12-05 (2): the next page comes out of the laptop
- As the view dives into the laptop screen, the Toolkit section opens inside it: a cream page grows from the centre over the dashboard and the heading, skills line and four cards build in (phones get a column layout). The screen then fills the window and the real Toolkit section slides up over it, so it reads as one page coming out of the laptop. The cream veil is gone.

## 2026-12-05: screen dive and cream theme
- The screen break at the end of "What I do" is gone (cracks, ink, glass pieces and dust removed). Instead the laptop comes to the centre, the view pushes in until the screen fills the window, then dives through it; a cream veil rises, the laptop is hidden and the page carries on into the cream Toolkit section.
- Colour theme: green replaced with cream and white across the page (contact block, loader, Toolkit section, icon squares, work cards, progress line), the laptop screen, boot screen, keyboard glow, name-key highlight and the calculator's "=" key. Small marks and large headline words use a deep cream / caramel so they stay readable on white.

## 2026-12-04 (3): name moved up, and it reacts
- The key-cap name now sits in the middle of the hero (higher than before), so the laptop also builds fully on screen.
- Name keys are thick 3D blocks; the name tilts with the mouse, keys near the pointer lift, face it and turn green, a green typing ripple runs along the letters every few seconds, and typing a letter on the keyboard pops that key out.

## 2026-12-04 (2): one name in the hero
- The big text headline "Rao Ali Badar." is no longer drawn; the name spelled in keyboard keys sits in its place (`.kname` box). The `h1` stays for screen readers and search.

## 2026-12-04: name in keys
- Hero opens with the keyboard keys spelling "Rao Ali": on load they tumble in and lock into the letters; on scroll each key flies off its letter into its slot on the keyboard while the deck, trackpad and lid build round them. The upright lid at the start (it read as a second laptop) is gone; the lid now comes in late and clicks onto the hinge.

## 2026-12-03 (3): hero build and screen break
- Hero: the laptop now starts as an exploded view (deck, floating keyboard, trackpad, upright lid) and closes up in order as you scroll: deck rises, keys drop in a sweep with a key-press dip, trackpad slides in, lid slides onto the hinge, then the screen boots. The exploded view is fitted into the hero (`fitKit`).
- The hero exit pose keeps a natural tilt instead of turning edge-on.
- Screen break redone: a seeded fracture pattern with a crushed core, wandering tapered radial cracks with branches, rings round the impact and glass chips that catch the light; the LCD bleeds along the cracks with a faint rainbow fringe, the picture tears, columns stick, the backlight dies with the cracks still visible; loose chips fall as glass and dust bursts from the impact.

## 2026-12-03 (2): fixed nav, coin motion, laptop finish, new boot screen
- **Nav:** no longer hides when you scroll down; it stays at the top. Once the page scrolls it sits on a frosted white bar (dark green over the contact block), so text never runs under it.
- **Coins:** turn over like tossed coins as they fall, land with a small bounce and wobble, and afterwards the top coin of each stack flips up and lands again now and then, one stack at a time, with a soft gold glint.
- **Laptop:** a thin bright diamond-cut edge round the deck, and a keyboard backlight: when the screen powers on the key legends brighten and a soft green glow shows round the keys (it goes dark when the screen breaks).
- **Boot screen:** the white "Workbook" screen is replaced. The panel lights up dark green, a band of light passes across, the RA monogram draws itself and fills, the name "Rao Ali Badar" rises letter by letter with "Accounting & Finance" under it, a loading bar runs to "Ready ✓", then the boot screen slides up and the dashboard builds underneath.

## 2026-12-03: new laptop model
- **Laptop:** the MacBook model is replaced by a 16" laptop modelled in code at real proportions. The old model's keys flew in as thin strips, its trackpad showed as a pale see-through panel, and the lid had no thickness. The new one has a rounded aluminium body, a full keyboard (function row, five rows, arrow keys) with printed legends, speaker grilles, a hinge, a dark trackpad, a solid lid with a black glass bezel and a camera dot. The keys still float in and build the keyboard, the screen still shows the dashboard and still cracks and breaks in "What I do".
- The unused MacBook file and its footer credit are removed; the build is smaller.

## 2026-12-02 (2): black laptop, realistic screen break, receipt tape
- **Laptop:** space black finish; printed MacBook legends on every key; the open chin under the display is closed with black glass; the trackpad (single-sided in the model) is drawn double-sided so it no longer shows the page through it.
- **Screen break:** no longer pushes in until the screen fills the window. The laptop stays in frame, jagged cracks with hairline branches spread from the impact, the LCD bleeds black ink with stuck coloured columns and flickers out, the loose glass round the impact falls out, then the laptop drops out of view.
- **Accurate numbers cards:** now drift from top to bottom with a 3D tilt; frosted-glass look with layered shadows.
- **Calculator:** matte black to match the laptop, and a paper receipt tape feeds out of the back with a printer sound each time "=" is pressed (only the visitor's own sums are printed).
- **Selected work:** cards are smaller.
- **Contact:** second email removed; section and footer are shorter.

## 2026-12-02: real 3D models and a white + green theme
- **Laptop:** the drawn laptop is replaced by a real MacBook Pro model (pmndrs/examples, MIT). Its keyboard is cut into its 63 keys, so the hero still builds the laptop from floating keys; the dashboard still plays on its screen and the screen still cracks and shatters at the end of "What I do".
- **Calculator:** replaced by a real calculator model ("Calculator" by J-Toastie, poly.pizza, CC-BY 3.0). Every key and its printed symbol is cut out separately, so the symbols still circle and land on their keys. Keys can be clicked and typed as before; the model's √ and CE keys now work too.
- **Theme:** one colour on white. Cream, orange, blue and gold are gone; everything uses deep green (#1f5c45) and its shades, including the laptop screen, the loader, the work cards and the contact block.
- Footer credits both models. Models are baked by `node scripts/models.mjs` into `src/model-data.js`; the build is still one file (about 1 MB).
- Checked at 1440×900 and 390×844: no console errors; `125000 × 18 % =` shows 22,500., keyboard `480000 ÷ 12 =` gives 40,000., clicking 9 then √ gives 3.

Live site: https://raoali-accounting.vercel.app
Repo: https://github.com/raoaliabadar/ali-porfolio

## 2026-12-01: original key animation restored in the hero

At the owner's request the dollar notes are removed and the hero is back to the first version's animation: individual black keyboard keys float and slowly tumble, each at its own position and angle, then glide in one by one from the centre outwards, arc over their slots and drop into place; the deck, trackpad, hinge and lid follow, the lid opens and the screen boots. Key positions, motion and timing are the same as in the first version (commit 4604906). The centred layout, coin stacks and the screen break in "What I do" stay as they were.

## 2026-12-01: dollar notes, and the whole page breaks

**Hero.** The floating pieces are now dollar notes instead of $ tiles: light green, slightly curved paper with a "$" oval and "100" in the corners on the front and a large "100" on the back (marked "Sample note", not a copy of any real banknote). They tumble in the air, glide to their slots one by one and turn into the laptop's keys, then the laptop builds itself as before.

**"What I do".** The break now reads as the whole page breaking: after the steps, the laptop comes to the centre and the view pushes in until its screen covers the entire window. Cracks spread across the page from one point, then with a white flash and a short shake the glass shatters into pieces that fly towards you. Nothing of the laptop is left behind them, so the page underneath is clean and the Toolkit section comes up next. The laptop no longer drops away.

Checked at 1440×900 and 390×844: no console errors, no horizontal overflow, refresh mid-way restores the same frame, calculator still `22,500` / `40,000`.

## 2026-12-01: $ tiles build the laptop; the screen breaks in "What I do"

**Hero.** Back to the first idea, with dollars: the page opens with about 77 colourful $ tiles floating and slowly tumbling, each at its own position and angle. As you scroll they glide in one at a time from the centre outwards; just above its slot each tile turns into a laptop key and drops into place. Then the deck, trackpad, hinge and lid arrive, the lid opens, the screen boots and coins drop beside it. The 4 × 3 icon grid is gone (`src/icons.js` removed).

**"What I do".** The screen break moved here, and the separate section below "Selected work" is gone. The steps pin is now 400% long: Reconcile, Report and Automate play as before; then the list fades out, the laptop moves to the centre, the view pushes into its screen, cracks spread, the glass shatters towards you and the laptop drops away. Then the Toolkit section comes up.

Checked at 1440×900 and 390×844: no console errors, no horizontal overflow, refresh mid-way restores the same frame, calculator still `22,500` / `40,000`.

## 2026-12-01: icons become the laptop, and a screen-break transition

**Hero: the icon buttons now turn into the laptop.** After popping in one by one, each icon presses like a key, then flies onto its own spot on the laptop keyboard (the 4 × 3 icon grid maps onto the keyboard), lies flat, shrinks to key size and melts into the keys. The keys appear around the spot where each icon landed and ripple outwards, then the deck, trackpad, hinge, lid, screen and coins follow as before.

**New section between "Selected work" and the calculator: the screen breaks** (`#crack`, pinned for 180%, 3D only, `aria-hidden`):
1. The laptop slides in and faces you, with the dashboard running.
2. The view pushes into it until the screen fills most of the window.
3. Cracks spread across the glass from an impact point.
4. The glass shatters: the pieces (each still showing its part of the dashboard) fly towards you, spin and fade.
5. The laptop drops away, and the calculator section comes up on a clean page.
Scrolling back up reverses every step. The zoom and drop are driven from the pin's progress, so a refresh in the middle restores the same frame.

Checked at 1440×900 and 390×844 (plus the earlier phone sizes): no console errors, no horizontal overflow, calculator still `22,500` / `40,000`.

## 2026-12-01: phone pass

Every section was checked on phones (360×640, 360×740, 375×667, 390×844, 414×896) and these were fixed:

| Where | Problem | Fix |
|---|---|---|
| Accurate numbers (unify) | The floating cards flew straight across the heading and hid it | On phones the cards stay in the space above and below the heading and only drift a little. On short phones (under 700px tall) one card is hidden, because four do not fit without touching the heading. The chart card is a bit smaller on phones. |
| Into "What I do" | The laptop came down from the top, across "Reconcile" and its description | On phones it now slides in from the left once the text is nearly in place, rising with it |
| Out of "What I do" | The laptop dropped down across the "Toolkit." heading | It now slides out to the right (phones and desktop) and is gone before Toolkit arrives |
| Calculator | On shorter phones the bottom of the calculator touched the screen edge; leaving the section it crossed the text and demo buttons | On phones it is now fitted below the text like the laptop, fully on screen, and leaves to the right |

Desktop was re-checked at 1440×900 and is unchanged apart from the laptop leaving to the right after "What I do".

## 2026-12-01: icon buttons replace the floating keys

The hero no longer starts with loose black keyboard keys floating around. Instead:

1. As the loader curtain lifts, 12 financial icon buttons appear one after another in a neat 4 × 3 grid, where the laptop will be: $, Rs, banknote, coin stack, notification bell, trend line, receipt, card, check, %, wallet and pie chart. Each pops in like a key, with a small overshoot, on tiles in the site's green, orange, gold and blue.
2. When you scroll, each icon dips like a pressed button and shrinks away where it stands, one after another. The icons never slide sideways or leave the grid.
3. The laptop keyboard then builds: each key drops straight down into its own slot, centre outwards. Deck, trackpad, hinge, lid, screen and coins follow as before.

Scrolling back up brings the icons back. The grid is sized and placed from the layout like the laptop, so it stays clear of the headline on every screen size.

Code: new `src/icons.js`; `laptop.js` keys no longer have a scattered start; timeline in `ASM` shifted so keys start after the icons are gone.

Checked at 1440×900 and 390×844: pop-in order, press-out, no overlap with text, refresh mid-way, calculator still `22,500`, no console errors.

## 2026-12-01: centred laptop, live dashboard, calculator that builds itself

**Laptop**
- Centred in the hero, between the nav and the headline, and sized to fit there on every screen. The position is calculated from the layout (`layoutPoses()` in `main.js`), not fixed numbers, so it never sits on the headline or the intro text and recalculates on resize.
- In "What I do" it now always fits to the right of the list (desktop) or below the text (phone). Before, it was cut off at the right edge.
- The floating gold coins are replaced by neat coin stacks on the desk beside the laptop, at a realistic size. They drop into place one by one as the lid opens. They no longer fly over "Accurate numbers" or the hero text.
- New screen: a dashboard with live-looking KPI tiles and sparklines, a revenue vs expenses chart with a moving hover tooltip and pointer, an expense-mix donut, a month-end close checklist that ticks itself off, invoice statuses, a scrolling cash-in-bank line and an "invoice paid" notification. All figures are labelled sample data. The reconciliation view shows fewer, larger rows.

**Calculator** (`#calc` is now pinned for 160%)
1. The digits and symbols float in a slowly turning ring, in their key colours.
2. As you scroll, they gather into the keypad layout above where the keys will be.
3. The body is scanned into being by an orange light line moving from front to back.
4. The keys rise out of the body and each number settles onto its key, turning white.
5. The LCD switches on with a segment test (all 8s), then `125000 × 18 % =` is typed key by key as you scroll, ending on `22,500`.
After that it works as before (click or type). Scrolling back takes it apart again.

Phones: on screens under 860px the step description keeps a fixed 4-line height, so the laptop below it stays put.

Checked at 1440×900, 1280×720, 1920×1080, 768×1024, 390×844 and 375×667: no overlaps, no console errors, no horizontal overflow. A refresh in the middle of either animation restores the same frame. Typing `480000 ÷ 12` after assembly gives `40,000`.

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
