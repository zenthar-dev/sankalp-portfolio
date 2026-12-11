// Tunable truck animation, suspension, vehicle presets, parcel, and dust parameters.
// Pure data + factory helpers; supports sedan, suv, offroad, and default lorry tuning.

export const VEHICLE_PRESETS = {
  sedan: {
    naturalFreqHz: 1.35, // supple street ride frequency
    compressionDamping: 0.30, // soft compression absorbs sharp bumps cleanly
    reboundDamping: 0.72, // ~2.4x compression to kill rebound overshoot
    reboundBoost: 1.0,
    dampingKneeSpeed: 0.65, // m/s digressive damper blowoff knee
    highSpeedDampingScale: 0.45,
    maxCompression: 0.12, // m jounce limit before full bottom-out
    maxDroop: 0.11, // m rebound extension strap limit
    bumpStopFraction: 0.75, // last 25% of stroke engages progressive stop
    bumpStopStiffnessFactor: 4.0,
    tireFreqHz: 12.5, // stiffer low-profile street sidewall
    tireDamping: 0.25,
    unsprungMassRatio: 0.11,
    weightBiasFront: 0.56,
    loadTransferFactor: 0.16,
    gyrationRadius: 1.45,
  },
  suv: {
    naturalFreqHz: 1.65, // balanced 4x4 SUV ride frequency
    compressionDamping: 0.36,
    reboundDamping: 0.84,
    reboundBoost: 1.0,
    dampingKneeSpeed: 0.80,
    highSpeedDampingScale: 0.48,
    maxCompression: 0.18,
    maxDroop: 0.16,
    bumpStopFraction: 0.72,
    bumpStopStiffnessFactor: 3.5,
    tireFreqHz: 11.0, // compliant all-terrain sidewall
    tireDamping: 0.28,
    unsprungMassRatio: 0.12,
    weightBiasFront: 0.53,
    loadTransferFactor: 0.18,
    gyrationRadius: 1.55,
  },
  offroad: {
    naturalFreqHz: 1.85, // high-travel desert / trail setup
    compressionDamping: 0.42,
    reboundDamping: 0.88,
    reboundBoost: 1.0,
    dampingKneeSpeed: 1.05,
    highSpeedDampingScale: 0.52,
    maxCompression: 0.25,
    maxDroop: 0.22,
    bumpStopFraction: 0.72,
    bumpStopStiffnessFactor: 3.2,
    tireFreqHz: 9.5, // tall high-compliance off-road tire
    tireDamping: 0.32,
    unsprungMassRatio: 0.14,
    weightBiasFront: 0.52,
    loadTransferFactor: 0.20,
    gyrationRadius: 1.60,
  },
};

export const TRUCK_CONFIG = {
  travel: {
    speed: 19.0, // m/s constant travel along +X
    frontHitTime: 3.2, // s when front axle reaches world x = 0 (rear derived from wheelbase/speed)
    gravity: 9.81, // m/s^2
    engineVibAmplitude: 0.004, // m subtle deterministic vibration
    engineVibHz: 25.0,
  },
  bump: {
    centerX: 0.0, // world x center of speed breaker
    height: 0.12, // H (m)
    width: 1.0, // W (m)
    heightScale: 2.15, // expressive visual jump height over bump
    // Damped tire-compliance ramp transfer factor (prevents rigid infinite-slope launch on sharp bumps)
    upslopeLiftGain: 0.24,
  },
  suspension: {
    naturalFreqHz: 1.85, // SUV/lorry sprung natural frequency
    dampingRatio: 0.84, // backward-compatible reference (rebound damping ratio)
    compressionDamping: 0.34, // soft compression lets wheels soak sharp bumps cleanly
    reboundDamping: 0.86, // stiff rebound dissipates stored spring energy in ~1 cycle
    reboundBoost: 1.18, // anime rebound lift amplification without sustained oscillation
    dampingKneeSpeed: 0.85, // m/s digressive shock valve blowoff threshold
    highSpeedDampingScale: 0.48, // high-speed shaft damping slope above knee
    maxCompression: 0.20, // m travel limit into jounce bump stop
    maxDroop: 0.16, // m rebound extension limit
    bumpStopFraction: 0.72, // progressive bump-stop engagement start
    bumpStopStiffnessFactor: 3.6, // quadratic end-stop stiffness multiplier
    tireFreqHz: 11.2, // tire radial compliance natural frequency
    tireDamping: 0.30, // tire sidewall radial hysteresis
    unsprungMassRatio: 0.12, // wheel+axle mass relative to corner sprung mass
    weightBiasFront: 0.52, // static front axle weight share
    loadTransferFactor: 0.20, // longitudinal bump drag pitch weight transfer
    gyrationRadius: 1.6, // m effective radius of gyration for pitch inertia
    squashAmount: 0.055, // visible ~5% body squash on touchdown
    squashDuration: 0.095,
    squashPitchWeight: 0.25,
  },
  secondary: {
    cabFreqHz: 3.5,
    cabDamping: 0.32,
    charmFreqHz: 2.8,
    charmDamping: 0.18,
    mudflapFreqHz: 3.2,
    mudflapDamping: 0.24,
    chainFreqHz: 4.5,
    chainDamping: 0.18,
    mirrorFreqHz: 6.0,
    mirrorDamping: 0.35,
    baseParcelSlideMax: 0.02,
    baseParcelFreqHz: 3.0,
    baseParcelDamping: 0.36,
  },
  parcel: {
    halfHeight: 0.42,
    mass: 4.5,
    target: [0.0, 0.42, 0.0],
    restitution: 0.28,
    friction: 0.26,
    contactAngularDamping: 7.5,
    slideDamping: 9.5,
    bounceVelThreshold: 0.55,
    contactSlop: 0.002,
    baumgarteBias: 0.22,
    solverIterations: 6,
    angularDamping: 0.82,
    sleepLinearSpeed: 0.06,
    sleepAngularSpeed: 0.14,
    sleepDuration: 0.18,
    seed: 9021047,
  },
  dust: {
    maxParticles: 64,
    wheelPuffCount: 8,
    exhaustInterval: 0.085,
    exhaustEndTime: 3.15,
    seed: 4418021,
  },
};

/**
 * Post-7.50 s continuation: 0.9 s pure stillness followed by two discrete internal parcel
 * shakes separated by a dead pause (preserving 0.00-7.50 s base sequence untouched).
 */
const SHAKE_STILL_DELAY = 0.9; // shifted earlier by 0.8 s from 1.7 s -> Shake 1 begins at 8.40 s

export const PARCEL_SHAKE_CONFIG = {
  enabled: true,
  startTime: 7.5, // exact end of base TIMELINE.duration (0..7.50 s untouched)
  extraDuration: SHAKE_STILL_DELAY + 2.0, // total post-hold segment -> full playback 10.40 s
  stillDuration: SHAKE_STILL_DELAY, // 7.50 -> 8.40 s completely motionless
  beats: {
    first: {
      // Discrete First Shake (8.40 -> 8.77 s; peak at 8.47 s)
      anticipationStart: SHAKE_STILL_DELAY,
      joltStart: SHAKE_STILL_DELAY + 0.03,
      peakTime: SHAKE_STILL_DELAY + 0.07,
      slapTime: SHAKE_STILL_DELAY + 0.15,
      counterRockTime: SHAKE_STILL_DELAY + 0.2,
      settleTime: SHAKE_STILL_DELAY + 0.25,
      windowEnd: SHAKE_STILL_DELAY + 0.37,
      peakDeg: [2.5, -3.5, 6.5],
      restYawOffsetDeg: -2.2,
      counterRockDeg: -1.4,
      lateralSlip: [0.025, 0.0, 0.015],
      anticipationScale: [1.03, 0.985, 1.025],
      peakScale: [1.045, 0.97, 1.035],
      slapScale: [0.99, 1.015, 0.99],
      camDipY: -0.008,
      camDipStart: SHAKE_STILL_DELAY + 0.08,
      camDipDecay: 0.06,
      dustCount: 4,
    },
    second: {
      // Frozen pause 8.77 -> 9.12 s, then discrete Second Shake (9.12 -> 9.67 s; peak 9.25 s)
      anticipationStart: SHAKE_STILL_DELAY + 0.72,
      burstStart: SHAKE_STILL_DELAY + 0.76,
      peakTime: SHAKE_STILL_DELAY + 0.85,
      catchTime: SHAKE_STILL_DELAY + 0.92,
      slamTime: SHAKE_STILL_DELAY + 0.97,
      counterRockTime: SHAKE_STILL_DELAY + 1.02,
      tremorTime: SHAKE_STILL_DELAY + 1.07,
      settleTime: SHAKE_STILL_DELAY + 1.1,
      windowEnd: SHAKE_STILL_DELAY + 1.27,
      peakDeg: [4.5, 7.0, -11.5],
      catchDeg: [1.0, 5.2, -3.0],
      restYawOffsetDeg: 5.0,
      counterRockDeg: 3.2,
      tremorDeg: -0.9,
      lateralSlip: [-0.055, 0.0, 0.04],
      hopY: 0.035,
      anticipationScale: [1.02, 0.96, 1.02],
      peakScale: [1.06, 0.95, 1.05],
      slamScale: [1.025, 0.955, 1.02],
      counterScale: [0.99, 1.015, 0.99],
      camDipY: -0.012,
      camDipStart: SHAKE_STILL_DELAY + 0.92,
      camDipDecay: 0.075,
      camCreepStart: SHAKE_STILL_DELAY + 0.97,
      camCreepEnd: SHAKE_STILL_DELAY + 1.52,
      camCreepDeltaZ: -0.18,
      dustCount: 8,
    },
  },
};

/**
 * Build a custom vehicle config from a named preset (`sedan`, `suv`, `offroad`)
 * and optional field overrides (pure object creation at init time only).
 */
export function createVehicleConfig(presetName = 'suv', overrides = {}) {
  const preset = VEHICLE_PRESETS[presetName] || VEHICLE_PRESETS.suv;
  return {
    ...TRUCK_CONFIG,
    ...overrides,
    travel: { ...TRUCK_CONFIG.travel, ...(overrides.travel || {}) },
    bump: { ...TRUCK_CONFIG.bump, ...(overrides.bump || {}) },
    suspension: {
      ...TRUCK_CONFIG.suspension,
      ...preset,
      ...(overrides.suspension || {}),
    },
    secondary: { ...TRUCK_CONFIG.secondary, ...(overrides.secondary || {}) },
  };
}
