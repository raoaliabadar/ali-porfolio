# Accounting & Finance — 3D Portfolio

An interactive, scroll-driven 3D portfolio for an Accounting & Finance graduate.
Built with **Three.js**, **GSAP + ScrollTrigger** and **Lenis** smooth scrolling.
Layout and motion are inspired by award-winning fintech sites (for example, Jeton, an Awwwards Site of the Day).

**Highlights**

- A hero with large type, a floating 3D laptop and orbiting gold coins.
- A pinned statement whose letters light up while finance cards float past.
- A pinned **Audit / Analyse / Automate** list that switches the laptop screen between three views: a live ledger reconciliation, a dashboard and an AI chat.
- Skill marquees that react to scroll speed.
- A horizontal project gallery.
- A working **3D desk calculator**: click its keys or use the keyboard.
- Animated counters and a contact block that slides in.

---

## Quick start

Requires **Node.js 18 or newer** (https://nodejs.org, LTS).

```bash
npm install
npm run dev        # http://localhost:3000, rebuilds and reloads when you save
```

| Command | What it does |
|---|---|
| `npm run dev` | Starts the dev server with auto-rebuild and live reload (port 3000, or set `PORT`) |
| `npm run build` | Builds the production file into `dist/index.html`. It is a single self-contained file, so you can also open it by double-clicking. |
| `npm run preview` | Builds the site, then serves `dist/` at http://localhost:3000 |

---

## Project structure

```
.
├── src/
│   ├── template.html   # All page content, layout and CSS (colours, fonts)
│   ├── main.js         # Three.js scene, 3D poses per section, calculator input
│   ├── ui.js           # Lenis + every GSAP/ScrollTrigger animation
│   ├── objects.js      # Procedural 3D models: laptop, calculator, coins (+ spare: notebook, orb, panels)
│   ├── textures.js     # Canvas textures: laptop screen modes, 7-segment LCD, labels
│   └── calc.js         # Calculator logic (accountant-style %, thousands separators)
├── scripts/
│   ├── build.mjs       # esbuild bundle → inlined into dist/index.html
│   └── dev.mjs         # dev server + live reload
├── .github/workflows/deploy.yml   # optional GitHub Pages deploy
├── CLAUDE.md           # project guide for Claude Code (AI coding assistant)
└── PROMPT.md           # ready-to-use prompts for extending the site
```

## Personalise

1. Open `src/template.html` and replace every placeholder: `Your Name`, `you@example.com`, the phone number, LinkedIn, CGPA, project text and the CV link.
2. Colours and fonts are the CSS variables at the top of `src/template.html`, under `:root`.
3. Laptop screen content lives in `src/textures.js` → `createScreen()`.

---

## Push to GitHub

```bash
git init
git add .
git commit -m "Initial commit: 3D accounting & finance portfolio"
git branch -M main
git remote add origin https://github.com/<your-username>/<repo-name>.git
git push -u origin main
```

### Free hosting with GitHub Pages (optional)

1. On GitHub, open your repo, then **Settings → Pages → Source** and choose **GitHub Actions**.
2. Push to `main`. The included workflow builds the site and publishes it at
   `https://<your-username>.github.io/<repo-name>/`.

(Vercel and Netlify also work: build command `npm run build`, output folder `dist`.)

---

## Credits

Three.js (MIT), GSAP (free under GreenSock's standard license), Lenis (MIT).
All 3D models are generated in code. No external model files are used.
