// Deterministic hero parcel ballistic release, 8-corner rigid-body ground impact, and rest simulation.
// Preallocated typed buffers: zero Math.random, zero per-frame allocations.

import { clamp, lerp, mat4, mulberry32, quat, vec3 } from '../core/math.js';
import { TRUCK_SPEC } from '../geo/truck-spec.js';
import { TIMELINE } from '../timeline/timeline.js';
import { TRUCK_CONFIG } from './truck-config.js';
import {
  computeHeroMountPose,
  createVehiclePoseBuffer,
  createVehicleState,
  sampleVehiclePose,
  stepVehicle,
} from './vehicle.js';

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
  mountPos: vec3.create(),
  mountQuat: quat.create(),
  deltaQuat: quat.create(),
  predQuat: quat.create(),
  axis: vec3.create(),
  targetQuat: quat.create(),
  scale: vec3.create(1, 1, 1),
  prevVel: vec3.create(),
  R: new Float32Array(9),
  Rpred: new Float32Array(9),
  invI: new Float32Array(9),
  invIloc: new Float32Array(3),
  cornersW: new Float32Array(24),
  cTmp: new Float32Array(3),
};

function quatToMat3(q, outR) {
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
  outR[0] = 1 - (yy + zz);
  outR[1] = xy + wz;
  outR[2] = xz - wy;
  outR[3] = xy - wz;
  outR[4] = 1 - (xx + zz);
  outR[5] = yz + wx;
  outR[6] = xz + wy;
  outR[7] = yz - wx;
  outR[8] = 1 - (xx + yy);
}

function mulMat3Vec3(R, vx, vy, vz, out, offset = 0) {
  out[offset] = R[0] * vx + R[3] * vy + R[6] * vz;
  out[offset + 1] = R[1] * vx + R[4] * vy + R[7] * vz;
  out[offset + 2] = R[2] * vx + R[5] * vy + R[8] * vz;
}

function computeWorldInvInertia(R, invIloc, outInvI) {
  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 3; c++) {
      outInvI[r + c * 3] =
        R[r] * invIloc[0] * R[c] +
        R[r + 3] * invIloc[1] * R[c + 3] +
        R[r + 6] * invIloc[2] * R[c + 6];
    }
  }
}

function createParcelSnapshot() {
  return {
    time: 0,
    released: false,
    sleeping: false,
    pos: vec3.create(),
    rot: quat.create(),
    scale: vec3.create(1, 1, 1),
  };
}

function copyParcelSnapshot(dst, src) {
  dst.time = src.time;
  dst.released = src.released;
  dst.sleeping = src.sleeping;
  vec3.copy(dst.pos, src.pos);
  quat.copy(dst.rot, src.rot);
  vec3.copy(dst.scale, src.scale);
}

export function createParcelState(config = TRUCK_CONFIG) {
  const prng = mulberry32(config.parcel.seed);
  const initialAngVel = vec3.create(
    (prng() - 0.5) * 7.8, // seeded pitch tumble
    3.6 + (prng() - 0.5) * 2.2, // yaw spin
    11.8 + (prng() - 0.5) * 2.4, // ~1.77 dramatic rotations over 0.80 s flight
  );
  const settleYaw = (prng() - 0.5) * 0.55 + 0.25;
  const restQuat = quat.fromAxisAngle(quat.create(), vec3.create(0, 1, 0), settleYaw);

  const state = {
    time: 0,
    released: false,
    hasContacted: false,
    airborne: true,
    sleeping: false,
    sleepTime: null,
    bounceCount: 0,
    lastMajorBounceTime: -Infinity,
    quietTimer: 0,
    firstContactTime: null,
    firstContactPos: vec3.create(),
    firstContactMinCornerY: 0,
    minCornerY: 0,
    pos: vec3.create(),
    vel: vec3.create(),
    rot: quat.create(),
    angVel: vec3.create(),
    seedAngVel: initialAngVel,
    restQuat,
    prevSnap: createParcelSnapshot(),
    currSnap: createParcelSnapshot(),
  };

  resetParcelState(state);
  return state;
}

export function resetParcelState(state, vehiclePose = null) {
  state.time = 0;
  state.released = false;
  state.hasContacted = false;
  state.airborne = true;
  state.sleeping = false;
  state.sleepTime = null;
  state.bounceCount = 0;
  state.lastMajorBounceTime = -Infinity;
  state.quietTimer = 0;
  state.firstContactTime = null;
  state.firstContactMinCornerY = 0;
  vec3.set(state.firstContactPos, 0, 0, 0);
  vec3.set(state.vel, 0, 0, 0);
  vec3.set(state.angVel, 0, 0, 0);

  if (vehiclePose) {
    computeHeroMountPose(vehiclePose, state.pos, state.rot);
  } else {
    vec3.set(state.pos, 0, 3.4, 0);
    quat.identity(state.rot);
  }
  state.minCornerY = state.pos[1] - HY;

  writeSnap(state.currSnap, state);
  copyParcelSnapshot(state.prevSnap, state.currSnap);
}

function writeSnap(dst, state) {
  dst.time = state.time;
  dst.released = state.released;
  dst.sleeping = state.sleeping;
  vec3.copy(dst.pos, state.pos);
  quat.copy(dst.rot, state.rot);
}

function integrateOrientation(rot, angVel, dt) {
  const speed = Math.hypot(angVel[0], angVel[1], angVel[2]);
  if (speed > 1e-6) {
    SCRATCH.axis[0] = angVel[0] / speed;
    SCRATCH.axis[1] = angVel[1] / speed;
    SCRATCH.axis[2] = angVel[2] / speed;
    quat.fromAxisAngle(SCRATCH.deltaQuat, SCRATCH.axis, speed * dt);
    quat.multiply(rot, SCRATCH.deltaQuat, rot);
    quat.normalize(rot, rot);
  }
}

export function stepParcel(
  state,
  dt,
  vehiclePose,
  timeline = TIMELINE,
  config = TRUCK_CONFIG,
) {
  copyParcelSnapshot(state.prevSnap, state.currSnap);

  const nextTime = state.time + dt;
  state.time = nextTime;

  const releaseT = timeline.events.parcelRelease;
  const landT = timeline.events.parcelLand;

  if (!state.released && nextTime < releaseT) {
    // Mounted rigidly atop the 7-parcel pyramid until release time
    computeHeroMountPose(vehiclePose, state.pos, state.rot);
    state.minCornerY = state.pos[1] - HY;
    writeSnap(state.currSnap, state);
    return;
  }

  if (!state.released && nextTime >= releaseT) {
    // Release at exact mount pose and solve ballistic velocity so lowest corner hits y=0
    // directly over target XZ at t = parcelLand.
    computeHeroMountPose(vehiclePose, SCRATCH.mountPos, SCRATCH.mountQuat);
    vec3.copy(state.pos, SCRATCH.mountPos);
    quat.copy(state.rot, SCRATCH.mountQuat);
    vec3.copy(state.angVel, state.seedAngVel);

    const T = Math.max(0.05, landT - releaseT);
    const g = config.travel.gravity;
    const target = config.parcel.target;

    // Predict lowest rotated corner offset at t = parcelLand (torque-free spin in air)
    const angSpeed = Math.hypot(state.angVel[0], state.angVel[1], state.angVel[2]);
    quat.copy(SCRATCH.predQuat, state.rot);
    if (angSpeed > 1e-6) {
      SCRATCH.axis[0] = state.angVel[0] / angSpeed;
      SCRATCH.axis[1] = state.angVel[1] / angSpeed;
      SCRATCH.axis[2] = state.angVel[2] / angSpeed;
      quat.fromAxisAngle(SCRATCH.deltaQuat, SCRATCH.axis, angSpeed * T);
      quat.multiply(SCRATCH.predQuat, SCRATCH.deltaQuat, SCRATCH.predQuat);
      quat.normalize(SCRATCH.predQuat, SCRATCH.predQuat);
    }
    quatToMat3(SCRATCH.predQuat, SCRATCH.Rpred);
    let minRelY = Infinity;
    for (let k = 0; k < 8; k++) {
      const c = LOCAL_CORNERS[k];
      mulMat3Vec3(SCRATCH.Rpred, c[0], c[1], c[2], SCRATCH.cTmp, 0);
      if (SCRATCH.cTmp[1] < minRelY) minRelY = SCRATCH.cTmp[1];
    }
    const targetComY = -minRelY;

    state.vel[0] = (target[0] - state.pos[0]) / T;
    state.vel[1] = (targetComY - state.pos[1] + 0.5 * g * T * T) / T;
    state.vel[2] = (target[2] - state.pos[2]) / T;
    state.released = true;
    state.airborne = true;

    const subDt = Math.min(dt, Math.max(0, nextTime - releaseT));
    if (subDt > 0) {
      stepFreeParcel(state, subDt, config);
    }
    writeSnap(state.currSnap, state);
    return;
  }

  if (!state.sleeping) {
    stepFreeParcel(state, dt, config);
  }

  writeSnap(state.currSnap, state);
}

function stepFreeParcel(state, dt, config) {
  const g = config.travel.gravity;
  const cfg = config.parcel;
  const mass = cfg.mass ?? 4.5;
  const invM = 1 / mass;

  SCRATCH.invIloc[0] = 12 / (mass * (BOX_H * BOX_H + BOX_D * BOX_D));
  SCRATCH.invIloc[1] = 12 / (mass * (BOX_W * BOX_W + BOX_D * BOX_D));
  SCRATCH.invIloc[2] = 12 / (mass * (BOX_W * BOX_W + BOX_H * BOX_H));

  // Pre-impact ballistic integration + existing rotation (unchanged in free flight)
  vec3.copy(SCRATCH.prevVel, state.vel);
  state.vel[1] -= g * dt;
  state.pos[0] += 0.5 * (SCRATCH.prevVel[0] + state.vel[0]) * dt;
  state.pos[1] += 0.5 * (SCRATCH.prevVel[1] + state.vel[1]) * dt;
  state.pos[2] += 0.5 * (SCRATCH.prevVel[2] + state.vel[2]) * dt;

  integrateOrientation(state.rot, state.angVel, dt);

  const R = SCRATCH.R;
  const invI = SCRATCH.invI;
  const cw = SCRATCH.cornersW;
  quatToMat3(state.rot, R);
  computeWorldInvInertia(R, SCRATCH.invIloc, invI);

  let lowY = Infinity;
  for (let k = 0; k < 8; k++) {
    const c = LOCAL_CORNERS[k];
    mulMat3Vec3(R, c[0], c[1], c[2], cw, k * 3);
    const yk = state.pos[1] + cw[k * 3 + 1];
    if (yk < lowY) lowY = yk;
  }

  const slop = cfg.contactSlop ?? 0.002;
  if (lowY <= slop + 0.001) {
    if (!state.hasContacted) {
      state.hasContacted = true;
      state.firstContactTime = state.time;
      vec3.copy(state.firstContactPos, state.pos);
      state.firstContactMinCornerY = Math.max(0, lowY);
    }

    if (
      state.airborne &&
      state.time - state.lastMajorBounceTime > 0.06 &&
      state.vel[1] < -0.45
    ) {
      state.bounceCount += 1;
      state.lastMajorBounceTime = state.time;
    }
    state.airborne = false;

    const iterations = cfg.solverIterations ?? 6;
    const restitution = cfg.restitution ?? 0.28;
    const mu = cfg.friction ?? 0.26;
    const baumgarte = cfg.baumgarteBias ?? 0.22;
    const bounceThresh = cfg.bounceVelThreshold ?? 0.55;

    // 8-corner rigid-body impulse resolution with Coulomb friction and angular momentum transfer
    for (let iter = 0; iter < iterations; iter++) {
      for (let k = 0; k < 8; k++) {
        const rx = cw[k * 3];
        const ry = cw[k * 3 + 1];
        const rz = cw[k * 3 + 2];
        const depth = -(state.pos[1] + ry);
        if (depth < -slop) continue;

        const vcx = state.vel[0] + (state.angVel[1] * rz - state.angVel[2] * ry);
        const vcy = state.vel[1] + (state.angVel[2] * rx - state.angVel[0] * rz);
        const vcz = state.vel[2] + (state.angVel[0] * ry - state.angVel[1] * rx);

        const e = iter === 0 && -vcy > bounceThresh ? restitution : 0.0;
        const bVel = (baumgarte / dt) * Math.max(0, depth - slop);
        if (vcy >= 0 && bVel === 0) continue;
        const vnGoal = -e * vcy + bVel;

        // rxN = r x (0, 1, 0) = (-rz, 0, rx)
        const ax = invI[0] * -rz + invI[6] * rx;
        const az = invI[2] * -rz + invI[8] * rx;
        const invMassN = invM + (az * rx - ax * rz);
        const jn = Math.max(0, (vnGoal - vcy) / invMassN);
        if (jn <= 0) continue;

        const tanSpeed = Math.hypot(vcx, vcz);
        let jtx = 0;
        let jtz = 0;
        if (tanSpeed > 1e-5) {
          const tx = vcx / tanSpeed;
          const tz = vcz / tanSpeed;
          // rxT = r x t = (ry*tz, rz*tx - rx*tz, -ry*tx)
          const rxTx = ry * tz;
          const rxTy = rz * tx - rx * tz;
          const rxTz = -ry * tx;
          const bx = invI[0] * rxTx + invI[3] * rxTy + invI[6] * rxTz;
          const by = invI[1] * rxTx + invI[4] * rxTy + invI[7] * rxTz;
          const bz = invI[2] * rxTx + invI[5] * rxTy + invI[8] * rxTz;
          const invMassT = invM + (by * rz - bz * ry) * tx + (bx * ry - by * rx) * tz;
          const jt = clamp(-tanSpeed / invMassT, -mu * jn, mu * jn);
          jtx = jt * tx;
          jtz = jt * tz;
        }

        state.vel[0] += jtx * invM;
        state.vel[1] += jn * invM;
        state.vel[2] += jtz * invM;

        const tauX = ry * jtz - rz * jn;
        const tauY = rz * jtx - rx * jtz;
        const tauZ = rx * jn - ry * jtx;
        state.angVel[0] += invI[0] * tauX + invI[3] * tauY + invI[6] * tauZ;
        state.angVel[1] += invI[1] * tauX + invI[4] * tauY + invI[7] * tauZ;
        state.angVel[2] += invI[2] * tauX + invI[5] * tauY + invI[8] * tauZ;
      }
    }

    // Contact-only energy damping for natural wobble-and-settle (no quaternion slerp snap)
    const rotDamp = Math.exp(-(cfg.contactAngularDamping ?? 7.5) * dt);
    state.angVel[0] *= rotDamp;
    state.angVel[1] *= rotDamp;
    state.angVel[2] *= rotDamp;

    const slideDamp = Math.exp(-(cfg.slideDamping ?? 9.5) * dt);
    state.vel[0] *= slideDamp;
    state.vel[2] *= slideDamp;

    // Non-penetration clamp so no corner visually dips below y = 0
    let postLowY = Infinity;
    for (let k = 0; k < 8; k++) {
      const yk = state.pos[1] + cw[k * 3 + 1];
      if (yk < postLowY) postLowY = yk;
    }
    if (postLowY < 0) {
      state.pos[1] -= postLowY;
      postLowY = 0;
    }
    state.minCornerY = postLowY;
  } else {
    if (lowY > 0.015) {
      state.airborne = true;
    }
    state.minCornerY = lowY;
  }

  // Sleep hysteresis once resting stably on ground face
  if (!state.airborne) {
    const linSpeed = Math.hypot(state.vel[0], state.vel[1], state.vel[2]);
    const angSpeed = Math.hypot(state.angVel[0], state.angVel[1], state.angVel[2]);
    if (linSpeed < cfg.sleepLinearSpeed && angSpeed < cfg.sleepAngularSpeed) {
      state.quietTimer += dt;
      if (state.quietTimer >= cfg.sleepDuration) {
        state.sleeping = true;
        state.sleepTime = state.time;
        vec3.set(state.vel, 0, 0, 0);
        vec3.set(state.angVel, 0, 0, 0);
      }
    } else {
      state.quietTimer = 0;
    }
  } else {
    state.quietTimer = 0;
  }
}

export function createParcelPoseBuffer() {
  return createParcelSnapshot();
}

export function sampleParcelPose(state, alpha, outPose) {
  const a = state.prevSnap;
  const b = state.currSnap;
  const t = clamp(alpha, 0, 1);
  outPose.time = lerp(a.time, b.time, t);
  outPose.released = b.released;
  outPose.sleeping = b.sleeping;
  vec3.lerp(outPose.pos, a.pos, b.pos, t);
  quat.slerp(outPose.rot, a.rot, b.rot, t);
  return outPose;
}

export function writeParcelMatrix(pose, outMat) {
  mat4.fromQuatTranslationScale(outMat, pose.rot, pose.pos, pose.scale || SCRATCH.scale);
  return outMat;
}

export function simulateParcelTo(
  targetTime,
  dt = 1 / 240,
  timeline = TIMELINE,
  config = TRUCK_CONFIG,
) {
  const vehicle = createVehicleState(config);
  const vPose = createVehiclePoseBuffer();
  const parcel = createParcelState(config);
  const steps = Math.max(0, Math.round(targetTime / dt));
  for (let i = 0; i < steps; i++) {
    stepVehicle(vehicle, dt, config);
    sampleVehiclePose(vehicle, 1, vPose);
    stepParcel(parcel, dt, vPose, timeline, config);
  }
  return parcel;
}
