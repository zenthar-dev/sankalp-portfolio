import { colorsNum, game, performance } from '@/config/theme';
import { REGISTRY_KEYS } from './constants';
import { createBootScene } from '../scenes/BootScene';
import { createPreloadScene } from '../scenes/PreloadScene';
import { createSandboxScene } from '../scenes/SandboxScene';

/**
 * Build the Phaser GameConfig from `src/config/theme.js` and the active tier.
 *
 * Note on pixel ratio: Phaser 4.2.1's `GameConfig` / `ScaleConfig` does not
 * expose a `resolution` or DPR cap option; `Phaser.Scale.FIT` scales the fixed
 * 960x540 buffer cleanly via CSS without multiplying backing store size by DPR.
 *
 * @param {object} options
 * @param {typeof import('phaser')} options.Phaser
 * @param {HTMLElement} options.parent
 * @param {'low' | 'medium' | 'high'} options.tier
 * @param {boolean} options.reducedMotion
 */
export function createGameConfig({ Phaser, parent, tier, reducedMotion }) {
  const tierConfig = performance[tier] || performance.low;

  return {
    type: Phaser.AUTO,
    parent,
    width: game.width,
    height: game.height,
    backgroundColor: colorsNum.night,
    banner: false,
    scale: {
      mode: Phaser.Scale.FIT,
      autoCenter: Phaser.Scale.CENTER_BOTH,
    },
    physics: {
      default: 'arcade',
      arcade: {
        gravity: { x: 0, y: 0 }, // Zero gravity in Phase 0 sandbox
        debug: false,
      },
    },
    fps: {
      min: game.minFps,
      target: tierConfig.targetFps,
      smoothStep: true,
    },
    callbacks: {
      preBoot: (phaserGame) => {
        phaserGame.registry.set(REGISTRY_KEYS.PERFORMANCE_TIER, tier);
        phaserGame.registry.set(REGISTRY_KEYS.REDUCED_MOTION, reducedMotion);
      },
    },
    scene: [
      createBootScene(Phaser),
      createPreloadScene(Phaser),
      createSandboxScene(Phaser),
    ],
  };
}
