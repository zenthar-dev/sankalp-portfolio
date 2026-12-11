import test from 'node:test';
import assert from 'node:assert/strict';

import { Clock, SIM_STEP } from '../src/core/clock.js';
import { buildTruckGeometryData } from '../src/geo/truck.js';
import { TRUCK_SPEC } from '../src/geo/truck-spec.js';
import { createVehicleConfig, TRUCK_CONFIG, VEHICLE_PRESETS } from '../src/sim/truck-config.js';
import {
  bumpHeight,
  createTruckRenderTransforms,
  createVehiclePoseBuffer,
  createVehicleState,
  rearHitTime,
  sampleVehiclePose,
  simulateVehicleTo,
  stepVehicle,
  writeTruckTransforms,
} from '../src/sim/vehicle.js';

function assertFiniteMatrix(mat, label) {
  for (let i = 0; i < mat.length; i++) {
    assert.ok(Number.isFinite(mat[i]), `${label}[${i}] is non-finite: ${mat[i]}`);
  }
}

test('Front axle hits x = 0 at t = 3.2 s and rear hit time is derived cleanly', () => {
  const simAtFrontHit = simulateVehicleTo(3.2);
  const frontWorldX = simAtFrontHit.centerX + TRUCK_SPEC.axles.frontX;
  assert.ok(Math.abs(frontWorldX) < 1e-6, `frontWorldX=${frontWorldX}`);

  const expectedRearHit = 3.2 + TRUCK_SPEC.axles.wheelbase / 19.0;
  assert.ok(Math.abs(rearHitTime() - expectedRearHit) < 1e-12);

  // Verify bump profile symmetry & center peak H * heightScale
  const expectedPeak = TRUCK_CONFIG.bump.height * TRUCK_CONFIG.bump.heightScale;
  assert.ok(Math.abs(bumpHeight(0) - expectedPeak) < 1e-12);
  assert.equal(bumpHeight(-0.6), 0);
  assert.equal(bumpHeight(0.6), 0);
});

test('Wheels take off on the downslope and body settles within 1 cm 0.8 s after landing', () => {
  const simAfterBump = simulateVehicleTo(4.2);
  assert.ok(simAfterBump.frontAxle.takeoffX !== null && simAfterBump.frontAxle.takeoffX > 0);
  assert.ok(simAfterBump.rearAxle.takeoffX !== null && simAfterBump.rearAxle.takeoffX > 0);
  assert.ok(simAfterBump.frontAxle.maxAirLift > 0.25);
  assert.ok(simAfterBump.rearAxle.maxAirLift > 0.25);
  assert.ok(simAfterBump.frontAxle.landTime !== null && simAfterBump.rearAxle.landTime !== null);

  const settleTime = Math.max(simAfterBump.frontAxle.landTime, simAfterBump.rearAxle.landTime) + 0.8;
  const simSettled = simulateVehicleTo(settleTime);
  assert.ok(
    Math.abs(simSettled.bodyHeave) < 0.01,
    `Body heave ${simSettled.bodyHeave} exceeded 1 cm 0.8 s after landing`,
  );
  assert.ok(
    Math.abs(simSettled.bodyPitch * TRUCK_SPEC.axles.frontX) < 0.01,
    `Body pitch heave ${simSettled.bodyPitch * TRUCK_SPEC.axles.frontX} exceeded 1 cm`,
  );
});

test('Vehicle simulation is deterministic within 1e-6 across 60, 120, and 144 Hz clocks', () => {
  // Exact shared timestamps (0.25 s intervals align to exact integer frame counts for 60, 120, 144, and 240 Hz).
  const checkTimes = [2.5, 3.25, 3.5, 4.0, 4.5, 5.0];
  const rates = [60, 120, 144];
  const baselines = new Map();

  for (const hz of rates) {
    const clock = new Clock();
    const sim = createVehicleState();
    const pose = createVehiclePoseBuffer();
    const dtMs = 1000 / hz;
    let nowMs = 1000;
    clock.advance(nowMs, (dt) => stepVehicle(sim, dt));

    for (let f = 1; f <= Math.round(5.0 * hz); f++) {
      nowMs = 1000 + f * dtMs;
      const alpha = clock.advance(nowMs, (dt) => stepVehicle(sim, dt));
      const t = f / hz;

      for (const ct of checkTimes) {
        if (Math.abs(t - ct) < 1e-9) {
          sampleVehiclePose(sim, alpha, pose);
          const snapshot = {
            centerX: pose.centerX,
            frontY: pose.frontAxleY,
            rearY: pose.rearAxleY,
            heave: pose.bodyHeave,
            pitch: pose.bodyPitch,
            cabPitch: pose.cabPitch,
            charmZ: pose.charmAngleZ,
          };
          if (hz === 60) {
            baselines.set(ct, snapshot);
          } else {
            const ref = baselines.get(ct);
            for (const key of Object.keys(ref)) {
              assert.ok(
                Math.abs(snapshot[key] - ref[key]) < 1e-6,
                `Determinism mismatch at ${hz}Hz t=${ct} ${key}: ${snapshot[key]} vs ${ref[key]}`,
              );
            }
          }
        }
      }
    }
  }
});

test('Vehicle simulation and writeTruckTransforms produce zero NaNs', () => {
  const data = buildTruckGeometryData();
  const fakeTruck = {
    wheelTransforms: data.wheelTransforms,
    buffers: {
      mirrorMatrices: new Float32Array(2 * 16),
      wheelMatrices: new Float32Array(6 * 16),
      leafSpringMatrices: new Float32Array(4 * 16),
      mudflapMatrices: new Float32Array(4 * 16),
      chainMatrices: new Float32Array(12 * 16),
      parcelBaseMatrices: new Float32Array(6 * 16),
    },
  };
  const transforms = createTruckRenderTransforms();
  const pose = createVehiclePoseBuffer();
  const sim = createVehicleState();

  for (let i = 0; i < Math.round(5.2 / SIM_STEP); i++) {
    stepVehicle(sim, SIM_STEP);
    if (i % 48 === 0) {
      sampleVehiclePose(sim, 0.5, pose);
      writeTruckTransforms(pose, fakeTruck, transforms);
      assertFiniteMatrix(transforms.bodyMat, 'bodyMat');
      assertFiniteMatrix(transforms.cabMat, 'cabMat');
      assertFiniteMatrix(transforms.charmMat, 'charmMat');
      assertFiniteMatrix(fakeTruck.buffers.wheelMatrices, 'wheelMatrices');
      assertFiniteMatrix(fakeTruck.buffers.chainMatrices, 'chainMatrices');
    }
  }
});

test('Asymmetric compression/rebound damping settles SUV/sedan/offroad within 1-2 cycles across speeds', () => {
  for (const name of ['sedan', 'suv', 'offroad']) {
    const preset = VEHICLE_PRESETS[name];
    assert.ok(preset.reboundDamping > preset.compressionDamping * 1.8, `${name} rebound > compression`);

    for (const speed of [10, 15, 22]) {
      const cfg = createVehicleConfig(name, {
        travel: { speed },
        bump: { height: 0.12, heightScale: 1.0 },
      });
      const sim = createVehicleState(cfg);
      let maxHeave = 0;
      let zeroCrossings = 0;
      let prevSign = 0;

      for (let i = 0; i < Math.round(5.0 / SIM_STEP); i++) {
        stepVehicle(sim, SIM_STEP, cfg);
        assert.ok(Number.isFinite(sim.bodyHeave) && Number.isFinite(sim.bodyPitch));
        maxHeave = Math.max(maxHeave, Math.abs(sim.bodyHeave));
        if (sim.time > cfg.travel.frontHitTime) {
          const sign = Math.abs(sim.bodyHeave) > 0.005 ? Math.sign(sim.bodyHeave) : 0;
          if (sign !== 0 && sign !== prevSign) {
            if (prevSign !== 0) zeroCrossings += 1;
            prevSign = sign;
          }
        }
      }

      // Bounded response (< bump height), <= 3 half-cycles (~1.5 full oscillations), settled < 5 mm by t = 5.0 s
      assert.ok(maxHeave < 0.12, `${name} @ ${speed}m/s peak heave ${maxHeave} exceeded bump height`);
      assert.ok(zeroCrossings <= 4, `${name} @ ${speed}m/s excessive oscillation half-cycles: ${zeroCrossings}`);
      assert.ok(Math.abs(sim.bodyHeave) < 0.005, `${name} @ ${speed}m/s did not settle (${sim.bodyHeave})`);
    }
  }
});

test('P6: jump readability meets airborne duration, pitch >= 5 deg, and >= 0.30 m front lift targets', () => {
  const sim = createVehicleState();
  let frontAirTime = 0;
  let rearAirTime = 0;
  let peakPitchRad = 0;

  for (let i = 0; i < Math.round(7.5 / SIM_STEP); i++) {
    stepVehicle(sim, SIM_STEP);
    if (!sim.frontAxle.grounded) frontAirTime += SIM_STEP;
    if (!sim.rearAxle.grounded) rearAirTime += SIM_STEP;
    if (sim.bodyPitch > peakPitchRad) peakPitchRad = sim.bodyPitch;
  }

  const peakPitchDeg = (peakPitchRad * 180) / Math.PI;
  assert.ok(frontAirTime >= 0.15, `Front airborne duration ${frontAirTime} s < 0.15 s`);
  assert.ok(rearAirTime >= 0.12, `Rear airborne duration ${rearAirTime} s < 0.12 s`);
  assert.ok(peakPitchDeg >= 5.0, `Peak body pitch ${peakPitchDeg} deg < 5.0 deg`);
  assert.ok(
    sim.frontAxle.maxAirLift >= 0.3,
    `Peak front axle lift ${sim.frontAxle.maxAirLift} m < 0.30 m`,
  );
});

test('P4: front-axle hit and rear-axle hit produce two distinct jump beats ~0.22 s apart', () => {
  const sim = createVehicleState();
  let frontTakeoffTime = null;
  let rearTakeoffTime = null;
  let maxNoseUpRad = 0;
  let minNoseDownAfterRearRad = 0;

  for (let i = 0; i < Math.round(5.0 / SIM_STEP); i++) {
    stepVehicle(sim, SIM_STEP);
    if (sim.frontAxle.justTookOff && frontTakeoffTime === null) frontTakeoffTime = sim.time;
    if (sim.rearAxle.justTookOff && rearTakeoffTime === null) rearTakeoffTime = sim.time;
    if (sim.bodyPitch > maxNoseUpRad) maxNoseUpRad = sim.bodyPitch;
    if (rearTakeoffTime !== null && sim.bodyPitch < minNoseDownAfterRearRad) {
      minNoseDownAfterRearRad = sim.bodyPitch;
    }
  }

  assert.ok(frontTakeoffTime !== null && rearTakeoffTime !== null);
  const gap = rearTakeoffTime - frontTakeoffTime;
  assert.ok(Math.abs(gap - 4.2 / 19.0) < 0.02, `Two-beat spacing ${gap} s drifted from ~0.221 s`);
  assert.ok(maxNoseUpRad * (180 / Math.PI) >= 5.0, 'First beat nose-up pitch < 5 deg');
  assert.ok(minNoseDownAfterRearRad * (180 / Math.PI) <= -3.0, 'Second beat rear dip missing');
});
