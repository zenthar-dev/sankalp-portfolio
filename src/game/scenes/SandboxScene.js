import { colors, colorsNum, game, performance } from '@/config/theme';
import { REGISTRY_KEYS, SCENE_KEYS } from '../config/constants';

/**
 * Factory returning the Phase 0 SandboxScene without top-level Phaser imports.
 * Renders a night-blue backdrop, layered flat placeholder skyline rectangles,
 * centered "ENGINE RUNNING" label, and a corner FPS + tier readout.
 *
 * @param {typeof import('phaser')} Phaser
 */
export function createSandboxScene(Phaser) {
  return class SandboxScene extends Phaser.Scene {
    constructor() {
      super({ key: SCENE_KEYS.SANDBOX });
      this.fpsText = null;
      this.tier = 'low';
    }

    create() {
      this.tier = this.registry.get(REGISTRY_KEYS.PERFORMANCE_TIER) || 'low';
      const tierConfig = performance[this.tier] || performance.low;
      const { width, height } = game;

      this.cameras.main.setBackgroundColor(colorsNum.night);

      // Layer 1 (always shown): distant flat skyline silhouettes
      const farBuildings = [
        { x: 90, w: 120, h: 210 },
        { x: 240, w: 140, h: 270 },
        { x: 430, w: 130, h: 190 },
        { x: 610, w: 160, h: 290 },
        { x: 820, w: 150, h: 230 },
      ];
      for (const b of farBuildings) {
        this.add.rectangle(b.x, height - b.h / 2, b.w, b.h, colorsNum.skylineFar);
      }

      // Layer 2 (always shown): closer skyline blocks
      const nearBuildings = [
        { x: 150, w: 110, h: 145 },
        { x: 350, w: 145, h: 175 },
        { x: 540, w: 125, h: 130 },
        { x: 740, w: 155, h: 195 },
        { x: 910, w: 110, h: 155 },
      ];
      for (const b of nearBuildings) {
        this.add.rectangle(b.x, height - b.h / 2, b.w, b.h, colorsNum.skylineNear);
      }

      // Layer 3 (medium/high tiers): subtle blue roof rim bars
      if (tierConfig.parallaxLayers >= 3) {
        this.add.rectangle(width / 2, height - 18, width, 36, colorsNum.ink);
        this.add.rectangle(width / 2, height - 37, width, 3, colorsNum.blue);
      }

      // Layer 4 (high tier): extra accent strip along foreground ledge
      if (tierConfig.parallaxLayers >= 4) {
        this.add.rectangle(width / 2, height - 42, width, 2, colorsNum.red);
      }

      // Comic title placard behind centered engine status text
      this.add.rectangle(width / 2 + 5, height / 2 + 5, 360, 88, colorsNum.ink);
      this.add
        .rectangle(width / 2, height / 2, 360, 88, colorsNum.skylineFar)
        .setStrokeStyle(3, colorsNum.ink);

      this.add
        .text(width / 2, height / 2 - 8, 'ENGINE RUNNING', {
          fontFamily: "system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif",
          fontSize: '30px',
          fontStyle: 'bold',
          color: colors.paper,
        })
        .setOrigin(0.5);

      this.add
        .text(width / 2, height / 2 + 22, 'PHASE 0 SANDBOX', {
          fontFamily: "ui-monospace, 'SFMono-Regular', Menlo, monospace",
          fontSize: '12px',
          fontStyle: 'bold',
          color: colors.burst,
        })
        .setOrigin(0.5);

      // Corner telemetry: FPS counter + active performance tier
      this.fpsText = this.add.text(16, 14, `FPS: -- | TIER: ${this.tier.toUpperCase()}`, {
        fontFamily: "ui-monospace, 'SFMono-Regular', Menlo, monospace",
        fontSize: '13px',
        color: colors.paper,
        backgroundColor: colors.ink,
        padding: { x: 8, y: 5 },
      });
    }

    update() {
      if (!this.fpsText) return;
      const fps = Math.round(this.game.loop.actualFps || 0);
      this.fpsText.setText(`FPS: ${fps} | TIER: ${this.tier.toUpperCase()}`);
    }
  };
}
