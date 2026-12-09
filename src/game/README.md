# src/game/

Self-contained 2D browser game layer powered by Phaser 3.

## Structure

- `GameCanvas.jsx` — React client wrapper that dynamically imports Phaser, mounts the game, and destroys it on unmount.
- `config/` — Phaser configuration builder (`game-config.js`) and shared constants (`constants.js`).
- `scenes/` — Phaser `Scene` subclasses (`BootScene`, `PreloadScene`, `SandboxScene`, and future levels).
- `entities/` — Player and boss actor modules (`player/`, `bosses/`).
- `systems/` — Cross-scene game systems (input, camera, audio, save/progression).
- `ui/` — In-game HUD, menus, and comic dialogue overlays.

## Boundary Rules

- **Game code never imports from page components** (`src/app/**`).
- **Pages only import `GameCanvas`** (loaded client-side only so Phaser never enters non-`/play` bundles or runs during SSR).
- Read shared colors, logical dimensions, and performance budgets from `src/config/theme.js` and `src/lib/quality-tier.js`.
