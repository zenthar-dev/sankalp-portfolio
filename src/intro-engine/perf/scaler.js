// Dynamic resolution scaler (Section 8.3).
//
// WHY: compares smoothed frame interval against the DISPLAY's own expected interval
// (so a 60 Hz display at 16.67 ms is never penalized against a 144 Hz 6.9 ms target).
// Scales in discrete 0.05 steps between 0.70 and 1.00 using zero per-frame allocations.

export const SCALE_STEPS = [0.7, 0.75, 0.8, 0.85, 0.9, 0.95, 1.0];

const DEFAULT_WARMUP_FRAMES = 120;
const DEFAULT_COOLDOWN_FRAMES = 90;
const DEFAULT_UPSCALE_GOOD_FRAMES = 600;
const DEFAULT_DOWNSCALE_RATIO = 1.25;
// ASSUMPTION: require smoothed average within 1.05x expected interval to count as
// a "good frame" toward upscaling, preventing oscillation near 1.25x.
const DEFAULT_UPSCALE_RATIO = 1.05;
// ASSUMPTION: EMA alpha of 0.1 (~19 frame effective window) smooths one-off jitter
// without masking sustained slowdowns.
const DEFAULT_EMA_ALPHA = 0.1;
// ASSUMPTION: ignore intervals > 100 ms (tab switches / stalls, matching Clock cap).
const MAX_SAMPLE_MS = 100;

export class ResolutionScaler {
  constructor(options = {}) {
    this.warmupFrames = options.warmupFrames ?? DEFAULT_WARMUP_FRAMES;
    this.cooldownFrames = options.cooldownFrames ?? DEFAULT_COOLDOWN_FRAMES;
    this.upscaleGoodFrames = options.upscaleGoodFrames ?? DEFAULT_UPSCALE_GOOD_FRAMES;
    this.downscaleRatio = options.downscaleRatio ?? DEFAULT_DOWNSCALE_RATIO;
    this.upscaleRatio = options.upscaleRatio ?? DEFAULT_UPSCALE_RATIO;
    this.emaAlpha = options.emaAlpha ?? DEFAULT_EMA_ALPHA;

    this.stepIndex = SCALE_STEPS.length - 1; // start at 1.0
    this.totalFrames = 0;
    this.cooldownRemaining = 0;
    this.goodFrames = 0;
    this.smoothedIntervalMs = 0;
  }

  get scale() {
    return SCALE_STEPS[this.stepIndex];
  }

  /**
   * Feed one frame's raw interval (ms) alongside the display's expected interval (ms).
   * Returns `true` only when `this.scale` changed on this frame.
   */
  recordFrame(frameIntervalMs, expectedIntervalMs) {
    if (
      !Number.isFinite(frameIntervalMs) ||
      frameIntervalMs <= 0 ||
      frameIntervalMs > MAX_SAMPLE_MS ||
      !Number.isFinite(expectedIntervalMs) ||
      expectedIntervalMs <= 0
    ) {
      return false;
    }

    this.totalFrames += 1;

    if (this.smoothedIntervalMs === 0) {
      this.smoothedIntervalMs = frameIntervalMs;
    } else {
      this.smoothedIntervalMs +=
        this.emaAlpha * (frameIntervalMs - this.smoothedIntervalMs);
    }

    // Ignore the first `warmupFrames` frames while shaders and caches warm up.
    if (this.totalFrames <= this.warmupFrames) {
      return false;
    }

    if (this.cooldownRemaining > 0) {
      this.cooldownRemaining -= 1;
    }

    const downThreshold = expectedIntervalMs * this.downscaleRatio;
    const upThreshold = expectedIntervalMs * this.upscaleRatio;

    if (this.smoothedIntervalMs > downThreshold) {
      this.goodFrames = 0;
      if (this.cooldownRemaining === 0 && this.stepIndex > 0) {
        this.stepIndex -= 1;
        this.cooldownRemaining = this.cooldownFrames;
        return true;
      }
      return false;
    }

    if (this.smoothedIntervalMs <= upThreshold) {
      if (this.stepIndex < SCALE_STEPS.length - 1) {
        this.goodFrames += 1;
        if (this.goodFrames >= this.upscaleGoodFrames && this.cooldownRemaining === 0) {
          this.stepIndex += 1;
          this.goodFrames = 0;
          this.cooldownRemaining = this.cooldownFrames;
          return true;
        }
      } else {
        this.goodFrames = 0;
      }
      return false;
    }

    // Neutral band between 1.05x and 1.25x: hold current scale and reset streak.
    this.goodFrames = 0;
    return false;
  }

  reset() {
    this.stepIndex = SCALE_STEPS.length - 1;
    this.totalFrames = 0;
    this.cooldownRemaining = 0;
    this.goodFrames = 0;
    this.smoothedIntervalMs = 0;
  }
}
