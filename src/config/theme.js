/**
 * JavaScript & Phaser theme configuration.
 *
 * `colors` mirrors the core palette in `src/styles/tokens.css` as CSS hex strings.
 * `colorsNum` provides the same values as 24-bit integers for Phaser APIs.
 * Keep CSS and JS colors in sync — verified by `npm run check:tokens`.
 */

export const colors = {
  night: '#0A1030',
  skylineFar: '#121A4A',
  skylineNear: '#1B2766',
  red: '#E5202E',
  blue: '#1E4BD8',
  paper: '#F5F1E8',
  ink: '#07080F',
  burst: '#FFD23F',
};

/**
 * Numeric hex representation of `colors` for Phaser camera/shape/graphics calls.
 */
export const colorsNum = {
  night: 0x0a1030,
  skylineFar: 0x121a4a,
  skylineNear: 0x1b2766,
  red: 0xe5202e,
  blue: 0x1e4bd8,
  paper: 0xf5f1e8,
  ink: 0x07080f,
  burst: 0xffd23f,
};

/**
 * Logical 16:9 game viewport and frame rate bounds.
 */
export const game = {
  width: 960,
  height: 540,
  minFps: 30,
  targetFps: 60,
};

/**
 * 2D performance tier budgets returned via `getPerformanceTier()` in `src/lib/quality-tier.js`.
 */
export const performance = {
  low: {
    targetFps: 30,
    maxParticles: 50,
    parallaxLayers: 2,
    screenShake: false,
  },
  medium: {
    targetFps: 60,
    maxParticles: 150,
    parallaxLayers: 3,
    screenShake: true,
  },
  high: {
    targetFps: 60,
    maxParticles: 400,
    parallaxLayers: 4,
    screenShake: true,
  },
};
