# Experience: City Skyline

## What this will be
A parallax 3-D city skyline that acts as the persistent background of the portfolio.
Buildings scroll at different depths, lights flicker at night, and the camera slowly pans
to give a living, breathing New York feel.

## Status
🚧 Placeholder — not yet built.

## Rules
- **Self-contained.** This folder owns its own code, styles, and assets.
  It may import from `src/components/`, `src/hooks/`, or `src/lib/`, but
  **must never import from another experience folder**.
- Must respect `useReducedMotion()` — freeze the parallax and disable flicker when reduced motion is preferred.
- Performance budget: must maintain 60 fps on mid-range mobile.
  Use `will-change`, offscreen canvas, or LOD techniques as needed.
- Controlled by the `enableCitySkyline` feature flag in `src/config/site.js`.

## Planned tech
- React Three Fiber + Three.js for 3-D rendering.
- `.glb` city models stored in `public/models/`.
- Large assets (HDR maps, high-poly source files) served from Cloudinary or Cloudflare R2 —
  NOT from `public/`.
