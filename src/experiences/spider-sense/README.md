# Experience: Spider-Sense

## What this will be
A hover / proximity effect applied to interactive elements.
When the cursor approaches a card, button, or link, a subtle "spider-sense" aura
(radiating lines, vibration, or comic-halftone pulse) alerts the user before they even click.

## Status
🚧 Placeholder — not yet built.

## Rules
- **Self-contained.** This folder owns its own code, styles, and assets.
  It may import from `src/components/`, `src/hooks/`, or `src/lib/`, but
  **must never import from another experience folder**.
- Must respect `useReducedMotion()` — disable the aura entirely when reduced motion is preferred.
- Touch-friendly fallback required (no hover on mobile — use tap states instead).
- Controlled by the `enableSpiderSense` feature flag in `src/config/site.js`.

## Planned tech
- GSAP or CSS custom properties + JS pointer tracking.
- Possibly SVG filter effects (feTurbulence, feDisplacementMap) for the visual pulse.
