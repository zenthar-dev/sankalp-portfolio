import { colors, colorsNum, game } from '@/config/theme';
import { REGISTRY_KEYS, SCENE_KEYS } from '../config/constants';

/**
 * Factory returning PreloadScene without importing Phaser at module top level.
 * Draws a placeholder comic-framed progress bar (no assets queued in Phase 0),
 * then advances to SandboxScene.
 *
 * @param {typeof import('phaser')} Phaser
 */
export function createPreloadScene(Phaser) {
  return class PreloadScene extends Phaser.Scene {
    constructor() {
      super({ key: SCENE_KEYS.PRELOAD });
    }

    create() {
      const centerX = game.width / 2;
      const centerY = game.height / 2;
      const barWidth = 320;
      const barHeight = 20;
      const reducedMotion = Boolean(this.registry.get(REGISTRY_KEYS.REDUCED_MOTION));

      // Ink drop shadow behind the bar frame
      this.add.rectangle(centerX + 4, centerY + 4, barWidth + 8, barHeight + 8, colorsNum.ink);

      // Frame background
      this.add
        .rectangle(centerX, centerY, barWidth + 8, barHeight + 8, colorsNum.skylineFar)
        .setStrokeStyle(3, colorsNum.ink);

      // Placeholder fill bar
      const fill = this.add
        .rectangle(centerX - barWidth / 2, centerY, reducedMotion ? barWidth : 24, barHeight, colorsNum.red)
        .setOrigin(0, 0.5);

      this.add
        .text(centerX, centerY - 32, 'LOADING...', {
          fontFamily: "system-ui, -apple-system, 'Segoe UI', sans-serif",
          fontSize: '14px',
          fontStyle: 'bold',
          color: colors.paper,
        })
        .setOrigin(0.5);

      if (reducedMotion) {
        this.scene.start(SCENE_KEYS.SANDBOX);
        return;
      }

      this.tweens.add({
        targets: fill,
        width: barWidth,
        duration: 180,
        ease: 'Cubic.easeOut',
        onComplete: () => {
          this.scene.start(SCENE_KEYS.SANDBOX);
        },
      });
    }
  };
}
