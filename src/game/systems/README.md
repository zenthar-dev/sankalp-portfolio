# src/game/systems/

Placeholder for cross-scene game systems: unified keyboard/gamepad/touch input, camera/screen-shake wrapper (respecting `prefersReducedMotion()`), opt-in audio manager, and progression state.

## Rules

- Game code never imports from page components (`src/app/**`); pages only import `GameCanvas`.
- All systems must read performance budgets from `src/config/theme.js` and `src/lib/quality-tier.js`.
