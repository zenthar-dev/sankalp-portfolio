# Decisions Log

Track architectural decisions here. When in doubt, write it down.

## Template

```
## [Short decision title]
- **Date:** YYYY-MM-DD
- **Decision:** What was decided.
- **Why:** The reasoning behind it.
- **Alternatives considered:** What else was evaluated and why it was rejected.
```

---

## Next.js chosen as framework
- **Date:** 2026-11-19
- **Decision:** Use Next.js (latest stable, App Router) with JavaScript/JSX.
- **Why:** Best-in-class DX for React, built-in image optimization, easy Vercel deployment,
  `generateStaticParams` for static project pages, and strong ecosystem for adding Three.js / GSAP.
- **Alternatives considered:** Astro (less React ecosystem lock-in but fewer animation integration examples), Remix (great DX but less R3F community examples), plain Vite + React (no SSG/SSR out of the box).

## Single repository (monorepo-ready)
- **Date:** 2026-11-19
- **Decision:** One GitHub repo for the entire project. Backend (if any) may be split into a `packages/` or `apps/` subfolder later without changing the remote.
- **Why:** Simpler for a solo developer. Avoids cross-repo dependency headaches early on.
- **Alternatives considered:** Separate frontend/backend repos — rejected: overkill at this stage.

## Content in code (no CMS yet)
- **Date:** 2026-11-19
- **Decision:** All content (projects, about, socials) lives in `src/content/*.js`. Exported as plain JS objects/arrays.
- **Why:** Zero infrastructure, instant to edit, easy to migrate to a CMS (Sanity, Contentlayer, etc.) later by replacing the exports with API calls.
- **Alternatives considered:** Sanity, Contentful, MDX files — deferred until content volume justifies the complexity.

## Free-tier hosting (Vercel)
- **Date:** 2026-11-19
- **Decision:** Deploy to Vercel free tier, CI via GitHub Actions.
- **Why:** Zero cost, one-click Next.js deploy, automatic preview deployments on PRs, built-in CDN.
- **Alternatives considered:** Netlify (also free, slightly less Next.js-native), Cloudflare Pages (great but more config).

## Tests deferred
- **Date:** 2026-11-19
- **Decision:** No test framework installed yet. `tests/` folder is a placeholder with a README.
- **Why:** Early-stage experiment-heavy project. Locking in a test framework adds friction before the architecture stabilises.
- **Alternatives considered:** Vitest (likely pick when tests are added), Playwright for E2E — revisit after the first experience is built.

## No animation libraries in skeleton
- **Date:** 2026-11-19
- **Decision:** Only Next.js, React, ESLint, and Prettier installed in the skeleton. GSAP and R3F will be installed experience-by-experience.
- **Why:** Keeps `node_modules` lean; avoids tree-shaking complexity until we know exactly which GSAP plugins are needed.
- **Alternatives considered:** Install everything upfront — rejected: premature, adds noise to the lockfile.

## Dark-only midnight-violet palette
- **Date:** 2026-12-01
- **Decision:** Adopt a dark-only palette anchored on midnight-violet backgrounds (`#090712`, `#110E1F`, `#1A1630`), crisp off-white/muted text (`#EEECF5`, `#9189AD`), red lead accent (`#D12A45`), blue support/focus accent (`#4A6CF0`), and atmosphere-only violet glow (`#6B4DE6`), without adding a light-mode toggle.
- **Why:** Supports the moody cinematic atmosphere and lets WebGL scenes match CSS backgrounds seamlessly without maintaining dual-theme 3D lighting rigs.
- **Alternatives considered:** Light/dark theme switcher — rejected: doubles design and 3D lighting maintenance for a solo developer.

## Typography deferred (system font placeholders)
- **Date:** 2026-12-01
- **Decision:** Use system font stacks in `--font-heading`, `--font-body`, and `--font-mono` paired with a fluid `clamp()` type scale; defer installing or loading custom fonts (`next/font` or self-hosted WOFF2) until visual direction is finalized.
- **Why:** Keeps layout metrics and hierarchy testable right away with zero extra network/font bundle overhead.
- **Alternatives considered:** Picking Google Fonts upfront — rejected: premature before final visual direction is locked.

## 3D quality tiers and architectural rules
- **Date:** 2026-12-01
- **Decision:** Standardize four rendering tiers (`static`, `low`, `medium`, `high`) in `src/config/theme.js` driven by pure browser heuristics in `src/lib/quality-tier.js`, and codify strict non-blocking, lazy-loading, single-canvas, budget, and IP rules in `docs/3d-rules.md`.
- **Why:** Many visitors arrive on mobile phones via social links; graceful degradation to `'low'` or `'static'` (poster fallback) ensures fast first paint and respects `prefers-reduced-motion` and low-end GPUs.
- **Alternatives considered:** One-size-fits-all 3D settings — rejected: risks dropped frames, high battery drain, or broken layouts on mobile.

## JS theme mirrors CSS tokens with automated sync check
- **Date:** 2026-12-01
- **Decision:** Maintain `colors` in `src/config/theme.js` as a plain-JS mirror of `src/styles/tokens.css`, enforced in CI via `scripts/check-tokens-sync.mjs` (`npm run check:tokens`) alongside a reporting script `scripts/check-contrast.mjs` (`npm run check:contrast`).
- **Why:** Canvas/game renderers require raw hex/numeric values in JavaScript rather than CSS custom properties (`var(--color-*)`). Automated parity checks prevent CSS and game colors from drifting apart.
- **Alternatives considered:** Reading `getComputedStyle` from the DOM at runtime — rejected: unavailable during SSR/static prep and awkward for static game config objects.

## Pivot from black/purple theme to comic-night game concept
- **Date:** 2026-12-01
- **Decision:** Replace the black/violet recruiter theme with a vivid comic-cover-at-night palette (`#0A1030` night blue, `#121A4A`/`#1B2766` skyline layers, `#E5202E` red, `#1E4BD8` blue, `#F5F1E8` paper, `#07080F` ink, `#FFD23F` burst) and shift the front door to an interactive 2D side-scrolling game.
- **Why:** Stronger visual personality, clearer comic-panel contrast hierarchy, and a cohesive aesthetic across both CSS panels and the 2D canvas.
- **Alternatives considered:** Keeping the monochrome/violet theme — rejected: felt too generic compared to a bold comic palette.

## Pure 2D side-scroller with Phaser 3/4 (3D layer removed)
- **Date:** 2026-12-01
- **Decision:** Remove all Three.js/3D scaffolding (`src/components/three/`, `public/models/`, `src/experiences/`, `docs/3d-rules.md`) and adopt a pure 2D side-scroller built with Phaser (`phaser` 4.2.1 installed) isolated on `/play`.
- **Why:** Dramatically lighter asset pipeline and bundle size for mobile visitors on free-tier hosting, faster iteration for a solo developer, and authentic 2D comic motion.
- **Alternatives considered:** React Three Fiber + Three.js 3D scenes — rejected: heavier GPU load on mid-range phones and slower asset creation overhead.

## Original hero, title, and assets
- **Date:** 2026-12-01
- **Decision:** Keep all character designs, titles (`"UNTITLED GAME"` placeholder), enemies, logos, and copy 100% original; forbid Marvel or Sony trademarks and recreated suits across public-facing UI and assets.
- **Why:** Avoids trademark/copyright issues while letting the visual craft speak for itself.
- **Alternatives considered:** Explicit licensed parody branding — rejected: unnecessary legal risk for a personal portfolio.

## Game never gates the portfolio; content stays real HTML
- **Date:** 2026-12-01
- **Decision:** Keep `/portfolio`, `/about`, `/projects`, `/projects/[slug]`, and `/contact` as standard semantic HTML pages, and keep a permanent `"Skip to portfolio"` / `"Quick view"` link visible on `/` and `/play`.
- **Why:** Recruiters, screen readers, and search crawlers need instant, reliable access to work history and projects without playing through levels.
- **Alternatives considered:** Canvas-only portfolio UI — rejected: hurts accessibility, SEO, and recruiter scanning speed.
