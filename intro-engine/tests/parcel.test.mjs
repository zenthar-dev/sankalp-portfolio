import test from 'node:test';
import assert from 'node:assert/strict';

import { Clock, SIM_STEP } from '../src/core/clock.js';
import {
  createParcelPoseBuffer,
  createParcelState,
  sampleParcelPose,
  simulateParcelTo,
  stepParcel,
  writeParcelMatrix,
} from '../src/sim/parcel-physics.js';
import { TRUCK_CONFIG } from '../src/sim/truck-config.js';
import {
  createVehiclePoseBuffer,
  createVehicleState,
  sampleVehiclePose,
  stepVehicle,
} from '../src/sim/vehicle.js';
import { TIMELINE } from '../src/timeline/timeline.js';

test('Hero parcel first contact is within 1 cm of target XZ on y=0, never penetrates ground, bounces 2-3 times, and sleeps flat', () => {
  const dt = 1 / 240;
  const vehicle = createVehicleState();
  const vPose = createVehiclePoseBuffer();
  const parcel = createParcelState();

  let lowestEverY = Infinity;
  for (let i = 0; i < Math.round(TIMELINE.duration / dt); i++) {
    stepVehicle(vehicle, dt);
    sampleVehiclePose(vehicle, 1, vPose);
    stepParcel(parcel, dt, vPose, TIMELINE, TRUCK_CONFIG);
    if (parcel.minCornerY < lowestEverY) lowestEverY = parcel.minCornerY;
  }

  assert.equal(parcel.released, true);
  assert.equal(parcel.hasContacted, true);
  assert.ok(parcel.firstContactTime !== null);
  assert.ok(lowestEverY >= -1e-4, `Corner sank below ground: minCornerY=${lowestEverY}`);

  const [tx, ty, tz] = TRUCK_CONFIG.parcel.target;
  const xzDistToTarget = Math.hypot(parcel.firstContactPos[0] - tx, parcel.firstContactPos[2] - tz);
  assert.ok(
    xzDistToTarget < 0.01,
    `First contact XZ (${parcel.firstContactPos[0]}, ${parcel.firstContactPos[2]}) drifted ${xzDistToTarget} m from target`,
  );
  assert.ok(
    parcel.firstContactMinCornerY <= 0.005,
    `Expected bottom corner touching y=0 at first contact, got ${parcel.firstContactMinCornerY}`,
  );

  assert.ok(
    parcel.bounceCount >= 2 && parcel.bounceCount <= 3,
    `Expected 2-3 bounces, got ${parcel.bounceCount}`,
  );
  assert.equal(parcel.sleeping, true);
  assert.ok(parcel.sleepTime < TIMELINE.duration);
  assert.ok(Math.abs(parcel.pos[1] - ty) < 0.01, `Final sleep Y=${parcel.pos[1]} not resting flat on ${ty}`);

  const pose = createParcelPoseBuffer();
  sampleParcelPose(parcel, 1, pose);
  const outMat = new Float32Array(16);
  writeParcelMatrix(pose, outMat);
  for (let i = 0; i < 16; i++) {
    assert.ok(Number.isFinite(outMat[i]));
  }
});

test('Hero parcel simulation is identical across multiple runs and 60/120/144 Hz clocks', () => {
  const runA = simulateParcelTo(6.0);
  const runB = simulateParcelTo(6.0);
  for (let i = 0; i < 3; i++) {
    assert.equal(runA.pos[i], runB.pos[i]);
    assert.equal(runA.firstContactPos[i], runB.firstContactPos[i]);
  }
  assert.equal(runA.bounceCount, runB.bounceCount);

  const rates = [60, 120, 144];
  let refPos = null;
  for (const hz of rates) {
    const clock = new Clock();
    const vehicle = createVehicleState();
    const vPose = createVehiclePoseBuffer();
    const parcel = createParcelState();
    const pPose = createParcelPoseBuffer();
    const dtMs = 1000 / hz;
    let nowMs = 1000;
    let alpha = clock.advance(nowMs, (dt) => {
      stepVehicle(vehicle, dt);
      sampleVehiclePose(vehicle, 1, vPose);
      stepParcel(parcel, dt, vPose);
    });
    for (let f = 1; f <= Math.round(4.0 * hz); f++) {
      nowMs = 1000 + f * dtMs;
      alpha = clock.advance(nowMs, (dt) => {
        stepVehicle(vehicle, dt);
        sampleVehiclePose(vehicle, 1, vPose);
        stepParcel(parcel, dt, vPose);
      });
    }
    sampleParcelPose(parcel, alpha, pPose);
    if (!refPos) {
      refPos = Array.from(pPose.pos);
    } else {
      for (let i = 0; i < 3; i++) {
        assert.ok(
          Math.abs(pPose.pos[i] - refPos[i]) < 1e-6,
          `Parcel pos[${i}] at ${hz}Hz: ${pPose.pos[i]} vs ${refPos[i]}`,
        );
      }
    }
  }
});

test('P1 & P3: hero parcel impacts around 4.25 s, completes 2-3 bounces in Shot L, and tumbles 1.5-2.5 turns', () => {
  const dt = 1 / 240;
  const vehicle = createVehicleState();
  const vPose = createVehiclePoseBuffer();
  const parcel = createParcelState();

  let totalRotRad = 0;
  let prevBounces = 0;
  let lastBounceTime = 0;

  for (let i = 0; i < Math.round(TIMELINE.duration / dt); i++) {
    stepVehicle(vehicle, dt);
    sampleVehiclePose(vehicle, 1, vPose);
    stepParcel(parcel, dt, vPose, TIMELINE, TRUCK_CONFIG);

    if (parcel.released && !parcel.hasContacted) {
      totalRotRad += Math.hypot(parcel.angVel[0], parcel.angVel[1], parcel.angVel[2]) * dt;
    }
    if (parcel.bounceCount > prevBounces) {
      prevBounces = parcel.bounceCount;
      lastBounceTime = parcel.time;
    }
  }

  const rotations = totalRotRad / (Math.PI * 2);
  assert.ok(
    parcel.firstContactTime >= 4.2 && parcel.firstContactTime <= 4.32,
    `Expected first impact near 4.25 s, got ${parcel.firstContactTime}`,
  );
  assert.ok(
    lastBounceTime <= 5.2,
    `Expected all bounces inside Shot L (<= 5.2 s), last bounce at ${lastBounceTime}`,
  );
  assert.ok(
    rotations >= 1.5 && rotations <= 2.5,
    `Hero parcel flight rotations ${rotations} outside [1.5, 2.5]`,
  );
});
