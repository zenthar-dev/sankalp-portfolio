# Spidey Portfolio

A Spider-Man-inspired, cinematic personal portfolio built with Next.js.

> **Status:** 🚧 Skeleton / foundation phase. No visuals yet.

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

---

## Folder Map

```
spidey-portfolio/
├── public/
│   ├── fonts/          # Self-hosted WOFF2 fonts
│   ├── images/         # Small optimised images (< 200 KB)
│   ├── audio/          # Short UI sounds (< 500 KB)
│   └── models/         # Low-poly .glb placeholders (< 500 KB)
├── src/
│   ├── app/
│   │   ├── (site)/     # Route group — all public pages
│   │   │   ├── page.jsx              # / (home / intro)
│   │   │   ├── about/page.jsx
│   │   │   ├── projects/page.jsx
│   │   │   ├── projects/[slug]/page.jsx
│   │   │   └── contact/page.jsx
│   │   ├── api/contact/route.js      # POST stub (501)
│   │   └── layout.jsx                # Root layout + metadata
│   ├── experiences/    # Self-contained animation worlds
│   │   ├── intro-suitup/
│   │   ├── web-swing-nav/
│   │   ├── spider-sense/
│   │   └── city-skyline/
│   ├── components/     # Shared UI components (PascalCase files)
│   ├── hooks/          # Shared React hooks (useXxx.js)
│   ├── lib/            # Pure utilities, helpers
│   ├── content/        # All site text — projects, about, socials
│   ├── styles/         # globals.css, tokens.css
│   └── config/         # site.js — config + feature flags
├── sandbox/            # Throwaway experiments (never imported by app)
├── docs/               # vision.md, decisions-log.md, asset-guidelines.md
├── tests/              # Placeholder — test framework not yet chosen
├── scripts/            # One-off utility scripts
└── .github/workflows/  # CI: install → lint → build
```

---

## Naming Conventions

| Thing | Convention | Example |
|-------|-----------|---------|
| Folders / files | kebab-case | `web-swing-nav/`, `use-scroll.js` |
| React components | PascalCase | `ProjectCard.jsx` |
| Hooks | camelCase, starts with `use` | `useReducedMotion.js` |
| Constants | UPPER_SNAKE_CASE | `MAX_PROJECTS` |
| Assets | descriptive lowercase | `hero-skyline-night.webp` |
| Git branches | `feature/…` or `experiment/…` | `feature/intro-suitup` |
| Commits | short, present tense | `add project card component` |

---

## Adding a New Experience

1. Create a folder under `src/experiences/my-experience-name/`.
2. Add a `README.md` describing what it does.
3. Add a feature flag to `src/config/site.js` → `features.enableMyExperience: false`.
4. Build it entirely within that folder. It may import from `src/components/`, `src/hooks/`, or `src/lib/` — but **never from another experience folder**.
5. Flip the flag to `true` when it's ready.

## Adding a New Project

Open `src/content/projects.js` and add a new entry to the `projects` array:

```js
{
  slug: 'my-project',          // must be URL-safe, unique
  title: 'My Project',
  summary: 'One paragraph.',
  tags: ['React', 'CSS'],
  coverImage: '/images/projects/my-project-cover.webp',
  links: {
    live: 'https://…',
    github: 'https://…',
  },
},
```

The `/projects/[slug]` page picks it up automatically via `generateStaticParams`.

---

## Environment Variables

See [`.env.example`](.env.example). Copy to `.env.local` and fill in values.
Never commit `.env.local`.

---

## Hosting

Deployed to **Vercel** (free tier) from the `main` branch.
Every PR gets an automatic preview deployment.

Large assets (video, hi-res images, 3-D models) are served from external CDNs —
see [`docs/asset-guidelines.md`](docs/asset-guidelines.md).
