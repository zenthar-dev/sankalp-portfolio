// Deterministic fixed-step rigid 6-wheeler vehicle simulation (Rebuild Spec Section 7).
// Pure JS + preallocated typed arrays: zero Math.random, zero per-frame allocations.

import { clamp, lerp, mat4, mulberry32, quat, vec3 } from '../core/math.js';
import { TRUCK_SPEC } from '../geo/truck-spec.js';
import { TRUCK_CONFIG } from './truck-config.js';

const TWO_PI = Math.PI * 2;
const FRONT_X = TRUCK_SPEC.axles.frontX;
const REAR_X = TRUCK_SPEC.axles.rearX;
const WHEELBASE = TRUCK_SPEC.axles.wheelbase;
const WHEEL_RADIUS = TRUCK_SPEC.axles.wheelRadius;
const BASE_PARCEL_COUNT = TRUCK_SPEC.cargo.basePositions.length;
const MUDFLAP_COUNT = TRUCK_SPEC.mudflaps.positions.length;
const CHAINS_PER_FLAP = TRUCK_SPEC.mudflaps.chainsPerFlap;
const CHAIN_COUNT = MUDFLAP_COUNT * CHAINS_PER_FLAP;

// Preallocated scratch vectors/quats/matrices for writeTruckTransforms and computeHeroMountPose
const SCRATCH = {
  bodyPivot: mat4.create(),
  bodyCenter: mat4.create(),
  bodyUnpivot: mat4.create(),
  bodyMat: mat4.create(),
  cabPivot: mat4.create(),
  cabRot: mat4.create(),
  cabUnpivot: mat4.create(),
  cabLocalMat: mat4.create(),
  cabMat: mat4.create(),
  localMat: mat4.create(),
  worldMat: mat4.create(),
  extraMat: mat4.create(),
  flapMats: Array.from({ length: MUDFLAP_COUNT }, () => mat4.create()),
  q1: quat.create(),
  q2: quat.create(),
  qFlipX: quat.fromAxisAngle(quat.create(), vec3.create(1, 0, 0), Math.PI),
  vPos: vec3.create(),
  vScale: vec3.create(1, 1, 1),
  axisX: vec3.create(1, 0, 0),
  axisY: vec3.create(0, 1, 0),
  axisZ: vec3.create(0, 0, 1),
};

export function bumpHeight(x, config = TRUCK_CONFIG) {
  const W = config.bump.width;
  const H = config.bump.height * config.bump.heightScale;
  const u = x - (config.bump.centerX - W * 0.5);
  if (u <= 0 || u >= W) return 0;
  return 0.5 * H * (1 - Math.cos((TWO_PI * u) / W));
}

export function bumpSlope(x, config = TRUCK_CONFIG) {
  const W = config.bump.width;
  const H = config.bump.height * config.bump.heightScale;
  const u = x - (config.bump.centerX - W * 0.5);
  if (u <= 0 || u >= W) return 0;
  return 0.5 * H * (TWO_PI / W) * Math.sin((TWO_PI * u) / W);
}

export function rearHitTime(config = TRUCK_CONFIG) {
  return config.travel.frontHitTime + WHEELBASE / config.travel.speed;
}

function createAxleState() {
  return {
    y: WHEEL_RADIUS,
    vy: 0,
    grounded: true,
    justTookOff: false,
    justLanded: false,
    takeoffX: null,
    landTime: null,
    maxAirLift: 0,
  };
}

function createSnapshot() {
  return {
    time: 0,
    centerX: 0,
    wheelAngle: 0,
    frontAxleY: WHEEL_RADIUS,
    rearAxleY: WHEEL_RADIUS,
    bodyHeave: 0,
    bodyPitch: 0,
    engineVibY: 0,
    bodyScaleX: 1,
    bodyScaleY: 1,
    bodyScaleZ: 1,
    cabHeave: 0,
    cabPitch: 0,
    charmAngleZ: 0,
    charmAngleX: 0,
    mirrorYaw: 0,
    frontLeafComp: 0,
    rearLeafComp: 0,
    flapAngles: new Float32Array(MUDFLAP_COUNT),
    chainAngles: new Float32Array(CHAIN_COUNT),
    parcelSlideX: new Float32Array(BASE_PARCEL_COUNT),
    parcelSlideY: new Float32Array(BASE_PARCEL_COUNT),
    parcelSlideZ: new Float32Array(BASE_PARCEL_COUNT),
    parcelTilt: new Float32Array(BASE_PARCEL_COUNT),
  };
}

function copySnapshot(dst, src) {
  dst.time = src.time;
  dst.centerX = src.centerX;
  dst.wheelAngle = src.wheelAngle;
  dst.frontAxleY = src.frontAxleY;
  dst.rearAxleY = src.rearAxleY;
  dst.bodyHeave = src.bodyHeave;
  dst.bodyPitch = src.bodyPitch;
  dst.engineVibY = src.engineVibY;
  dst.bodyScaleX = src.bodyScaleX;
  dst.bodyScaleY = src.bodyScaleY;
  dst.bodyScaleZ = src.bodyScaleZ;
  dst.cabHeave = src.cabHeave;
  dst.cabPitch = src.cabPitch;
  dst.charmAngleZ = src.charmAngleZ;
  dst.charmAngleX = src.charmAngleX;
  dst.mirrorYaw = src.mirrorYaw;
  dst.frontLeafComp = src.frontLeafComp;
  dst.rearLeafComp = src.rearLeafComp;
  dst.flapAngles.set(src.flapAngles);
  dst.chainAngles.set(src.chainAngles);
  dst.parcelSlideX.set(src.parcelSlideX);
  dst.parcelSlideY.set(src.parcelSlideY);
  dst.parcelSlideZ.set(src.parcelSlideZ);
  dst.parcelTilt.set(src.parcelTilt);
}

export function createVehicleState(config = TRUCK_CONFIG) {
  const prng = mulberry32(0x6d2b79f5);
  const parcelDirX = new Float32Array(BASE_PARCEL_COUNT);
  const parcelDirZ = new Float32Array(BASE_PARCEL_COUNT);
  const parcelPhase = new Float32Array(BASE_PARCEL_COUNT);
  for (let i = 0; i < BASE_PARCEL_COUNT; i++) {
    parcelDirX[i] = (prng() - 0.65) * 1.2;
    parcelDirZ[i] = (prng() - 0.5) * 0.9;
    parcelPhase[i] = 0.85 + prng() * 0.35;
  }

  const chainWeights = new Float32Array(CHAIN_COUNT);
  for (let i = 0; i < CHAIN_COUNT; i++) {
    chainWeights[i] = 0.85 + prng() * 0.3;
  }

  const state = {
    time: 0,
    centerX: (0 - config.travel.frontHitTime) * config.travel.speed - FRONT_X,
    wheelAngle: 0,
    frontAxle: createAxleState(),
    rearAxle: createAxleState(),
    bodyHeave: 0,
    bodyHeaveVel: 0,
    bodyPitch: 0,
    bodyPitchVel: 0,
    engineVibY: 0,
    squashTimer: 0,
    bodyScaleX: 1,
    bodyScaleY: 1,
    bodyScaleZ: 1,
    cabHeave: 0,
    cabHeaveVel: 0,
    cabPitch: 0,
    cabPitchVel: 0,
    charmAngleZ: 0,
    charmVelZ: 0,
    charmAngleX: 0,
    charmVelX: 0,
    mirrorYaw: 0,
    mirrorYawVel: 0,
    frontLeafComp: 0,
    rearLeafComp: 0,
    flapAngles: new Float32Array(MUDFLAP_COUNT),
    flapVels: new Float32Array(MUDFLAP_COUNT),
    chainAngles: new Float32Array(CHAIN_COUNT),
    chainVels: new Float32Array(CHAIN_COUNT),
    parcelSlideX: new Float32Array(BASE_PARCEL_COUNT),
    parcelVelX: new Float32Array(BASE_PARCEL_COUNT),
    parcelSlideY: new Float32Array(BASE_PARCEL_COUNT),
    parcelVelY: new Float32Array(BASE_PARCEL_COUNT),
    parcelSlideZ: new Float32Array(BASE_PARCEL_COUNT),
    parcelVelZ: new Float32Array(BASE_PARCEL_COUNT),
    parcelTilt: new Float32Array(BASE_PARCEL_COUNT),
    parcelTiltVel: new Float32Array(BASE_PARCEL_COUNT),
    parcelDirX,
    parcelDirZ,
    parcelPhase,
    chainWeights,
    prevSnap: createSnapshot(),
    currSnap: createSnapshot(),
  };

  resetVehicleState(state, config);
  return state;
}

export function resetVehicleState(state, config = TRUCK_CONFIG) {
  state.time = 0;
  state.centerX = -config.travel.frontHitTime * config.travel.speed - FRONT_X;
  state.wheelAngle = 0;

  for (const axle of [state.frontAxle, state.rearAxle]) {
    axle.y = WHEEL_RADIUS;
    axle.vy = 0;
    axle.grounded = true;
    axle.justTookOff = false;
    axle.justLanded = false;
    axle.takeoffX = null;
    axle.landTime = null;
    axle.maxAirLift = 0;
  }

  state.bodyHeave = 0;
  state.bodyHeaveVel = 0;
  state.bodyPitch = 0;
  state.bodyPitchVel = 0;
  state.engineVibY = 0;
  state.squashTimer = 0;
  state.bodyScaleX = 1;
  state.bodyScaleY = 1;
  state.bodyScaleZ = 1;

  state.cabHeave = 0;
  state.cabHeaveVel = 0;
  state.cabPitch = 0;
  state.cabPitchVel = 0;
  state.charmAngleZ = -0.05;
  state.charmVelZ = 0;
  state.charmAngleX = 0;
  state.charmVelX = 0;
  state.mirrorYaw = 0;
  state.mirrorYawVel = 0;
  state.frontLeafComp = 0;
  state.rearLeafComp = 0;

  state.flapAngles.fill(-0.1);
  state.flapVels.fill(0);
  state.chainAngles.fill(-0.14);
  state.chainVels.fill(0);

  state.parcelSlideX.fill(0);
  state.parcelVelX.fill(0);
  state.parcelSlideY.fill(0);
  state.parcelVelY.fill(0);
  state.parcelSlideZ.fill(0);
  state.parcelVelZ.fill(0);
  state.parcelTilt.fill(0);
  state.parcelTiltVel.fill(0);

  writeSnapshotFromState(state.currSnap, state);
  copySnapshot(state.prevSnap, state.currSnap);
}

function writeSnapshotFromState(snap, state) {
  snap.time = state.time;
  snap.centerX = state.centerX;
  snap.wheelAngle = state.wheelAngle;
  snap.frontAxleY = state.frontAxle.y;
  snap.rearAxleY = state.rearAxle.y;
  snap.bodyHeave = state.bodyHeave;
  snap.bodyPitch = state.bodyPitch;
  snap.engineVibY = state.engineVibY;
  snap.bodyScaleX = state.bodyScaleX;
  snap.bodyScaleY = state.bodyScaleY;
  snap.bodyScaleZ = state.bodyScaleZ;
  snap.cabHeave = state.cabHeave;
  snap.cabPitch = state.cabPitch;
  snap.charmAngleZ = state.charmAngleZ;
  snap.charmAngleX = state.charmAngleX;
  snap.mirrorYaw = state.mirrorYaw;
  snap.frontLeafComp = state.frontLeafComp;
  snap.rearLeafComp = state.rearLeafComp;
  snap.flapAngles.set(state.flapAngles);
  snap.chainAngles.set(state.chainAngles);
  snap.parcelSlideX.set(state.parcelSlideX);
  snap.parcelSlideY.set(state.parcelSlideY);
  snap.parcelSlideZ.set(state.parcelSlideZ);
  snap.parcelTilt.set(state.parcelTilt);
}

function computeDigressiveDamper(relVel, s, omega) {
  // Real shock absorbers use softer compression damping (~0.30-0.42) so sharp bumps
  // compress into travel cleanly, and stiffer rebound damping (~0.72-0.88) to kill bounce.
  const zeta = relVel >= 0 ? s.compressionDamping : s.reboundDamping;
  const knee = s.dampingKneeSpeed;
  const absV = Math.abs(relVel);
  const effectiveV = absV <= knee ? absV : knee + (absV - knee) * s.highSpeedDampingScale;
  const signedV = relVel >= 0 ? effectiveV : -effectiveV;
  return 2 * zeta * omega * signedV;
}

function computeCornerSuspensionAccel(comp, compVel, s, omega) {
  const omega2 = omega * omega;
  const boost = comp > 0 ? (s.reboundBoost ?? 1.0) : 1.0;
  const spring = omega2 * comp * boost;
  const damper = computeDigressiveDamper(compVel, s, omega);

  // Progressive hydraulic/urethane bump-stop & droop-stop near travel limits
  let endStop = 0;
  const compStart = s.bumpStopFraction * s.maxCompression;
  if (comp > compStart) {
    const excess = comp - compStart;
    const span = Math.max(0.01, s.maxCompression - compStart);
    const ratio = excess / span;
    endStop += omega2 * s.bumpStopStiffnessFactor * ratio * ratio * excess;
    if (compVel > 0) {
      endStop += 2 * s.reboundDamping * omega * ratio * compVel;
    }
  }

  const droopStart = s.bumpStopFraction * s.maxDroop;
  if (-comp > droopStart) {
    const excess = -comp - droopStart;
    const span = Math.max(0.01, s.maxDroop - droopStart);
    const ratio = excess / span;
    endStop -= omega2 * s.bumpStopStiffnessFactor * ratio * ratio * excess;
    if (compVel < 0) {
      endStop += 2 * s.reboundDamping * omega * ratio * compVel;
    }
  }

  return spring + damper + endStop;
}

function stepAxle(axle, worldX, zBody, zBodyDot, aCorner, tAfterStep, dt, config) {
  axle.justTookOff = false;
  axle.justLanded = false;

  const s = config.suspension;
  const g = config.travel.gravity;
  const h = bumpHeight(worldX, config);
  const groundY = WHEEL_RADIUS + h;
  const prevY = axle.y;

  const slope = h > 0 ? bumpSlope(worldX, config) : 0;
  const tireOmega = TWO_PI * s.tireFreqHz;
  const muUnsprung = Math.max(0.05, s.unsprungMassRatio);

  if (axle.grounded) {
    // Tire compliance + ramp momentum capped by radial sidewall stiffness (avoids rigid impulse launches)
    const deflect = Math.max(0, groundY - axle.y);
    const rampVy = h > 0 ? Math.max(0, config.travel.speed * slope * config.bump.upslopeLiftGain) : 0;

    if (worldX <= config.bump.centerX) {
      axle.y = groundY;
      if (h > 0) {
        const tireAccel =
          tireOmega * tireOmega * deflect +
          2 * s.tireDamping * tireOmega * Math.max(0, rampVy - axle.vy);
        axle.vy = Math.max(axle.vy * 0.94, Math.min(rampVy, axle.vy + tireAccel * dt));
      } else {
        axle.vy = 0;
      }
    } else {
      // Past crest (downslope): suspension extension + gravity pull wheel toward road; separate only if ground drops faster
      const springPushDown = Math.max(0, aCorner) / muUnsprung;
      const predVy = axle.vy - (g + 0.15 * springPushDown) * dt;
      const predY = prevY + predVy * dt;

      if (groundY < predY - 1e-6) {
        axle.grounded = false;
        axle.vy = predVy;
        axle.y = predY;
        axle.justTookOff = true;
        if (axle.takeoffX === null) {
          axle.takeoffX = worldX;
        }
      } else {
        axle.y = groundY;
        axle.vy = h > 0 ? Math.max(axle.vy * 0.94, rampVy) : 0;
      }
    }
  } else {
    // Airborne: gravity + sprung suspension extension push unsprung axle down to regain tire contact
    const droopPushDown = Math.max(0, aCorner) / muUnsprung;
    axle.vy -= (g + 0.18 * droopPushDown) * dt;
    axle.y += axle.vy * dt;

    // Limit extension to physical droop strap relative to sprung chassis
    const minWheelY = WHEEL_RADIUS + zBody - s.maxDroop;
    if (axle.y < minWheelY && groundY < minWheelY) {
      axle.y = minWheelY;
      if (axle.vy < zBodyDot) {
        axle.vy = zBodyDot;
      }
    }

    if (axle.y <= groundY) {
      // Compliant tire touchdown absorbs sharp vertical impact instead of bouncing the axle
      axle.y = groundY;
      axle.vy = 0;
      axle.grounded = true;
      axle.justLanded = true;
      axle.landTime = tAfterStep;
    }
  }

  const lift = axle.y - WHEEL_RADIUS;
  if (lift > axle.maxAirLift) {
    axle.maxAirLift = lift;
  }
}

export function stepVehicle(state, dt, config = TRUCK_CONFIG) {
  copySnapshot(state.prevSnap, state.currSnap);

  const t = state.time + dt;
  state.time = t;
  state.centerX = (t - config.travel.frontHitTime) * config.travel.speed - FRONT_X;
  state.wheelAngle += (config.travel.speed * dt) / WHEEL_RADIUS;
  state.engineVibY =
    config.travel.engineVibAmplitude * Math.sin(TWO_PI * config.travel.engineVibHz * t);

  const frontWorldX = state.centerX + FRONT_X;
  const rearWorldX = state.centerX + REAR_X;

  // 2-DOF sprung body (heave + pitch) with asymmetric compression/rebound dampers,
  // progressive bump stops, CG mass distribution, and longitudinal bump load transfer.
  const s = config.suspension;
  const omega = TWO_PI * s.naturalFreqHz;

  const zF = state.bodyHeave + FRONT_X * state.bodyPitch;
  const zFdot = state.bodyHeaveVel + FRONT_X * state.bodyPitchVel;
  const zR = state.bodyHeave + REAR_X * state.bodyPitch;
  const zRdot = state.bodyHeaveVel + REAR_X * state.bodyPitchVel;

  const uF0 = state.frontAxle.y - WHEEL_RADIUS;
  const uR0 = state.rearAxle.y - WHEEL_RADIUS;
  const compF0 = uF0 - zF;
  const compR0 = uR0 - zR;
  const aF0 = computeCornerSuspensionAccel(compF0, state.frontAxle.vy - zFdot, s, omega);
  const aR0 = computeCornerSuspensionAccel(compR0, state.rearAxle.vy - zRdot, s, omega);

  stepAxle(state.frontAxle, frontWorldX, zF, zFdot, aF0, t, dt, config);
  stepAxle(state.rearAxle, rearWorldX, zR, zRdot, aR0, t, dt, config);

  const uF = state.frontAxle.y - WHEEL_RADIUS;
  const uR = state.rearAxle.y - WHEEL_RADIUS;
  const compF = clamp(uF - zF, -s.maxDroop * 1.35, s.maxCompression * 1.35);
  const compR = clamp(uR - zR, -s.maxDroop * 1.35, s.maxCompression * 1.35);
  const compFdot = state.frontAxle.vy - zFdot;
  const compRdot = state.rearAxle.vy - zRdot;

  const aF = computeCornerSuspensionAccel(compF, compFdot, s, omega);
  const aR = computeCornerSuspensionAccel(compR, compRdot, s, omega);

  const wF = s.weightBiasFront;
  const wR = 1 - wF;
  const invK2 = 1 / (s.gyrationRadius * s.gyrationRadius);

  // Momentary longitudinal load transfer from tire drag against bump face
  const slopeF = bumpHeight(frontWorldX, config) > 0 ? Math.max(0, bumpSlope(frontWorldX, config)) : 0;
  const slopeR = bumpHeight(rearWorldX, config) > 0 ? Math.max(0, bumpSlope(rearWorldX, config)) : 0;
  const loadTransferPitch = -s.loadTransferFactor * (slopeF * Math.abs(aF) + slopeR * Math.abs(aR)) * invK2;

  const aHeave = wF * aF + wR * aR;
  const aPitch = (wF * FRONT_X * aF + wR * REAR_X * aR) * invK2 + loadTransferPitch;

  state.bodyHeaveVel += aHeave * dt;
  state.bodyHeave += state.bodyHeaveVel * dt;
  state.bodyPitchVel += aPitch * dt;
  state.bodyPitch += state.bodyPitchVel * dt;

  // Leaf-spring compression relative to local anchor
  state.frontLeafComp = clamp((uF - zF) * 2.2, -0.35, 0.42);
  state.rearLeafComp = clamp((uR - zR) * 2.2, -0.35, 0.42);

  // Touchdown squash/stretch envelope (~5% vertical squash over ~90 ms)
  if (state.frontAxle.justLanded || state.rearAxle.justLanded) {
    state.squashTimer = s.squashDuration;
  }
  if (state.squashTimer > 0) {
    state.squashTimer = Math.max(0, state.squashTimer - dt);
    const phase = 1 - state.squashTimer / s.squashDuration;
    const sq = Math.sin(Math.PI * phase) * s.squashAmount;
    state.bodyScaleY = 1 - sq;
    state.bodyScaleX = 1 + 0.4 * sq;
    state.bodyScaleZ = 1 + 0.4 * sq;
  } else {
    state.bodyScaleX = 1;
    state.bodyScaleY = 1;
    state.bodyScaleZ = 1;
  }

  // Secondary cab spring (lags body)
  const sec = config.secondary;
  const wCab = TWO_PI * sec.cabFreqHz;
  const cabPitchAccel =
    -wCab * wCab * state.cabPitch - 2 * sec.cabDamping * wCab * state.cabPitchVel - 0.35 * aPitch;
  const cabHeaveAccel =
    -wCab * wCab * state.cabHeave - 2 * sec.cabDamping * wCab * state.cabHeaveVel - 0.25 * aHeave;
  state.cabPitchVel += cabPitchAccel * dt;
  state.cabPitch += state.cabPitchVel * dt;
  state.cabHeaveVel += cabHeaveAccel * dt;
  state.cabHeave += state.cabHeaveVel * dt;

  // Hanging charm pendulum (front cab center)
  const wCharm = TWO_PI * sec.charmFreqHz;
  const charmAccelZ =
    -wCharm * wCharm * (state.charmAngleZ + 0.05) -
    2 * sec.charmDamping * wCharm * state.charmVelZ -
    0.45 * (aPitch + cabPitchAccel) -
    0.18 * aHeave;
  const charmAccelX =
    -wCharm * wCharm * state.charmAngleX -
    2 * sec.charmDamping * wCharm * state.charmVelX +
    0.08 * aPitch * Math.sin(t * 7.3);
  state.charmVelZ += charmAccelZ * dt;
  state.charmAngleZ = clamp(state.charmAngleZ + state.charmVelZ * dt, -0.75, 0.75);
  state.charmVelX += charmAccelX * dt;
  state.charmAngleX = clamp(state.charmAngleX + state.charmVelX * dt, -0.45, 0.45);

  // Mirror bracket spring
  const wMir = TWO_PI * sec.mirrorFreqHz;
  const mirAccel =
    -wMir * wMir * state.mirrorYaw - 2 * sec.mirrorDamping * wMir * state.mirrorYawVel - 0.08 * cabPitchAccel;
  state.mirrorYawVel += mirAccel * dt;
  state.mirrorYaw = clamp(state.mirrorYaw + state.mirrorYawVel * dt, -0.25, 0.25);

  // Mudflaps (4) and hanging chains (12)
  const wFlap = TWO_PI * sec.mudflapFreqHz;
  const wChain = TWO_PI * sec.chainFreqHz;
  const flapPositions = TRUCK_SPEC.mudflaps.positions;
  for (let i = 0; i < MUDFLAP_COUNT; i++) {
    const isFront = i < 2;
    const localAxleKick = isFront ? aF : aR;
    const flapTarget = -0.1; // wind stream trails mudflaps toward -X
    const flapAcc =
      -wFlap * wFlap * (state.flapAngles[i] - flapTarget) -
      2 * sec.mudflapDamping * wFlap * state.flapVels[i] +
      0.045 * localAxleKick +
      0.16 * aPitch * (flapPositions[i].x > 0 ? 1 : 0.7);
    state.flapVels[i] += flapAcc * dt;
    state.flapAngles[i] = clamp(state.flapAngles[i] + state.flapVels[i] * dt, -0.72, 0.42);

    for (let j = 0; j < CHAINS_PER_FLAP; j++) {
      const idx = i * CHAINS_PER_FLAP + j;
      const wScale = state.chainWeights[idx];
      const chainW = wChain * wScale;
      const chainAcc =
        -chainW * chainW * (state.chainAngles[idx] + 0.06) -
        2 * sec.chainDamping * chainW * state.chainVels[idx] -
        0.55 * flapAcc;
      state.chainVels[idx] += chainAcc * dt;
      state.chainAngles[idx] = clamp(state.chainAngles[idx] + state.chainVels[idx] * dt, -0.9, 0.65);
    }
  }

  // Strapped 6 base parcels jostle by a few centimeters and settle back under ropes
  const wPar = TWO_PI * sec.baseParcelFreqHz;
  const parTwoZetaW = 2 * sec.baseParcelDamping * wPar;
  const rearExcite = -0.014 * aR - 0.008 * aHeave;
  for (let i = 0; i < BASE_PARCEL_COUNT; i++) {
    const k = wPar * wPar * state.parcelPhase[i];
    const ax = -k * state.parcelSlideX[i] - parTwoZetaW * state.parcelVelX[i] + state.parcelDirX[i] * rearExcite;
    const ay = -k * 1.4 * state.parcelSlideY[i] - parTwoZetaW * state.parcelVelY[i] - 0.008 * Math.max(-40, aR);
    const az = -k * state.parcelSlideZ[i] - parTwoZetaW * state.parcelVelZ[i] + state.parcelDirZ[i] * rearExcite * 0.6;
    const at = -k * state.parcelTilt[i] - parTwoZetaW * state.parcelTiltVel[i] - 0.04 * aPitch;

    state.parcelVelX[i] += ax * dt;
    state.parcelSlideX[i] = clamp(state.parcelSlideX[i] + state.parcelVelX[i] * dt, -sec.baseParcelSlideMax, sec.baseParcelSlideMax);
    state.parcelVelY[i] += ay * dt;
    state.parcelSlideY[i] = clamp(state.parcelSlideY[i] + state.parcelVelY[i] * dt, -0.015, 0.055);
    state.parcelVelZ[i] += az * dt;
    state.parcelSlideZ[i] = clamp(state.parcelSlideZ[i] + state.parcelVelZ[i] * dt, -0.035, 0.035);
    state.parcelTiltVel[i] += at * dt;
    state.parcelTilt[i] = clamp(state.parcelTilt[i] + state.parcelTiltVel[i] * dt, -0.09, 0.09);
  }

  writeSnapshotFromState(state.currSnap, state);
}

export function createVehiclePoseBuffer() {
  return createSnapshot();
}

export function sampleVehiclePose(state, alpha, outPose) {
  const a = state.prevSnap;
  const b = state.currSnap;
  const t = clamp(alpha, 0, 1);

  outPose.time = lerp(a.time, b.time, t);
  outPose.centerX = lerp(a.centerX, b.centerX, t);
  outPose.wheelAngle = lerp(a.wheelAngle, b.wheelAngle, t);
  outPose.frontAxleY = lerp(a.frontAxleY, b.frontAxleY, t);
  outPose.rearAxleY = lerp(a.rearAxleY, b.rearAxleY, t);
  outPose.bodyHeave = lerp(a.bodyHeave, b.bodyHeave, t);
  outPose.bodyPitch = lerp(a.bodyPitch, b.bodyPitch, t);
  outPose.engineVibY = lerp(a.engineVibY, b.engineVibY, t);
  outPose.bodyScaleX = lerp(a.bodyScaleX, b.bodyScaleX, t);
  outPose.bodyScaleY = lerp(a.bodyScaleY, b.bodyScaleY, t);
  outPose.bodyScaleZ = lerp(a.bodyScaleZ, b.bodyScaleZ, t);
  outPose.cabHeave = lerp(a.cabHeave, b.cabHeave, t);
  outPose.cabPitch = lerp(a.cabPitch, b.cabPitch, t);
  outPose.charmAngleZ = lerp(a.charmAngleZ, b.charmAngleZ, t);
  outPose.charmAngleX = lerp(a.charmAngleX, b.charmAngleX, t);
  outPose.mirrorYaw = lerp(a.mirrorYaw, b.mirrorYaw, t);
  outPose.frontLeafComp = lerp(a.frontLeafComp, b.frontLeafComp, t);
  outPose.rearLeafComp = lerp(a.rearLeafComp, b.rearLeafComp, t);

  for (let i = 0; i < MUDFLAP_COUNT; i++) {
    outPose.flapAngles[i] = lerp(a.flapAngles[i], b.flapAngles[i], t);
  }
  for (let i = 0; i < CHAIN_COUNT; i++) {
    outPose.chainAngles[i] = lerp(a.chainAngles[i], b.chainAngles[i], t);
  }
  for (let i = 0; i < BASE_PARCEL_COUNT; i++) {
    outPose.parcelSlideX[i] = lerp(a.parcelSlideX[i], b.parcelSlideX[i], t);
    outPose.parcelSlideY[i] = lerp(a.parcelSlideY[i], b.parcelSlideY[i], t);
    outPose.parcelSlideZ[i] = lerp(a.parcelSlideZ[i], b.parcelSlideZ[i], t);
    outPose.parcelTilt[i] = lerp(a.parcelTilt[i], b.parcelTilt[i], t);
  }
  return outPose;
}

function buildBodyAndCabMats(pose) {
  quat.identity(SCRATCH.q1);
  vec3.set(SCRATCH.vPos, pose.centerX, 1.0 + pose.bodyHeave + pose.engineVibY, 0);
  vec3.set(SCRATCH.vScale, 1, 1, 1);
  mat4.fromQuatTranslationScale(SCRATCH.bodyPivot, SCRATCH.q1, SCRATCH.vPos, SCRATCH.vScale);

  quat.fromAxisAngle(SCRATCH.q1, SCRATCH.axisZ, pose.bodyPitch);
  vec3.set(SCRATCH.vPos, 0, 0, 0);
  vec3.set(SCRATCH.vScale, pose.bodyScaleX, pose.bodyScaleY, pose.bodyScaleZ);
  mat4.fromQuatTranslationScale(SCRATCH.bodyCenter, SCRATCH.q1, SCRATCH.vPos, SCRATCH.vScale);

  quat.identity(SCRATCH.q1);
  vec3.set(SCRATCH.vPos, 0, -1.0, 0);
  vec3.set(SCRATCH.vScale, 1, 1, 1);
  mat4.fromQuatTranslationScale(SCRATCH.bodyUnpivot, SCRATCH.q1, SCRATCH.vPos, SCRATCH.vScale);

  mat4.multiply(SCRATCH.localMat, SCRATCH.bodyPivot, SCRATCH.bodyCenter);
  mat4.multiply(SCRATCH.bodyMat, SCRATCH.localMat, SCRATCH.bodyUnpivot);

  // Cab secondary spring relative to cab mount pivot (2.5, 1.05, 0)
  vec3.set(SCRATCH.vPos, 2.5, 1.05 + pose.cabHeave, 0);
  vec3.set(SCRATCH.vScale, 1, 1, 1);
  mat4.fromQuatTranslationScale(SCRATCH.cabPivot, SCRATCH.q1, SCRATCH.vPos, SCRATCH.vScale);

  quat.fromAxisAngle(SCRATCH.q2, SCRATCH.axisZ, pose.cabPitch);
  vec3.set(SCRATCH.vPos, 0, 0, 0);
  mat4.fromQuatTranslationScale(SCRATCH.cabRot, SCRATCH.q2, SCRATCH.vPos, SCRATCH.vScale);

  vec3.set(SCRATCH.vPos, -2.5, -1.05, 0);
  mat4.fromQuatTranslationScale(SCRATCH.cabUnpivot, SCRATCH.q1, SCRATCH.vPos, SCRATCH.vScale);

  mat4.multiply(SCRATCH.localMat, SCRATCH.cabPivot, SCRATCH.cabRot);
  mat4.multiply(SCRATCH.cabLocalMat, SCRATCH.localMat, SCRATCH.cabUnpivot);
  mat4.multiply(SCRATCH.cabMat, SCRATCH.bodyMat, SCRATCH.cabLocalMat);
}

/**
 * Populate preallocated render transforms and instanced buffers for the entire truck.
 * Zero allocations.
 */
export function writeTruckTransforms(pose, truck, outTransforms) {
  buildBodyAndCabMats(pose);

  mat4.copy(outTransforms.bodyMat, SCRATCH.bodyMat);
  mat4.copy(outTransforms.cabMat, SCRATCH.cabMat);

  // 1. Wheels (6 instances) in world space on unsprung axles
  quat.fromAxisAngle(SCRATCH.q1, SCRATCH.axisZ, -pose.wheelAngle);
  vec3.set(SCRATCH.vScale, 1, 1, 1);
  for (let i = 0; i < 6; i++) {
    const wt = truck.wheelTransforms[i];
    const axleY = i < 2 ? pose.frontAxleY : pose.rearAxleY;
    vec3.set(SCRATCH.vPos, pose.centerX + wt[0], axleY, wt[2]);
    mat4.fromQuatTranslationScale(SCRATCH.worldMat, SCRATCH.q1, SCRATCH.vPos, SCRATCH.vScale);
    truck.buffers.wheelMatrices.set(SCRATCH.worldMat, i * 16);
  }

  // 2. Leaf springs (4 instances: FL, FR, RL, RR) flexing between chassis & axle
  const railZ = TRUCK_SPEC.chassis.railHalfZ;
  const leafSeats = [
    [FRONT_X, railZ, pose.frontAxleY - WHEEL_RADIUS, pose.frontLeafComp],
    [FRONT_X, -railZ, pose.frontAxleY - WHEEL_RADIUS, pose.frontLeafComp],
    [REAR_X, railZ, pose.rearAxleY - WHEEL_RADIUS, pose.rearLeafComp],
    [REAR_X, -railZ, pose.rearAxleY - WHEEL_RADIUS, pose.rearLeafComp],
  ];
  quat.identity(SCRATCH.q1);
  for (let i = 0; i < 4; i++) {
    const [lx, lz, axleDelta, comp] = leafSeats[i];
    vec3.set(SCRATCH.vPos, lx, 0.68 + 0.35 * (axleDelta - pose.bodyHeave), lz);
    vec3.set(SCRATCH.vScale, 1 + Math.max(0, comp) * 0.06, clamp(1 - comp, 0.55, 1.4), 1);
    mat4.fromQuatTranslationScale(SCRATCH.localMat, SCRATCH.q1, SCRATCH.vPos, SCRATCH.vScale);
    mat4.multiply(SCRATCH.worldMat, SCRATCH.bodyMat, SCRATCH.localMat);
    truck.buffers.leafSpringMatrices.set(SCRATCH.worldMat, i * 16);
  }

  // 3. Mirrors (2 instances mounted on cab: +Z right side, -Z left side rotated pi around X)
  const mir = TRUCK_SPEC.cab.mirror;
  vec3.set(SCRATCH.vScale, 1, 1, 1);
  // Right (+Z)
  quat.fromAxisAngle(SCRATCH.q1, SCRATCH.axisY, pose.mirrorYaw);
  vec3.set(SCRATCH.vPos, mir.x, mir.y, mir.z);
  mat4.fromQuatTranslationScale(SCRATCH.localMat, SCRATCH.q1, SCRATCH.vPos, SCRATCH.vScale);
  mat4.multiply(SCRATCH.worldMat, SCRATCH.cabMat, SCRATCH.localMat);
  truck.buffers.mirrorMatrices.set(SCRATCH.worldMat, 0);
  // Left (-Z): flip pi around X so arm connects inward (+Z) while rear mirror face stays -X
  quat.fromAxisAngle(SCRATCH.q1, SCRATCH.axisY, -pose.mirrorYaw);
  quat.multiply(SCRATCH.q2, SCRATCH.q1, SCRATCH.qFlipX);
  vec3.set(SCRATCH.vPos, mir.x, mir.y, -mir.z);
  mat4.fromQuatTranslationScale(SCRATCH.localMat, SCRATCH.q2, SCRATCH.vPos, SCRATCH.vScale);
  mat4.multiply(SCRATCH.worldMat, SCRATCH.cabMat, SCRATCH.localMat);
  truck.buffers.mirrorMatrices.set(SCRATCH.worldMat, 16);

  // 4. Hanging charm inside cab windshield center
  const ch = TRUCK_SPEC.cab.charm;
  quat.fromAxisAngle(SCRATCH.q1, SCRATCH.axisZ, pose.charmAngleZ);
  quat.fromAxisAngle(SCRATCH.q2, SCRATCH.axisX, pose.charmAngleX);
  quat.multiply(SCRATCH.q1, SCRATCH.q1, SCRATCH.q2);
  vec3.set(SCRATCH.vPos, ch.x, ch.y, ch.z);
  mat4.fromQuatTranslationScale(SCRATCH.localMat, SCRATCH.q1, SCRATCH.vPos, SCRATCH.vScale);
  mat4.multiply(outTransforms.charmMat, SCRATCH.cabMat, SCRATCH.localMat);

  // 5. Mudflaps (4 instances) & Chains (12 instances hanging from bottom edge of mudflaps)
  const flaps = TRUCK_SPEC.mudflaps;
  for (let i = 0; i < MUDFLAP_COUNT; i++) {
    const fp = flaps.positions[i];
    quat.fromAxisAngle(SCRATCH.q1, SCRATCH.axisZ, pose.flapAngles[i]);
    vec3.set(SCRATCH.vPos, fp.x, fp.y, fp.z);
    mat4.fromQuatTranslationScale(SCRATCH.localMat, SCRATCH.q1, SCRATCH.vPos, SCRATCH.vScale);
    mat4.multiply(SCRATCH.flapMats[i], SCRATCH.bodyMat, SCRATCH.localMat);
    truck.buffers.mudflapMatrices.set(SCRATCH.flapMats[i], i * 16);

    for (let j = 0; j < CHAINS_PER_FLAP; j++) {
      const idx = i * CHAINS_PER_FLAP + j;
      quat.fromAxisAngle(SCRATCH.q2, SCRATCH.axisZ, pose.chainAngles[idx]);
      vec3.set(SCRATCH.vPos, 0, -flaps.height, (j - 1) * flaps.width * 0.34);
      mat4.fromQuatTranslationScale(SCRATCH.extraMat, SCRATCH.q2, SCRATCH.vPos, SCRATCH.vScale);
      mat4.multiply(SCRATCH.worldMat, SCRATCH.flapMats[i], SCRATCH.extraMat);
      truck.buffers.chainMatrices.set(SCRATCH.worldMat, idx * 16);
    }
  }

  // 6. Base strapped parcels (6 instances) & straps subtle flex
  const basePos = TRUCK_SPEC.cargo.basePositions;
  for (let i = 0; i < BASE_PARCEL_COUNT; i++) {
    const bp = basePos[i];
    quat.fromAxisAngle(SCRATCH.q1, SCRATCH.axisZ, pose.parcelTilt[i]);
    vec3.set(
      SCRATCH.vPos,
      bp[0] + pose.parcelSlideX[i],
      bp[1] + pose.parcelSlideY[i],
      bp[2] + pose.parcelSlideZ[i],
    );
    mat4.fromQuatTranslationScale(SCRATCH.localMat, SCRATCH.q1, SCRATCH.vPos, SCRATCH.vScale);
    mat4.multiply(SCRATCH.worldMat, SCRATCH.bodyMat, SCRATCH.localMat);
    truck.buffers.parcelBaseMatrices.set(SCRATCH.worldMat, i * 16);
  }
  mat4.copy(outTransforms.strapsMat, SCRATCH.bodyMat);

  // Expose world headlight billboard origins (just ahead of front headlight lenses)
  const hl = TRUCK_SPEC.cab.headlights;
  for (let signIdx = 0; signIdx < 2; signIdx++) {
    const zSign = signIdx === 0 ? 1 : -1;
    const lx = hl.x + 0.14;
    const ly = hl.y;
    const lz = zSign * hl.z;
    const m = SCRATCH.cabMat;
    const base = signIdx * 3;
    outTransforms.headlightWorldPos[base] = m[0] * lx + m[4] * ly + m[8] * lz + m[12];
    outTransforms.headlightWorldPos[base + 1] = m[1] * lx + m[5] * ly + m[9] * lz + m[13];
    outTransforms.headlightWorldPos[base + 2] = m[2] * lx + m[6] * ly + m[10] * lz + m[14];
  }

  outTransforms.frontAxleWorldX = pose.centerX + FRONT_X;
  outTransforms.rearAxleWorldX = pose.centerX + REAR_X;
  outTransforms.frontWheelLift = Math.max(0, pose.frontAxleY - WHEEL_RADIUS);
  outTransforms.rearWheelLift = Math.max(0, pose.rearAxleY - WHEEL_RADIUS);
}

export function createTruckRenderTransforms() {
  return {
    bodyMat: mat4.create(),
    cabMat: mat4.create(),
    charmMat: mat4.create(),
    strapsMat: mat4.create(),
    heroMat: mat4.create(),
    headlightWorldPos: new Float32Array(6),
    frontAxleWorldX: 0,
    rearAxleWorldX: 0,
    frontWheelLift: 0,
    rearWheelLift: 0,
  };
}

/**
 * Compute world position and orientation of `parcel_hero` while mounted on the truck pyramid.
 * Used up to `TIMELINE.events.parcelRelease`. Zero allocations.
 */
export function computeHeroMountPose(pose, outPos, outQuat) {
  buildBodyAndCabMats(pose);
  const hp = TRUCK_SPEC.cargo.heroPosition;
  const m = SCRATCH.bodyMat;
  outPos[0] = m[0] * hp[0] + m[4] * hp[1] + m[8] * hp[2] + m[12];
  outPos[1] = m[1] * hp[0] + m[5] * hp[1] + m[9] * hp[2] + m[13];
  outPos[2] = m[2] * hp[0] + m[6] * hp[1] + m[10] * hp[2] + m[14];
  quat.fromAxisAngle(outQuat, SCRATCH.axisZ, pose.bodyPitch);
}

/**
 * Pure deterministic helper to evaluate vehicle state at arbitrary time `t` by fixed-step integration.
 */
export function simulateVehicleTo(targetTime, dt = 1 / 240, config = TRUCK_CONFIG) {
  const sim = createVehicleState(config);
  const steps = Math.max(0, Math.round(targetTime / dt));
  for (let i = 0; i < steps; i++) {
    stepVehicle(sim, dt, config);
  }
  return sim;
}
