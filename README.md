# Spidey Portfolio

> **Status:** 🚧 Phase 0 — 2D Phaser foundation & comic-night design tokens. No gameplay yet.

A personal portfolio website featuring a comic-book 2D side-scrolling game front door (`/play`) and
an accessible HTML quick-view portfolio (`/portfolio`).

---

## Setup

```bash
# 1. Clone
git clone https://github.com/your-handle/spidey-portfolio.git
cd spidey-portfolio

# 2. Install
npm install

# 3. Configure environment
cp .env.example .env.local
# Edit .env.local and fill in your values

# 4. Run dev server
npm run dev
# → http://localhost:3000
```

---

## NPM Scripts

| Command | Description |
|---------|-------------|
| `npm run dev` | Start development server (hot reload) |
| `npm run build` | Production build |
| `npm run start` | Serve the production build locally |
| `npm run lint` | Run ESLint |
| `npm run format` | Run Prettier (writes files) |
| `npm run check:tokens` | Verify `tokens.css` and `theme.js` color parity |
| `npm run check:contrast` | Print WCAG contrast ratios for the palette |

---

## Routes

| Route | Purpose |
|-------|---------|
| `/` | Comic title screen (`Play` → `/play`, `Skip to portfolio` → `/portfolio`) |
| `/play` | Client-only Phaser canvas (`GameCanvas`) with permanent `Quick view` link |
| `/portfolio` | Plain HTML overview pulling from `src/content/` |
| `/about` | Bio, location, availability, and skills |
| `/projects` | Project index |
| `/projects/[slug]` | Individual project page (SSG via `generateStaticParams`) |
| `/contact` | Contact details & social links (`POST /api/contact` returns 501 stub) |
| `/design-check` | Token & tier verification sheet (`404` in production unless `SHOW_DESIGN_CHECK=true`) |

---

## Folder Map

```
spidey-portfolio/
├── public/
│   ├── fonts/          # Self-hosted WOFF2 fonts (future)
│   ├── images/         # Small optimised portfolio images (< 200 KB)
│   └── game/           # 2D game assets (sprites, backgrounds, audio, ui)
├── src/
│   ├── app/
│   │   ├── (site)/
│   │   │   ├── page.jsx              # / (title screen)
│   │   │   ├── play/                 # /play (Phaser host + portrait hint)
│   │   │   ├── portfolio/page.jsx    # /portfolio (HTML quick view)
│   │   │   ├── about/page.jsx
│   │   │   ├── projects/page.jsx
│   │   │   ├── projects/[slug]/page.jsx
│   │   │   ├── contact/page.jsx
│   │   │   └── design-check/         # /design-check (gated in prod)
│   │   ├── api/contact/route.js      # POST stub (501)
│   │   └── layout.jsx                # Root layout + metadata
│   ├── game/           # Self-contained Phaser 2D game layer
│   │   ├── GameCanvas.jsx            # Client-only Phaser mount/destroy wrapper
│   │   ├── config/                   # game-config.js, constants.js
│   │   ├── scenes/                   # BootScene, PreloadScene, SandboxScene
│   │   ├── entities/                 # player/, bosses/ (placeholders)
│   │   ├── systems/                  # Input, camera, audio, save (placeholder)
│   │   └── ui/                       # HUD, menus, dialogue (placeholder)
│   ├── components/     # Shared React UI components
│   ├── hooks/          # Shared React hooks
│   ├── lib/            # Pure utilities (`quality-tier.js`)
│   ├── content/        # All site text — projects, about, socials
│   ├── styles/         # `tokens.css`, `globals.css`
│   └── config/         # `site.js`, `theme.js`
├── sandbox/            # Throwaway experiments (never imported by app)
├── docs/               # `vision.md`, `game-rules.md`, `design-tokens.md`, `decisions-log.md`, `asset-guidelines.md`
├── tests/              # Placeholder — test framework not yet chosen
├── scripts/            # `check-contrast.mjs`, `check-tokens-sync.mjs`
└── .github/workflows/  # CI: install → lint → check:tokens → build
```

---

## Design Tokens and Game Rules

- **CSS tokens:** [`src/styles/tokens.css`](src/styles/tokens.css) (`color-scheme: dark`, night-blue comic palette, comic panels/halftone/bursts, fluid `clamp()` type scale, 4px spacing, z-layers, motion durations).
- **JS & Phaser theme:** [`src/config/theme.js`](src/config/theme.js) (matching hex `colors`, numeric `colorsNum`, logical 16:9 `game` dimensions, and 2D `performance` budgets).
- **Runtime helpers:** [`src/lib/quality-tier.js`](src/lib/quality-tier.js) exports `getPerformanceTier()` (`'low' | 'medium' | 'high'`, testable via `?quality=low|medium|high`) and `prefersReducedMotion()`.
- **Rules & guides:** See [`docs/design-tokens.md`](docs/design-tokens.md) and [`docs/game-rules.md`](docs/game-rules.md).

---

## Environment Variables

See [`.env.example`](.env.example). Copy to `.env.local` and fill in values.
Never commit `.env.local`.
