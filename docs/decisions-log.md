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
