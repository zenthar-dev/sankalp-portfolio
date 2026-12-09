/**
 * Shared game constants (UPPER_SNAKE_CASE).
 *
 * Game code must NEVER import from Next.js page components (`src/app/**`).
 */

export const SCENE_KEYS = {
  BOOT: 'BootScene',
  PRELOAD: 'PreloadScene',
  SANDBOX: 'SandboxScene',
};

export const REGISTRY_KEYS = {
  PERFORMANCE_TIER: 'performanceTier',
  REDUCED_MOTION: 'reducedMotion',
};

export const INPUT_ACTIONS = {
  MOVE_LEFT: 'MOVE_LEFT',
  MOVE_RIGHT: 'MOVE_RIGHT',
  JUMP: 'JUMP',
  GRAPPLING_SWING: 'GRAPPLING_SWING',
  PAUSE: 'PAUSE',
};
