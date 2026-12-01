# Experience: Web-Swing Navigation

## What this will be
Page transitions that mimic Spider-Man swinging between buildings.
When the user navigates to a new page, the viewport "swings" via a cable arc animation
before landing on the destination page.

## Status
🚧 Placeholder — not yet built.

## Rules
- **Self-contained.** This folder owns its own code, styles, and assets.
  It may import from `src/components/`, `src/hooks/`, or `src/lib/`, but
  **must never import from another experience folder**.
- Must respect `useReducedMotion()` — fall back to a simple fade when reduced motion is preferred.
- Controlled by the `enableWebSwingNav` feature flag in `src/config/site.js`.

## Planned tech
- GSAP (SVG path animation along a bezier cable arc).
- Possibly integrated with Next.js App Router view transitions API.
