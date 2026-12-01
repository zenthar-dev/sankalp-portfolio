# Experience: Intro Suit-Up

## What this will be
A cinematic full-screen intro sequence that plays when a visitor first lands on the site.
Spider-Man's suit assembles piece by piece (nanite tech, classic comic-panel flip, or similar),
accompanied by audio and particle effects, before transitioning into the main portfolio.

## Status
🚧 Placeholder — not yet built.

## Rules
- **Self-contained.** This folder owns its own code, styles, and assets.
  It may import from `src/components/`, `src/hooks/`, or `src/lib/`, but
  **must never import from another experience folder**.
- Must respect `useReducedMotion()` — skip or simplify the animation when the user prefers reduced motion.
- Controlled by the `enableIntro` feature flag in `src/config/site.js`.

## Planned tech
- GSAP (timeline-based sequencing) — to be installed when this experience starts.
- Possibly Three.js for particle/fabric simulation.
