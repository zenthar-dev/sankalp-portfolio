// Data-only configuration for the Part 2 Box-Break Reveal.
// All times are offsets from H (start of `hold` / end of `pushIn`, 6.7 s).

export const REVEAL_BASE_H = 6.7;

export const BOX_REVEAL_CONFIG = {
  enabled: true,
  H: REVEAL_BASE_H,
  duration: 6.0, // H + 6.0 = 12.7 s total

  // Flags
  settleWobble: true,
  contentsEmerge: true,

  boxDimensions: {
    width: 0.9,
    height: 0.7,
    depth: 0.8,
  },

  // Main phase table (relative to H)
  phases: [
    { name: 'hold', start: 0.0, end: 0.5 },
    { name: 'shake1', start: 0.5, end: 1.2 },
    { name: 'pause1', start: 1.2, end: 1.8 },
    { name: 'shake2', start: 1.8, end: 2.8 },
    { name: 'pause2', start: 2.8, end: 3.4 },
    { name: 'windUp', start: 3.4, end: 3.65 },
    { name: 'break', start: 3.65, end: 4.4 },
    { name: 'settle', start: 4.4, end: 6.0 },
  ],

  // Thump parameters: { time, hop (fraction of box height), tilt (deg), shove (fraction of box width), duration }
  thumps: [
    // shake1 (normal, no damage)
    { time: 0.55, hop: 0.03, tilt: 0.8, shove: 0.0, duration: 0.18 },
    { time: 0.95, hop: 0.04, tilt: 1.0, shove: 0.0, duration: 0.18 },
    // shake2 (stress, box does NOT break)
    { time: 1.85, hop: 0.06, tilt: 1.8, shove: 0.02, duration: 0.2 },
    { time: 2.25, hop: 0.08, tilt: 2.2, shove: 0.02, duration: 0.2 },
    { time: 2.60, hop: 0.09, tilt: 2.6, shove: 0.03, duration: 0.2 },
    // break final thump
    { time: 3.65, hop: 0.15, tilt: 3.0, shove: 0.05, duration: 0.22 },
  ],

  // Settle wobble: A * exp(-t/tau) * sin(2*pi*f*t), A = wobbleAmpFactor * hop
  wobble: {
    f: 16,
    tau: 0.1,
    ampFactor: 0.15,
    window: 0.18,
  },

  // Volume-preserving squash & stretch
  squashStretch: {
    stretchUp: 0.04,
    squashLand: 0.04,
  },

  // Tape strain & crack/leak intensities
  stress: {
    strainMax: 0.02, // 1.00 -> 1.02
    crackShake2End: 0.4,
    leakShake2End: 0.3,
    crackPause2End: 0.8,
    leakPause2End: 0.8,
    rimBoostPause2: 0.2, // +20% right-side rim light
    vignetteTightenPause2: 0.06, // +6% vignette
    breakThreshold: 1.0,
  },

  windUp: {
    start: 3.4,
    duration: 0.25,
    squash: 0.04,
    leanDeg: -1.5, // lean away from right side (toward left)
  },

  hitStop: {
    start: 3.65,
    freezeDuration: 0.05, // 3 frames @ 60 Hz
    flickerDuration: 0.1, // white edge flicker on panel seams
  },

  buckle: {
    start: 3.65,
    duration: 0.35, // 0.15s strain + 0.10s release + 0.10s give
    strainDuration: 0.15,
    releaseStageDuration: 0.1,
    topBulgeHeight: 0.035,
  },

  panelBreak: {
    releaseTime: 4.0,
    targetFace: '+y', // TOP face (not +x right face)
    flapCount: 3,
    maxCurlDeg: 30,
    flapMass: 0.25,
    upwardVel: 2.2,
    outwardVel: 1.1,
    angVel: 4.5,
    gravity: 9.81,
    restitution: 0.28,
    friction: 0.65,
    angularDamping: 3.5,
    airDamping: 1.4,
    topGlowIntensity: 0.5,
    dustCount: 12,
  },

  chips: {
    count: 5,
    mass: 0.02,
    restitution: 0.3,
    friction: 0.5,
    minSpeed: 1.1,
    maxSpeed: 2.4,
  },

  emerge: {
    markSize: 0.65,
    maxSlideFraction: 0.15, // at most 15% of width
  },
};
