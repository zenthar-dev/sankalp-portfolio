// Post-7.50 s internal parcel shake sequence:
// - 7.50..9.50 s: pure stillness (parcel motionless at settled flat pose)
// - 9.50..9.87 s: First Shake (edge-hinged +6.5 deg roll, wall stretch, seam dust, camera dip)
// - 9.87..10.22 s: discrete frozen pause (no continuous shaking)
// - 10.22..10.77 s: Second Shake (-11.5 deg urgent heave with full hop, slam, +5 deg skew, creep)
// - 10.77..11.50 s: eerie final hold on the skewed resting crate.
// Zero per-frame allocations; compensates bottom-most rotated corner so y >= 0 on every frame.

import { clamp, easeInOutCubic, easeOutCubic, inverseLerp, lerp, quat, vec3 } from '../core/math.js';
import { TRUCK_SPEC } from '../geo/truck-spec.js';
import { PARCEL_SHAKE_CONFIG } from './truck-config.js';

const DEG_TO_RAD = Math.PI / 180;
const [BOX_W, BOX_H, BOX_D] = TRUCK_SPEC.cargo.parcelSize;
const HX = BOX_W * 0.5;
const HY = BOX_H * 0.5;
const HZ = BOX_D * 0.5;

const LOCAL_CORNERS = [
  [-HX, -HY, -HZ],
  [HX, -HY, -HZ],
  [-HX, HY, -HZ],
  [HX, HY, -HZ],
  [-HX, -HY, HZ],
  [HX, -HY, HZ],
  [-HX, HY, HZ],
  [HX, HY, HZ],
];

const SCRATCH = {
  qx: quat.create(),
  qy: quat.create(),
  qz: quat.create(),
  qLocal: quat.create(),
  axisX: vec3.create(1, 0, 0),
  axisY: vec3.create(0, 1, 0),
  axisZ: vec3.create(0, 0, 1),
};

function easeInCubic(t) {
  const c = clamp(t, 0, 1);
  return c * c * c;
}

function easeOutQuint(t) {
  const u = 1 - clamp(t, 0, 1);
  return 1 - u * u * u * u * u;
}

// Compute minimum rotated & scaled corner Y relative to COM so edge tilts never sink below y = 0
function computeLowestCornerOffsetY(q, scale) {
  const x = q[0];
  const y = q[1];
  const z = q[2];
  const w = q[3];
  const x2 = x + x;
  const y2 = y + y;
  const z2 = z + z;
  const xx = x * x2;
  const xy = x * y2;
  const xz = x * z2;
  const yy = y * y2;
  const yz = y * z2;
  const zz = z * z2;
  const wx = w * x2;
  const wy = w * y2;
  const wz = w * z2;

  const r10 = xy + wz;
  const r11 = 1 - (xx + zz);
  const r12 = yz - wx;

  let minY = Infinity;
  for (let i = 0; i < 8; i++) {
    const c = LOCAL_CORNERS[i];
    const wyOff = r10 * (c[0] * scale[0]) + r11 * (c[1] * scale[1]) + r12 * (c[2] * scale[2]);
    if (wyOff < minY) minY = wyOff;
  }
  return minY;
}

function setEulerYXZ(outQuat, pitchDeg, yawDeg, rollDeg) {
  quat.fromAxisAngle(SCRATCH.qy, SCRATCH.axisY, yawDeg * DEG_TO_RAD);
  quat.fromAxisAngle(SCRATCH.qx, SCRATCH.axisX, pitchDeg * DEG_TO_RAD);
  quat.fromAxisAngle(SCRATCH.qz, SCRATCH.axisZ, rollDeg * DEG_TO_RAD);
  quat.multiply(outQuat, SCRATCH.qy, SCRATCH.qz);
  quat.multiply(outQuat, outQuat, SCRATCH.qx);
  quat.normalize(outQuat, outQuat);
}

export function createParcelShakeState() {
  return {
    anchored: false,
    basePos: vec3.create(),
    baseRot: quat.create(),
    emittedEvents: new Set(),
    pendingEvents: [],
  };
}

export function resetParcelShakeState(shakeState) {
  shakeState.anchored = false;
  vec3.set(shakeState.basePos, 0, HY, 0);
  quat.identity(shakeState.baseRot);
  shakeState.emittedEvents.clear();
  shakeState.pendingEvents.length = 0;
}

function triggerOnce(shakeState, id, payload) {
  if (shakeState.emittedEvents.has(id)) return;
  shakeState.emittedEvents.add(id);
  shakeState.pendingEvents.push(payload);
}

export function postShakePhaseAt(t, outPhase, cfg = PARCEL_SHAKE_CONFIG) {
  const bt = t - cfg.startTime;
  const b1 = cfg.beats.first;
  const b2 = cfg.beats.second;
  outPhase.time = t;

  if (bt < b1.anticipationStart) {
    outPhase.name = 'afterStill';
    outPhase.start = cfg.startTime;
    outPhase.end = cfg.startTime + b1.anticipationStart;
  } else if (bt < b1.windowEnd) {
    outPhase.name = 'shake1';
    outPhase.start = cfg.startTime + b1.anticipationStart;
    outPhase.end = cfg.startTime + b1.windowEnd;
  } else if (bt < b2.anticipationStart) {
    outPhase.name = 'shakePause';
    outPhase.start = cfg.startTime + b1.windowEnd;
    outPhase.end = cfg.startTime + b2.anticipationStart;
  } else if (bt < b2.windowEnd) {
    outPhase.name = 'shake2';
    outPhase.start = cfg.startTime + b2.anticipationStart;
    outPhase.end = cfg.startTime + b2.windowEnd;
  } else {
    outPhase.name = 'afterHold';
    outPhase.start = cfg.startTime + b2.windowEnd;
    outPhase.end = cfg.startTime + cfg.extraDuration;
  }
  const span = outPhase.end - outPhase.start;
  outPhase.progress = span > 0 ? clamp((t - outPhase.start) / span, 0, 1) : 1;
  return outPhase;
}

/**
 * Evaluate the post-7.50 s still-then-two-shakes sequence onto `outPose` (`pos`, `rot`, `scale`).
 * Strictly inactive for `globalTime < cfg.startTime` (7.50 s) so base animation never changes.
 */
export function evaluateParcelShake(
  globalTime,
  parcelSleeping,
  currentPos,
  currentRot,
  shakeState,
  outPose,
  cfg = PARCEL_SHAKE_CONFIG,
) {
  if (!cfg.enabled || !parcelSleeping || globalTime < cfg.startTime) {
    if (outPose.scale) vec3.set(outPose.scale, 1, 1, 1);
    return false;
  }

  if (!shakeState.anchored) {
    shakeState.anchored = true;
    vec3.copy(shakeState.basePos, currentPos);
    quat.copy(shakeState.baseRot, currentRot);
  }

  const bt = globalTime - cfg.startTime;
  const b1 = cfg.beats.first;
  const b2 = cfg.beats.second;

  let pitchDeg = 0;
  let yawDeg = 0;
  let rollDeg = 0;
  let slipX = 0;
  let slipZ = 0;
  let hopY = 0;
  let sx = 1;
  let sy = 1;
  let sz = 1;

  // Deterministic one-shot dust + optional audio cue schedule
  if (bt >= b1.anticipationStart - 0.06) triggerOnce(shakeState, 'b1_rustle', { type: 'rustle', level: 0.25 });
  if (bt >= b1.joltStart) triggerOnce(shakeState, 'b1_creak', { type: 'tapeCreak', level: 0.45 });
  if (bt >= b1.peakTime) {
    triggerOnce(shakeState, 'b1_thud', { type: 'thud', gain: 0.65, pitchHz: 110 });
    triggerOnce(shakeState, 'b1_dust', {
      type: 'seamDust',
      sideX: 1,
      sideZ: 1,
      count: b1.dustCount,
      scale: 0.65,
    });
  }
  if (bt >= b2.burstStart) {
    triggerOnce(shakeState, 'b2_heave', { type: 'doubleThud', gain: 1.0, pitchHz: 68 });
    triggerOnce(shakeState, 'b2_rip', { type: 'tapeRip', level: 0.85 });
  }
  if (bt >= b2.catchTime) {
    triggerOnce(shakeState, 'b2_clatter', { type: 'clatter', gain: 0.9 });
    triggerOnce(shakeState, 'b2_dust', {
      type: 'seamDust',
      sideX: -1,
      sideZ: 1,
      count: b2.dustCount,
      scale: 1.05,
    });
  }
  if (bt >= b2.settleTime + 0.04) {
    triggerOnce(shakeState, 'b2_breath', { type: 'settleBreath', level: 0.2 });
  }

  if (bt < b1.anticipationStart) {
    // 7.50 -> 9.50 s: Completely still waiting window (builds tension)
  } else if (bt < b1.joltStart) {
    const k = easeInCubic(inverseLerp(b1.anticipationStart, b1.joltStart, bt));
    sx = lerp(1, b1.anticipationScale[0], k);
    sy = lerp(1, b1.anticipationScale[1], k);
    sz = lerp(1, b1.anticipationScale[2], k);
  } else if (bt < b1.peakTime) {
    const k = easeOutQuint(inverseLerp(b1.joltStart, b1.peakTime, bt));
    pitchDeg = lerp(0, b1.peakDeg[0], k);
    yawDeg = lerp(0, b1.peakDeg[1], k);
    rollDeg = lerp(0, b1.peakDeg[2], k);
    slipX = lerp(0, b1.lateralSlip[0], k);
    slipZ = lerp(0, b1.lateralSlip[2], k);
    sx = lerp(b1.anticipationScale[0], b1.peakScale[0], k);
    sy = lerp(b1.anticipationScale[1], b1.peakScale[1], k);
    sz = lerp(b1.anticipationScale[2], b1.peakScale[2], k);
  } else if (bt < b1.slapTime) {
    const k = easeInCubic(inverseLerp(b1.peakTime, b1.slapTime, bt));
    pitchDeg = lerp(b1.peakDeg[0], 0, k);
    yawDeg = lerp(b1.peakDeg[1], b1.restYawOffsetDeg, k);
    rollDeg = lerp(b1.peakDeg[2], 0, k);
    slipX = b1.lateralSlip[0];
    slipZ = b1.lateralSlip[2];
    sx = lerp(b1.peakScale[0], b1.slapScale[0], k);
    sy = lerp(b1.peakScale[1], b1.slapScale[1], k);
    sz = lerp(b1.peakScale[2], b1.slapScale[2], k);
  } else if (bt < b1.counterRockTime) {
    const k = easeOutCubic(inverseLerp(b1.slapTime, b1.counterRockTime, bt));
    yawDeg = b1.restYawOffsetDeg;
    rollDeg = lerp(0, b1.counterRockDeg, k);
    slipX = b1.lateralSlip[0];
    slipZ = b1.lateralSlip[2];
    sx = lerp(b1.slapScale[0], 1, k);
    sy = lerp(b1.slapScale[1], 1, k);
    sz = lerp(b1.slapScale[2], 1, k);
  } else if (bt < b1.settleTime) {
    const k = easeInOutCubic(inverseLerp(b1.counterRockTime, b1.settleTime, bt));
    yawDeg = b1.restYawOffsetDeg;
    rollDeg = lerp(b1.counterRockDeg, 0, k);
    slipX = b1.lateralSlip[0];
    slipZ = b1.lateralSlip[2];
  } else if (bt < b2.anticipationStart) {
    // 9.75 -> 10.22 s: Complete still freeze between the two discrete shakes
    yawDeg = b1.restYawOffsetDeg;
    slipX = b1.lateralSlip[0];
    slipZ = b1.lateralSlip[2];
  } else if (bt < b2.burstStart) {
    const k = easeInCubic(inverseLerp(b2.anticipationStart, b2.burstStart, bt));
    yawDeg = b1.restYawOffsetDeg;
    slipX = b1.lateralSlip[0];
    slipZ = b1.lateralSlip[2];
    sx = lerp(1, b2.anticipationScale[0], k);
    sy = lerp(1, b2.anticipationScale[1], k);
    sz = lerp(1, b2.anticipationScale[2], k);
  } else if (bt < b2.peakTime) {
    const k = easeOutCubic(inverseLerp(b2.burstStart, b2.peakTime, bt));
    pitchDeg = lerp(0, b2.peakDeg[0], k);
    yawDeg = lerp(b1.restYawOffsetDeg, b2.peakDeg[1], k);
    rollDeg = lerp(0, b2.peakDeg[2], k);
    slipX = lerp(b1.lateralSlip[0], b1.lateralSlip[0] + b2.lateralSlip[0], k);
    slipZ = lerp(b1.lateralSlip[2], b1.lateralSlip[2] + b2.lateralSlip[2], k);
    hopY = b2.hopY * Math.pow(Math.sin(k * Math.PI * 0.5), 0.85);
    sx = lerp(b2.anticipationScale[0], b2.peakScale[0], k);
    sy = lerp(b2.anticipationScale[1], b2.peakScale[1], k);
    sz = lerp(b2.anticipationScale[2], b2.peakScale[2], k);
  } else if (bt < b2.catchTime) {
    const k = easeInCubic(inverseLerp(b2.peakTime, b2.catchTime, bt));
    pitchDeg = lerp(b2.peakDeg[0], b2.catchDeg[0], k);
    yawDeg = lerp(b2.peakDeg[1], b2.catchDeg[1], k);
    rollDeg = lerp(b2.peakDeg[2], b2.catchDeg[2], k);
    slipX = b1.lateralSlip[0] + b2.lateralSlip[0];
    slipZ = b1.lateralSlip[2] + b2.lateralSlip[2];
    hopY = lerp(b2.hopY, 0, k);
    sx = lerp(b2.peakScale[0], 1, k);
    sy = lerp(b2.peakScale[1], 1, k);
    sz = lerp(b2.peakScale[2], 1, k);
  } else if (bt < b2.slamTime) {
    const k = easeInCubic(inverseLerp(b2.catchTime, b2.slamTime, bt));
    pitchDeg = lerp(b2.catchDeg[0], 0, k);
    yawDeg = lerp(b2.catchDeg[1], b2.restYawOffsetDeg, k);
    rollDeg = lerp(b2.catchDeg[2], 0, k);
    slipX = b1.lateralSlip[0] + b2.lateralSlip[0];
    slipZ = b1.lateralSlip[2] + b2.lateralSlip[2];
    sx = lerp(1, b2.slamScale[0], k);
    sy = lerp(1, b2.slamScale[1], k);
    sz = lerp(1, b2.slamScale[2], k);
  } else if (bt < b2.counterRockTime) {
    const k = easeOutCubic(inverseLerp(b2.slamTime, b2.counterRockTime, bt));
    yawDeg = b2.restYawOffsetDeg;
    rollDeg = lerp(0, b2.counterRockDeg, k);
    slipX = b1.lateralSlip[0] + b2.lateralSlip[0];
    slipZ = b1.lateralSlip[2] + b2.lateralSlip[2];
    sx = lerp(b2.slamScale[0], b2.counterScale[0], k);
    sy = lerp(b2.slamScale[1], b2.counterScale[1], k);
    sz = lerp(b2.slamScale[2], b2.counterScale[2], k);
  } else if (bt < b2.tremorTime) {
    const k = easeInOutCubic(inverseLerp(b2.counterRockTime, b2.tremorTime, bt));
    yawDeg = b2.restYawOffsetDeg;
    rollDeg = lerp(b2.counterRockDeg, b2.tremorDeg, k);
    slipX = b1.lateralSlip[0] + b2.lateralSlip[0];
    slipZ = b1.lateralSlip[2] + b2.lateralSlip[2];
    sx = lerp(b2.counterScale[0], 1, k);
    sy = lerp(b2.counterScale[1], 1, k);
    sz = lerp(b2.counterScale[2], 1, k);
  } else if (bt < b2.settleTime) {
    const k = easeInOutCubic(inverseLerp(b2.tremorTime, b2.settleTime, bt));
    yawDeg = b2.restYawOffsetDeg;
    rollDeg = lerp(b2.tremorDeg, 0, k);
    slipX = b1.lateralSlip[0] + b2.lateralSlip[0];
    slipZ = b1.lateralSlip[2] + b2.lateralSlip[2];
  } else {
    yawDeg = b2.restYawOffsetDeg;
    slipX = b1.lateralSlip[0] + b2.lateralSlip[0];
    slipZ = b1.lateralSlip[2] + b2.lateralSlip[2];
  }

  setEulerYXZ(SCRATCH.qLocal, pitchDeg, yawDeg, rollDeg);
  quat.multiply(outPose.rot, shakeState.baseRot, SCRATCH.qLocal);
  quat.normalize(outPose.rot, outPose.rot);

  vec3.set(outPose.scale, sx, sy, sz);
  const lowestOffsetY = computeLowestCornerOffsetY(outPose.rot, outPose.scale);

  vec3.set(
    outPose.pos,
    shakeState.basePos[0] + slipX,
    -lowestOffsetY + hopY,
    shakeState.basePos[2] + slipZ,
  );
  return true;
}
