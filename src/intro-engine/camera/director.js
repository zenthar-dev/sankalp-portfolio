// Timeline-driven and debug camera director (Spec Section 7, 8, 10).
// Preallocated state, deterministic seeded handheld micro-drift & bump shake.

import { clamp, easeInOutCubic, inverseLerp, lerp } from '../core/math.js';
import { PARCEL_SHAKE_CONFIG } from '../sim/truck-config.js';
import { BOX_REVEAL_CONFIG } from '../sim/box-reveal-config.js';
import { SHOTS } from '../timeline/shots.js';
import { TIMELINE } from '../timeline/timeline.js';
import { adaptFovForAspect } from './camera.js';

export function createDirectorState() {
  return {
    freeYaw: 0.52,
    freePitch: 0.24,
    freeDistance: 10.5,
    freeTarget: [0.0, 1.35, 0.0],
    turntableAngle: 0,
  };
}

/**
 * Analytic critically damped-style X tracking curve for Shot B starting at t = 3.2 s.
 * Remains at 0 through front-axle impact (so x=0 stays centered) and decelerates cleanly
 * after ~4.38 s so the truck exits the right edge before t = 5.0 s.
 */
export function computeShotBTrackOffset(t, speed = TIMELINE.vehicle.speed) {
  const hitT = TIMELINE.events.frontAxleHit;
  if (t <= hitT) return 0;

  // Track truck to t = 4.20 s then decelerate smoothly through 4.50 s (~18.4 m settle),
  // keeping the entire truck framed at t = 4.4 s while letting it exit before t = 5.05 s.
  const activeSpan = 1.0;
  const tau = 0.18;
  const u = Math.min(t - hitT, activeSpan);
  const tracked = speed * (u - tau * (1 - Math.exp(-u / tau)));

  if (t <= hitT + activeSpan) {
    return tracked;
  }

  const brakeDur = 0.3;
  const extra = Math.min(t - (hitT + activeSpan), brakeDur);
  const vEnd = speed * (1 - Math.exp(-activeSpan / tau));
  return tracked + vEnd * extra * (1 - 0.5 * (extra / brakeDur));
}

export const SHOT_L_START = 3.75;

export function getActiveShotName(t) {
  if (t < 2.75) return 'A';
  if (t < 3.05) return 'A->B';
  if (t < SHOT_L_START) return 'B';
  if (t < 5.2) return 'L';
  if (t < 6.7) return 'L->C';
  return 'C';
}

function addBumpShake(t, out) {
  const frontHit = TIMELINE.events.frontAxleHit;
  const rearHit = TIMELINE.events.rearAxleHit;
  let shakeY = 0;
  let shakeX = 0;

  // Two distinct beats (~0.22 s apart): front impact spike + clear second rear-axle spike
  if (t >= frontHit && t <= frontHit + 0.22) {
    const u = t - frontHit;
    const env = Math.exp(-u * 13.5) * (1 - u / 0.22);
    shakeY += env * Math.sin(u * 78.0) * 0.092;
    shakeX += env * Math.cos(u * 54.0) * 0.032;
  }
  if (t >= rearHit && t <= rearHit + 0.24) {
    const u = t - rearHit;
    const env = Math.exp(-u * 12.0) * (1 - u / 0.24);
    shakeY += env * Math.sin(u * 68.0 + 0.6) * 0.068;
    shakeX -= env * Math.cos(u * 48.0) * 0.025;
  }

  out.py += shakeY;
  out.ty += shakeY * 0.5;
  out.px += shakeX;
}

// Preallocated internal pose object
const OUT_POSE = { px: 0, py: 0, pz: 0, tx: 0, ty: 0, tz: 0, fov: 39 };

export function addBoxRevealCameraReaction(t, out, cfg = BOX_REVEAL_CONFIG) {
  // Camera freezes at the end of pushIn (H): zero creep, shake, or drift.
  void t;
  void out;
  void cfg;
}

export function addParcelShakeCameraReaction(t, out, cfg = PARCEL_SHAKE_CONFIG) {
  if (!cfg.enabled || t < cfg.startTime) return;
  const bt = t - cfg.startTime;
  const b1 = cfg.beats.first;
  const b2 = cfg.beats.second;

  if (bt >= b1.camDipStart && bt < b1.camDipStart + 0.25) {
    const u = bt - b1.camDipStart;
    const dip = b1.camDipY * Math.exp(-u / b1.camDipDecay) * Math.sin(clamp(u * 42, 0, Math.PI));
    out.py += dip;
    out.ty += dip * 0.45;
  }

  if (bt >= b2.camDipStart && bt < b2.camDipStart + 0.3) {
    const u = bt - b2.camDipStart;
    const dip = b2.camDipY * Math.exp(-u / b2.camDipDecay) * Math.sin(clamp(u * 38, 0, Math.PI));
    out.py += dip;
    out.ty += dip * 0.45;
  }

  if (bt >= b2.camCreepStart) {
    const creepT = clamp(inverseLerp(b2.camCreepStart, b2.camCreepEnd, bt), 0, 1);
    out.pz += b2.camCreepDeltaZ * creepT;
  }
}

export function updateDirectorCamera(
  camera,
  aspect,
  t,
  directorState,
  options = {},
) {
  const {
    camOverride = null, // 'A' | 'B' | 'C' | 'free' | null
    turntableMode = null, // true | 'front' | 'side' | 'rear' | '3q' | 'top' | null
    turntableElapsed = 0,
    reducedMotion = false,
  } = options;

  if (turntableMode) {
    const presets = {
      front: { yaw: 0.0, pitch: 0.14, dist: 10.5 },
      side: { yaw: Math.PI * 0.5, pitch: 0.12, dist: 12.2 },
      rear: { yaw: Math.PI, pitch: 0.16, dist: 10.5 },
      '3q': { yaw: 0.55, pitch: 0.24, dist: 11.4 }, // front-left (+X, +Z) three-quarter
      top: { yaw: Math.PI * 0.5, pitch: 1.32, dist: 12.5 },
    };

    let yaw;
    let pitch;
    let dist;
    if (typeof turntableMode === 'string' && presets[turntableMode]) {
      ({ yaw, pitch, dist } = presets[turntableMode]);
    } else {
      const cycle = turntableElapsed * 0.55;
      yaw = cycle;
      // Smoothly sweep elevation from low eye-level up to near-top overview once per revolution
      const topPulse = Math.pow(Math.max(0, Math.sin(cycle * 0.5)), 4);
      pitch = lerp(0.18, 1.28, topPulse);
      dist = lerp(11.4, 12.6, topPulse);
    }

    const cp = Math.cos(pitch);
    const tx = 0;
    const ty = 1.45;
    const tz = 0;
    const px = tx + Math.cos(yaw) * cp * dist;
    const py = ty + Math.sin(pitch) * dist;
    const pz = tz + Math.sin(yaw) * cp * dist;

    camera.setPose(px, py, pz, tx, ty, tz);
    camera.fovDeg = 38;
    const adapted = adaptFovForAspect(38, aspect, 11.0, dist);
    camera.updateMatrices(aspect, adapted);
    return;
  }

  if (camOverride === 'free') {
    const yaw = directorState.freeYaw;
    const pitch = clamp(directorState.freePitch, -0.35, 1.35);
    const dist = clamp(directorState.freeDistance, 2.2, 35.0);
    const cp = Math.cos(pitch);
    const [tx, ty, tz] = directorState.freeTarget;
    const px = tx + Math.cos(yaw) * cp * dist;
    const py = ty + Math.sin(pitch) * dist;
    const pz = tz + Math.sin(yaw) * cp * dist;

    camera.setPose(px, py, pz, tx, ty, tz);
    camera.fovDeg = 40;
    camera.updateMatrices(aspect, 40);
    return;
  }

  if (camOverride && SHOTS[camOverride]) {
    const shot = SHOTS[camOverride];
    OUT_POSE.px = shot.position[0];
    OUT_POSE.py = shot.position[1];
    OUT_POSE.pz = shot.position[2];
    OUT_POSE.tx = shot.target[0];
    OUT_POSE.ty = shot.target[1];
    OUT_POSE.tz = shot.target[2];
    OUT_POSE.fov = shot.fovDeg;

    camera.setPose(OUT_POSE.px, OUT_POSE.py, OUT_POSE.pz, OUT_POSE.tx, OUT_POSE.ty, OUT_POSE.tz);
    camera.fovDeg = OUT_POSE.fov;
    const focusDist =
      camOverride === 'C' ? 9.01 : camOverride === 'L' ? 13.4 : camOverride === 'B' ? 12.6 : 17.8;
    const minW =
      camOverride === 'C' ? 5.0 : camOverride === 'L' ? 13.5 : camOverride === 'B' ? 15.2 : 16.0;
    const adapted = adaptFovForAspect(OUT_POSE.fov, aspect, minW, focusDist);
    camera.updateMatrices(aspect, adapted);
    return;
  }

  const a = SHOTS.A;
  const b = SHOTS.B;
  const l = SHOTS.L;
  const c = SHOTS.C;
  let minW = 16.0;
  let focusDist = 17.8;

  if (t < 2.75) {
    OUT_POSE.px = a.position[0];
    OUT_POSE.py = a.position[1];
    OUT_POSE.pz = a.position[2];
    OUT_POSE.tx = a.target[0];
    OUT_POSE.ty = a.target[1];
    OUT_POSE.tz = a.target[2];
    OUT_POSE.fov = a.fovDeg;
    minW = 16.0;
    focusDist = 17.8;
  } else if (t < 3.05) {
    const k = easeInOutCubic(inverseLerp(2.75, 3.05, t));
    const tr = computeShotBTrackOffset(t);
    OUT_POSE.px = lerp(a.position[0], b.position[0] + tr, k);
    OUT_POSE.py = lerp(a.position[1], b.position[1], k);
    OUT_POSE.pz = lerp(a.position[2], b.position[2], k);
    OUT_POSE.tx = lerp(a.target[0], b.target[0] + tr, k);
    OUT_POSE.ty = lerp(a.target[1], b.target[1], k);
    OUT_POSE.tz = lerp(a.target[2], b.target[2], k);
    OUT_POSE.fov = lerp(a.fovDeg, b.fovDeg, k);
    minW = lerp(16.0, 15.2, k);
    focusDist = lerp(17.8, 12.6, k);
  } else if (t < SHOT_L_START) {
    const tr = computeShotBTrackOffset(t);
    OUT_POSE.px = b.position[0] + tr;
    OUT_POSE.py = b.position[1];
    OUT_POSE.pz = b.position[2];
    OUT_POSE.tx = b.target[0] + tr;
    OUT_POSE.ty = b.target[1];
    OUT_POSE.tz = b.target[2];
    OUT_POSE.fov = b.fovDeg;
    minW = 15.2;
    focusDist = 12.6;
  } else if (t < 5.2) {
    // Hard cut at SHOT_L_START (3.75 s) to locked Shot L framing landing spot x=0
    OUT_POSE.px = l.position[0];
    OUT_POSE.py = l.position[1];
    OUT_POSE.pz = l.position[2];
    OUT_POSE.tx = l.target[0];
    OUT_POSE.ty = l.target[1];
    OUT_POSE.tz = l.target[2];
    OUT_POSE.fov = l.fovDeg;
    minW = 13.5;
    focusDist = 13.4;
  } else if (t < 6.7) {
    // Continuous easeInOutCubic push-in from exact Shot L pose into Shot C
    const k = easeInOutCubic(inverseLerp(5.2, 6.7, t));
    OUT_POSE.px = lerp(l.position[0], c.position[0], k);
    OUT_POSE.py = lerp(l.position[1], c.position[1], k);
    OUT_POSE.pz = lerp(l.position[2], c.position[2], k);
    OUT_POSE.tx = lerp(l.target[0], c.target[0], k);
    OUT_POSE.ty = lerp(l.target[1], c.target[1], k);
    OUT_POSE.tz = lerp(l.target[2], c.target[2], k);
    OUT_POSE.fov = lerp(l.fovDeg, c.fovDeg, k);
    minW = lerp(13.5, 5.0, k);
    focusDist = lerp(13.4, 9.01, k);
  } else {
    OUT_POSE.px = c.position[0];
    OUT_POSE.py = c.position[1];
    OUT_POSE.pz = c.position[2];
    OUT_POSE.tx = c.target[0];
    OUT_POSE.ty = c.target[1];
    OUT_POSE.tz = c.target[2];
    OUT_POSE.fov = c.fovDeg;
    minW = 5.0;
    focusDist = 9.01;
  }

  if (aspect < 1.0 && aspect > 1e-6) {
    // Portrait adaptation: dolly smoothly along camera ray + widen vertical FOV gracefully
    const dolly = clamp(Math.sqrt(1.0 / aspect), 1.0, 1.48);
    OUT_POSE.px = OUT_POSE.tx + (OUT_POSE.px - OUT_POSE.tx) * dolly;
    OUT_POSE.py = OUT_POSE.ty + (OUT_POSE.py - OUT_POSE.ty) * dolly;
    OUT_POSE.pz = OUT_POSE.tz + (OUT_POSE.pz - OUT_POSE.tz) * dolly;
    focusDist *= dolly;
  }

  if (!reducedMotion && t >= 2.0) {
    addBumpShake(t, OUT_POSE);
    addBoxRevealCameraReaction(t, OUT_POSE);
  }

  camera.setPose(OUT_POSE.px, OUT_POSE.py, OUT_POSE.pz, OUT_POSE.tx, OUT_POSE.ty, OUT_POSE.tz);
  camera.fovDeg = OUT_POSE.fov;

  const adapted = adaptFovForAspect(OUT_POSE.fov, aspect, minW, focusDist);
  camera.updateMatrices(aspect, adapted);
}
