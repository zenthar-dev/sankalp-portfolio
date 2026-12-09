# 2D Game Architecture & Asset Rules

Every phase of the interactive portfolio game must follow these rules so the site remains fast,
accessible, original, and respectful of visitors on phones.

---

## 1. Never gate the portfolio

- The game is the front door, **never a wall**.
- A visible **"Skip to portfolio"** / **"Quick view"** link to `/portfolio` must stay permanently
  present and keyboard-reachable on `/` and `/play` at all times.
- Always offer an **easy mode** and a direct way to **skip any boss encounter**.

## 2. Portfolio content stays real HTML

- `/portfolio`, `/about`, `/projects`, `/projects/[slug]`, and `/contact` must stay real semantic
  HTML pages — never locked inside `<canvas>`.
- Recruiters, screen readers, and search engines must be able to read every project and contact link
  with zero dependency on Phaser.

## 3. Strict bundle isolation for Phaser

- Phaser loads **only on `/play`** via `next/dynamic(..., { ssr: false })` and dynamic
  `import('phaser')` inside `GameCanvas.jsx`.
- Never import `phaser` at module top level or inside `/`, `/portfolio`, `/about`, `/projects`,
  `/contact`, or `layout.jsx`.
- Game code inside `src/game/` must never import from page components (`src/app/**`); pages only
  import `src/game/GameCanvas.jsx`.

## 4. Audio & reduced motion

- Sound is **off by default** (`SITE_CONFIG.features.soundDefault: false`) and must include a clear
  mute/unmute control once audio is added.
- Reduced motion (`prefersReducedMotion()`) does **not** disable the game — it disables screen shake
  and shortens transitions inside scenes.

## 5. Performance tiers & touch-first gameplay

- Read `getPerformanceTier()` (`'low' | 'medium' | 'high'`) and `performance` budgets from
  `src/config/theme.js` for FPS targets, particle counts, parallax layers, and camera shake.
- Touch controls must be designed alongside keyboard controls for every gameplay mechanic from day
  one — never tacked on later.
- Pause rendering automatically when the browser tab is hidden.

## 6. Asset budgets

- Pack frames into **spritesheets and texture atlases** instead of issuing many loose image
  requests.
- Use **WebP** or **PNG-8** where possible for 2D sprites/backgrounds and compressed **OGG/MP3**
  for short audio clips.
- Keep `/play` first-load weight as small as possible; large audio, cinematic video, or heavy
  atlases belong on external storage (see `docs/asset-guidelines.md`).

## 7. Originality & IP safety

- Every hero, villain, game title, emblem, dialogue line, and prop must be **100% original**.
- **Never** include Marvel or Sony assets, logos, official comic/film art, trademarked names, or
  recreated copyrighted suits.

## 8. Real-device mobile verification

- Before merging any new gameplay phase, test `/play` on a **real mid-range smartphone** (both
  portrait and landscape) to check frame pacing, touch responsiveness, and readability.
