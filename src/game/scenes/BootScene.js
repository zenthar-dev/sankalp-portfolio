import { SCENE_KEYS } from '../config/constants';

/**
 * Factory returning BootScene without importing Phaser at module top level.
 *
 * @param {typeof import('phaser')} Phaser
 */
export function createBootScene(Phaser) {
  return class BootScene extends Phaser.Scene {
    constructor() {
      super({ key: SCENE_KEYS.BOOT });
    }

    create() {
      this.scene.start(SCENE_KEYS.PRELOAD);
    }
  };
}
