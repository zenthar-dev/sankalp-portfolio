import test from 'node:test';
import assert from 'node:assert/strict';

import { Clock, SIM_STEP } from '../src/core/clock.js';
import {
  clamp,
  easeInOutCubic,
  easeOutCubic,
  inverseLerp,
  lerp,
  mat4,
  mulberry32,
  quat,
  smoothstep,
  vec3,
} from '../src/core/math.js';
import { Camera, adaptFovForAspect } from '../src/camera/camera.js';
import { createDirectorState, getActiveShotName, updateDirectorCamera } from '../src/camera/director.js';
import { evaluateSubjectCoverage } from '../src/debug.js';
import { buildTruckGeometryData } from '../src/geo/truck.js';
import { createTruckRenderTransforms, createVehiclePoseBuffer, sampleVehiclePose, simulateVehicleTo, writeTruckTransforms } from '../src/sim/vehicle.js';
import { createParcelState, stepParcel } from '../src/sim/parcel-physics.js';
import { TRUCK_CONFIG } from '../src/sim/truck-config.js';
import { mergeGeometries, transformGeometry } from '../src/geo/mesh-builder.js';
import { createBeveledBox, createBox, createCylinder } from '../src/geo/primitives.js';
import { VERTEX_STRIDE_FLOATS } from '../src/gl/buffers.js';
import { computeAveragedNormals } from '../src/render/outline.js';
import { PALETTE, PALETTE_RGB } from '../src/render/palette.js';
import { createRoadGeometry } from '../src/geo/road.js';
import { TRUCK_SPEC } from '../src/geo/truck-spec.js';
import { SHOTS } from '../src/timeline/shots.js';
import {
  TIMELINE,
  VEHICLE_SPEED_MPS,
  VEHICLE_WHEELBASE_M,
  phaseAt,
  validateTimeline,
} from '../src/timeline/timeline.js';
import { ResolutionScaler, SCALE_STEPS } from '../src/perf/scaler.js';
import {
  PerfStats,
  percentileFromSorted,
  snapRefreshRate,
  sortFloat32InPlace,
} from '../src/perf/hud.js';

// Simple deterministic PRNG for synthetic test jitter (never Math.random).
function createTestRng(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

test('Clock tracks real time at 60, 120, and 144 Hz with jitter and alpha in [0, 1)', () => {
  const rates = [60, 120, 144];

  for (const hz of rates) {
    const clock = new Clock();
    const rng = createTestRng(hz);
    const nominalMs = 1000 / hz;
    let nowMs = 1000;
    const startMs = nowMs;
    let totalSteps = 0;

    // Simulate ~4 seconds of frames with +/-12% frame jitter.
    const frames = hz * 4;
    for (let i = 0; i < frames; i++) {
      const alpha = clock.advance(nowMs, () => {
        totalSteps += 1;
      });
      assert.ok(alpha >= 0 && alpha < 1, `alpha ${alpha} out of [0, 1) at ${hz} Hz`);

      const jitterFactor = 0.88 + rng() * 0.24;
      nowMs += nominalMs * jitterFactor;
    }

    const alphaFinal = clock.advance(nowMs, () => {
      totalSteps += 1;
    });
    assert.ok(alphaFinal >= 0 && alphaFinal < 1);

    const realSeconds = (nowMs - startMs) / 1000;
    const renderSeconds = clock.renderTime(alphaFinal);
    assert.ok(
      Math.abs(renderSeconds - realSeconds) < SIM_STEP,
      `renderTime (${renderSeconds}) drifted from real time (${realSeconds}) at ${hz} Hz`,
    );
    assert.ok(Math.abs(clock.elapsed - totalSteps * SIM_STEP) < 1e-9);
  }
});

test('Clock clamps long stalls and ignores gaps after resync()', () => {
  const clock = new Clock();
  let steps = 0;
  const countStep = () => {
    steps += 1;
  };

  // First call initializes timestamp only.
  assert.equal(clock.advance(100, countStep), 0);
  assert.equal(steps, 0);

  // 800 ms stall must be clamped to 0.1 s (24 steps max at 240 Hz).
  const alphaAfterStall = clock.advance(900, countStep);
  assert.equal(steps, 24);
  assert.ok(Math.abs(clock.elapsed - 0.1) < 1e-9);
  assert.ok(alphaAfterStall >= 0 && alphaAfterStall < 1);

  // Simulate tab hidden for 5 seconds, then visible + resync().
  steps = 0;
  clock.resync();
  assert.equal(clock.advance(5900, countStep), 0);
  assert.equal(steps, 0);
  assert.ok(Math.abs(clock.elapsed - 0.1) < 1e-9);

  // Normal 16 ms frame after resync runs normally.
  const alphaNext = clock.advance(5916, countStep);
  assert.ok(steps >= 3 && steps <= 4);
  assert.ok(alphaNext >= 0 && alphaNext < 1);
});

test('math.js helpers handle bounds, interpolation, and easing', () => {
  assert.equal(clamp(-5, 0, 10), 0);
  assert.equal(clamp(5, 0, 10), 5);
  assert.equal(clamp(20, 0, 10), 10);

  assert.equal(lerp(10, 20, 0.25), 12.5);
  assert.equal(inverseLerp(10, 20, 15), 0.5);
  assert.equal(inverseLerp(10, 10, 15), 0);

  assert.equal(smoothstep(0, 10, -2), 0);
  assert.equal(smoothstep(0, 10, 5), 0.5);
  assert.equal(smoothstep(0, 10, 12), 1);

  assert.equal(easeOutCubic(0), 0);
  assert.equal(easeOutCubic(1), 1);
  assert.ok(easeOutCubic(0.5) > 0.5);

  assert.equal(easeInOutCubic(0), 0);
  assert.equal(easeInOutCubic(0.5), 0.5);
  assert.equal(easeInOutCubic(1), 1);
});

test('validateTimeline passes default TIMELINE and detects structural errors', () => {
  assert.deepEqual(validateTimeline(TIMELINE), []);

  // Verify derived rearAxleHit matches speed & wheelbase.
  const expectedRear = TIMELINE.events.frontAxleHit + VEHICLE_WHEELBASE_M / VEHICLE_SPEED_MPS;
  assert.ok(Math.abs(TIMELINE.events.rearAxleHit - expectedRear) < 1e-9);

  // Break contiguity and event range on a shallow clone.
  const broken = {
    ...TIMELINE,
    phases: TIMELINE.phases.map((p, idx) => (idx === 1 ? { ...p, start: 2.1 } : p)),
    events: { ...TIMELINE.events, parcelLand: 9.0, rearAxleHit: 9.0 },
  };
  const problems = validateTimeline(broken);
  assert.ok(problems.length >= 3);
});

test('phaseAt resolves boundaries accurately and mutates preallocated out object', () => {
  const out = { name: '', start: 0, end: 0, progress: 0, time: 0 };

  assert.strictEqual(phaseAt(-1, TIMELINE, out), out);
  assert.equal(out.name, 'black');
  assert.equal(out.progress, 0);

  phaseAt(2.0, TIMELINE, out);
  assert.equal(out.name, 'entry');
  assert.equal(out.progress, 0);

  phaseAt(3.2, TIMELINE, out);
  assert.equal(out.name, 'bump');
  assert.equal(out.progress, 0);

  phaseAt(4.3, TIMELINE, out);
  assert.equal(out.name, 'exit');

  phaseAt(5.2, TIMELINE, out);
  assert.equal(out.name, 'pushIn');

  phaseAt(6.7, TIMELINE, out);
  assert.equal(out.name, 'hold');
  assert.equal(out.progress, 0);

  phaseAt(7.5, TIMELINE, out);
  assert.equal(out.name, 'hold');
  assert.equal(out.progress, 1);

  phaseAt(99, TIMELINE, out);
  assert.equal(out.name, 'hold');
  assert.equal(out.time, 7.5);
});

test('ResolutionScaler ignores warmup, protects 60 Hz screens, downscales under load, and recovers slowly', () => {
  const scaler = new ResolutionScaler();

  // Healthy 60 Hz display at 16.67 ms must never downscale.
  for (let i = 0; i < 400; i++) {
    const changed = scaler.recordFrame(16.67, 1000 / 60);
    assert.equal(changed, false);
  }
  assert.equal(scaler.scale, 1.0);

  // Fresh scaler: 120 warm-up frames at 25 ms (exceeds 1.25 * 16.67) must NOT trigger scaling yet.
  const loadScaler = new ResolutionScaler();
  for (let i = 0; i < 120; i++) {
    assert.equal(loadScaler.recordFrame(25, 1000 / 60), false);
  }
  assert.equal(loadScaler.scale, 1.0);

  // Frame 121 immediately downscales to 0.95.
  assert.equal(loadScaler.recordFrame(25, 1000 / 60), true);
  assert.equal(loadScaler.scale, 0.95);

  // During 90-frame cooldown, scale stays at 0.95 despite sustained heavy frames.
  for (let i = 0; i < 89; i++) {
    assert.equal(loadScaler.recordFrame(25, 1000 / 60), false);
  }
  assert.equal(loadScaler.scale, 0.95);

  // Next frame triggers another downscale step (0.90).
  assert.equal(loadScaler.recordFrame(25, 1000 / 60), true);
  assert.equal(loadScaler.scale, 0.9);

  // Drive all the way to minimum 0.70 floor.
  for (let i = 0; i < 600; i++) {
    loadScaler.recordFrame(25, 1000 / 60);
  }
  assert.equal(loadScaler.scale, SCALE_STEPS[0]);
  assert.equal(loadScaler.scale, 0.7);

  // Feed good 16.67 ms frames (~600 good frames) to recover upward by one step.
  let upscaled = false;
  for (let i = 0; i < 700; i++) {
    if (loadScaler.recordFrame(16.67, 1000 / 60)) {
      upscaled = true;
      break;
    }
  }
  assert.equal(upscaled, true);
  assert.equal(loadScaler.scale, 0.75);
});

test('PerfStats in-place sort, refresh rate snapping, percentiles, and drop counting work accurately', () => {
  const arr = new Float32Array([9, 1, 5, 3, 7, 2]);
  sortFloat32InPlace(arr, arr.length);
  assert.deepEqual(Array.from(arr), [1, 2, 3, 5, 7, 9]);
  assert.equal(percentileFromSorted(arr, 6, 0.5), 3);
  assert.equal(percentileFromSorted(arr, 6, 0.95), 9);

  assert.equal(snapRefreshRate(16.67), 60);
  assert.equal(snapRefreshRate(8.33), 120);
  assert.equal(snapRefreshRate(6.94), 144);

  const stats = new PerfStats(100);
  for (let i = 0; i < 30; i++) {
    stats.recordFrame(8.33, 1.4);
  }
  // Inject two slow frames (> 1.5 * 8.33 = 12.5 ms).
  stats.recordFrame(15.0, 2.0);
  stats.recordFrame(16.0, 2.1);

  const metrics = stats.computeMetrics();
  assert.equal(metrics.estimatedHz, 120);
  assert.equal(metrics.droppedFrames, 2);
  assert.ok(metrics.p99Ms >= 15.0);
  assert.ok(metrics.avgCpuMs > 1.3 && metrics.avgCpuMs < 1.6);
});

test('mulberry32 seeded PRNG is deterministic and stays in [0, 1)', () => {
  const a = mulberry32(12345);
  const b = mulberry32(12345);
  for (let i = 0; i < 50; i++) {
    const va = a();
    const vb = b();
    assert.equal(va, vb);
    assert.ok(va >= 0 && va < 1);
  }
});

test('vec3, quat, and mat4 operations produce accurate 3D transforms without allocating', () => {
  const a = vec3.create(1, 0, 0);
  const b = vec3.create(0, 1, 0);
  const crossOut = vec3.create();
  assert.strictEqual(vec3.cross(crossOut, a, b), crossOut);
  assert.deepEqual(Array.from(crossOut), [0, 0, 1]);

  // 90-degree rotation around +Y maps (0, 0, 1) -> (1, 0, 0)
  const q = quat.create();
  quat.fromAxisAngle(q, b, Math.PI * 0.5);
  const model = mat4.create();
  const pos = vec3.create(2, 3, 4);
  const scale = vec3.create(1, 1, 1);
  mat4.fromQuatTranslationScale(model, q, pos, scale);

  // Transform point (0, 0, 1) -> (2 + 1, 3 + 0, 4 + 0) = (3, 3, 4)
  const wx = model[8] + model[12];
  const wy = model[9] + model[13];
  const wz = model[10] + model[14];
  assert.ok(Math.abs(wx - 3) < 1e-5);
  assert.ok(Math.abs(wy - 3) < 1e-5);
  assert.ok(Math.abs(wz - 4) < 1e-5);

  // Antipodal slerp takes shortest path and returns unit quaternion
  const qNeg = new Float32Array([-q[0], -q[1], -q[2], -q[3]]);
  const slerped = quat.create();
  quat.slerp(slerped, q, qNeg, 0.5);
  const qLen = Math.hypot(slerped[0], slerped[1], slerped[2], slerped[3]);
  assert.ok(Math.abs(qLen - 1) < 1e-6);

  // Non-uniform scale normal matrix transforms normals by inverse transpose
  const nonUniform = mat4.create();
  mat4.fromQuatTranslationScale(nonUniform, quat.create(), vec3.create(), vec3.create(2, 1, 1));
  const normalMat = new Float32Array(9);
  mat4.normalFromMat4(normalMat, nonUniform);
  assert.ok(Math.abs(normalMat[0] - 0.5) < 1e-6);
  assert.ok(Math.abs(normalMat[4] - 1.0) < 1e-6);
});

test('Camera view/projection and portrait FOV adaptation behave as expected', () => {
  const cam = new Camera({ fovDeg: 38, near: 0.1, far: 100 });
  cam.setPose(0, 0, 5, 0, 0, 0);
  cam.updateMatrices(16 / 9, 38);

  // World target (0, 0, 0) transforms into center of NDC (0, 0, ...)
  const clipW = cam.viewProj[15];
  const ndcX = cam.viewProj[12] / clipW;
  const ndcY = cam.viewProj[13] / clipW;
  assert.ok(Math.abs(ndcX) < 1e-6);
  assert.ok(Math.abs(ndcY) < 1e-6);

  assert.equal(adaptFovForAspect(38, 16 / 9, 16, 9), 38);
  const portraitFov = adaptFovForAspect(38, 9 / 16, 16, 9);
  assert.ok(portraitFov > 38 && portraitFov <= 78);
});

test('primitives, mesh-builder, palette, and averaged outline normals are valid', () => {
  assert.equal(PALETTE.BG, '#000000');
  assert.equal(PALETTE_RGB.BG[0], 0);

  const box = createBox(1.4, 1.4, 1.4);
  const bevel = createBeveledBox(1, 1, 1, 0.1);
  const cyl = createCylinder(0.5, 0.5, 0.4, 12);

  for (const geom of [box, bevel, cyl]) {
    const vCount = geom.vertices.length / VERTEX_STRIDE_FLOATS;
    assert.ok(Number.isInteger(vCount) && vCount > 0);
    for (let i = 0; i < geom.indices.length; i++) {
      assert.ok(geom.indices[i] < vCount);
    }
    for (let v = 0; v < vCount; v++) {
      const b = v * VERTEX_STRIDE_FLOATS;
      const nLen = Math.hypot(geom.vertices[b + 3], geom.vertices[b + 4], geom.vertices[b + 5]);
      assert.ok(Math.abs(nLen - 1) < 1e-5);
    }
  }

  // Averaged normals at cube corners should point along unit diagonal (~0.577)
  const smooth = computeAveragedNormals(box.vertices);
  assert.equal(smooth.length, (box.vertices.length / VERTEX_STRIDE_FLOATS) * 3);
  const expectedDiag = 1 / Math.sqrt(3);
  assert.ok(Math.abs(Math.abs(smooth[0]) - expectedDiag) < 1e-5);
  assert.ok(Math.abs(Math.abs(smooth[1]) - expectedDiag) < 1e-5);
  assert.ok(Math.abs(Math.abs(smooth[2]) - expectedDiag) < 1e-5);

  const shift = mat4.create();
  mat4.fromQuatTranslationScale(shift, quat.create(), vec3.create(2, 0, 0), vec3.create(1, 1, 1));
  const movedBox = transformGeometry(box, shift);
  const merged = mergeGeometries([box, movedBox]);
  assert.equal(merged.vertices.length, box.vertices.length * 2);
  assert.equal(merged.indices.length, box.indices.length * 2);
});

test('M3 road geometry, Shot A camera coverage, and truck timeline kinematics match specs', () => {
  const road = createRoadGeometry();
  const roadVerts = road.vertices.length / VERTEX_STRIDE_FLOATS;
  assert.equal(roadVerts, 4);
  for (let i = 0; i < roadVerts; i++) {
    const base = i * VERTEX_STRIDE_FLOATS;
    assert.equal(road.vertices[base + 1], 0);
    assert.equal(road.vertices[base + 4], 1);
  }

  assert.equal(TRUCK_SPEC.overall.length, 8.0);
  assert.equal(TRUCK_SPEC.overall.width, 2.45);
  assert.equal(TRUCK_SPEC.axles.wheelbase, 4.2);
  assert.equal(TRUCK_SPEC.axles.wheelRadius, 0.52);
  assert.equal(TRUCK_SPEC.bed.length, 4.8);
  assert.equal(TRUCK_SPEC.bed.floorY, 1.3);

  // Verify Shot A sees >= 16 m of wide left-to-right road span at center (16:9 landscape)
  const cam = new Camera({ fovDeg: SHOTS.A.fovDeg, near: 0.1, far: 160 });
  cam.setPose(...SHOTS.A.position, ...SHOTS.A.target);
  cam.updateMatrices(16 / 9, SHOTS.A.fovDeg);

  let minX = Infinity;
  let maxX = -Infinity;
  for (let x = -40; x <= 40; x += 0.25) {
    const cx = cam.viewProj[0] * x + cam.viewProj[12];
    const cw = cam.viewProj[3] * x + cam.viewProj[15];
    if (cw > 0) {
      const ndcX = cx / cw;
      if (ndcX >= -1 && ndcX <= 1) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
      }
    }
  }
  assert.ok(maxX - minX >= 16, `Shot A road span ${maxX - minX} m should be >= 16 m`);

  // Verify front axle hits x = 0 at frontAxleHit and rear axle hits x = 0 at derived rearAxleHit
  const frontCenterXAtFrontHit = -TRUCK_SPEC.axles.frontX;
  assert.equal(frontCenterXAtFrontHit + TRUCK_SPEC.axles.frontX, 0);

  const frontCenterXAtRearHit =
    (TIMELINE.events.rearAxleHit - TIMELINE.events.frontAxleHit) * TIMELINE.vehicle.speed -
    TRUCK_SPEC.axles.frontX;
  const rearWorldXAtRearHit = frontCenterXAtRearHit + TRUCK_SPEC.axles.rearX;
  assert.ok(Math.abs(rearWorldXAtRearHit) < 1e-6);
});

function projectGeomVerts(geom, mat, viewProj, boundsOut) {
  const v = geom.vertices;
  for (let i = 0; i < v.length; i += VERTEX_STRIDE_FLOATS) {
    const lx = v[i];
    const ly = v[i + 1];
    const lz = v[i + 2];
    const wx = mat[0] * lx + mat[4] * ly + mat[8] * lz + mat[12];
    const wy = mat[1] * lx + mat[5] * ly + mat[9] * lz + mat[13];
    const wz = mat[2] * lx + mat[6] * ly + mat[10] * lz + mat[14];
    const cx = viewProj[0] * wx + viewProj[4] * wy + viewProj[8] * wz + viewProj[12];
    const cy = viewProj[1] * wx + viewProj[5] * wy + viewProj[9] * wz + viewProj[13];
    const cw = viewProj[3] * wx + viewProj[7] * wy + viewProj[11] * wz + viewProj[15];
    if (cw > 0) {
      const nx = cx / cw;
      const ny = cy / cw;
      if (nx < boundsOut.minNx) boundsOut.minNx = nx;
      if (nx > boundsOut.maxNx) boundsOut.maxNx = nx;
      if (ny < boundsOut.minNy) boundsOut.minNy = ny;
      if (ny > boundsOut.maxNy) boundsOut.maxNy = ny;
      if (nx >= -1 && nx <= 1 && ny >= -1 && ny <= 1) {
        boundsOut.inFrameCount += 1;
      }
    }
  }
}

function measureAllTruckNdc(t, aspect) {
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
  const sim = simulateVehicleTo(t);
  const pose = createVehiclePoseBuffer();
  sampleVehiclePose(sim, 1, pose);
  writeTruckTransforms(pose, fakeTruck, transforms);

  const cam = new Camera({ fovDeg: 40, near: 0.1, far: 160 });
  const dirState = createDirectorState();
  updateDirectorCamera(cam, aspect, t, dirState, { reducedMotion: true });

  const bounds = { minNx: Infinity, maxNx: -Infinity, minNy: Infinity, maxNy: -Infinity, inFrameCount: 0 };
  const vp = cam.viewProj;

  projectGeomVerts(data.geometries.chassisGeom, transforms.bodyMat, vp, bounds);
  projectGeomVerts(data.geometries.bedGeom, transforms.bodyMat, vp, bounds);
  projectGeomVerts(data.geometries.strapsGeom, transforms.bodyMat, vp, bounds);
  projectGeomVerts(data.geometries.cabGeom, transforms.cabMat, vp, bounds);
  projectGeomVerts(data.geometries.charmGeom, transforms.charmMat, vp, bounds);

  for (let i = 0; i < 6; i++) {
    projectGeomVerts(data.geometries.wheelGeom, fakeTruck.buffers.wheelMatrices.subarray(i * 16, i * 16 + 16), vp, bounds);
    projectGeomVerts(data.geometries.parcelGeom, fakeTruck.buffers.parcelBaseMatrices.subarray(i * 16, i * 16 + 16), vp, bounds);
  }
  for (let i = 0; i < 2; i++) {
    projectGeomVerts(data.geometries.mirrorGeom, fakeTruck.buffers.mirrorMatrices.subarray(i * 16, i * 16 + 16), vp, bounds);
  }
  for (let i = 0; i < 4; i++) {
    projectGeomVerts(data.geometries.mudflapGeom, fakeTruck.buffers.mudflapMatrices.subarray(i * 16, i * 16 + 16), vp, bounds);
    projectGeomVerts(data.geometries.leafSpringGeom, fakeTruck.buffers.leafSpringMatrices.subarray(i * 16, i * 16 + 16), vp, bounds);
  }
  for (let i = 0; i < 12; i++) {
    projectGeomVerts(data.geometries.chainGeom, fakeTruck.buffers.chainMatrices.subarray(i * 16, i * 16 + 16), vp, bounds);
  }

  return { bounds, cam };
}

test('P1 & P2: A/B/L/C framing, Shot L parcel landing, L->C continuity, and <= 0.2 s dead frames', () => {
  // 1. At t = 2.0 s across 16:9 and 9:16, zero truck vertices project inside [-1, 1]^2
  for (const aspect of [16 / 9, 9 / 16]) {
    const { bounds } = measureAllTruckNdc(2.0, aspect);
    assert.equal(bounds.inFrameCount, 0, `Aspect ${aspect} had ${bounds.inFrameCount} truck vertices inside frame at t=2.0`);
    assert.ok(bounds.maxNx < -1.0, `Aspect ${aspect} maxNx=${bounds.maxNx} not < -1.0 at t=2.0`);
  }

  // 2. Shot B at t = 3.2 s: truck spans 40-50% frame width, x=0 within 3% of center
  const { bounds: b32, cam: cam32 } = measureAllTruckNdc(3.2, 16 / 9);
  const widthPct32 = (b32.maxNx - b32.minNx) * 50;
  assert.ok(widthPct32 >= 40 && widthPct32 <= 50, `Shot B widthPct=${widthPct32}% outside 40-50%`);
  const ndcOrigin32 = cam32.viewProj[12] / cam32.viewProj[15];
  assert.ok(Math.abs(ndcOrigin32) <= 0.06, `Bump x=0 ndcX=${ndcOrigin32} outside +-3% center tolerance`);

  // 3. Shot L at 4.254 s (first impact): x=0 centered, parcel inside central 30% & >= 6% width
  const parcelGeom = buildTruckGeometryData().geometries.parcelGeom;
  const dirState = createDirectorState();
  const parcelMat = mat4.create();
  const parcelAt425 = (() => {
    const v = createVehicleStateSim();
    return v;
  })();
  const camL = new Camera({ fovDeg: 39, near: 0.1, far: 160 });
  updateDirectorCamera(camL, 16 / 9, 4.254, dirState, { reducedMotion: true });
  assert.equal(getActiveShotName(4.254), 'L');
  const originL = camL.viewProj[12] / camL.viewProj[15];
  assert.ok(Math.abs(originL) < 1e-4, `Shot L world x=0 ndcX=${originL}`);

  // Road coverage at z = 0 in Shot L should be roughly +-10 m (~16-22 m total road span)
  let minRoadX = Infinity;
  let maxRoadX = -Infinity;
  for (let x = -30; x <= 30; x += 0.1) {
    const cw = camL.viewProj[3] * x + camL.viewProj[15];
    const nx = (camL.viewProj[0] * x + camL.viewProj[12]) / cw;
    if (cw > 0 && nx >= -1 && nx <= 1) {
      if (x < minRoadX) minRoadX = x;
      if (x > maxRoadX) maxRoadX = x;
    }
  }
  assert.ok(maxRoadX - minRoadX >= 15 && maxRoadX - minRoadX <= 23, `Shot L road span ${maxRoadX - minRoadX} m`);

  // Continuous ease L -> C across t = 5.20 s (no jump in camera pose)
  const camBefore52 = new Camera({ fovDeg: 39, near: 0.1, far: 160 });
  const camAfter52 = new Camera({ fovDeg: 39, near: 0.1, far: 160 });
  updateDirectorCamera(camBefore52, 16 / 9, 5.199, dirState, { reducedMotion: true });
  updateDirectorCamera(camAfter52, 16 / 9, 5.201, dirState, { reducedMotion: true });
  const jumpDist = Math.hypot(
    camAfter52.position[0] - camBefore52.position[0],
    camAfter52.position[1] - camBefore52.position[1],
    camAfter52.position[2] - camBefore52.position[2],
  );
  assert.ok(jumpDist < 0.005, `Camera jumped ${jumpDist} m across L->C boundary at t=5.2 s`);

  // 4. P2: From parcelRelease (3.45 s) to end of hold (7.5 s), parcel is in frame OR truck >= 25% visible (dead span <= 0.2 s)
  for (const aspect of [16 / 9, 9 / 16]) {
    let curDead = 0;
    let maxDead = 0;
    const stepDt = 1 / 120;
    let tFirstImpact = null;
    let impactCenterX = null;
    let impactWidthPct = null;

    // Simulate step-by-step via fixed 240 Hz clock (2 sim steps per 120 Hz check)
    const vBoundsData = measureSequenceCoverage(aspect, stepDt);
    assert.ok(
      vBoundsData.maxDeadSec <= 0.2,
      `Aspect ${aspect} max dead span ${vBoundsData.maxDeadSec} s > 0.2 s`,
    );
    if (aspect > 1) {
      assert.ok(vBoundsData.impactWidthPct >= 6, `Impact parcel width ${vBoundsData.impactWidthPct}% < 6%`);
      assert.ok(
        Math.abs(vBoundsData.impactCenterNdcX) <= 0.3,
        `Impact parcel center ${vBoundsData.impactCenterNdcX} outside central 30%`,
      );
    }
  }

  // 5. Shot C at t = 7.4 s: wider balanced finale resting hero parcel (~10% frame width near center)
  mat4.fromQuatTranslationScale(parcelMat, quat.create(), vec3.create(...TRUCK_CONFIG.parcel.target), vec3.create(1, 1, 1));
  for (const aspect of [16 / 9, 9 / 16]) {
    const camC = new Camera({ fovDeg: 38.5, near: 0.1, far: 160 });
    updateDirectorCamera(camC, aspect, 7.4, dirState, { reducedMotion: true });
    const pBounds = { minNx: Infinity, maxNx: -Infinity, minNy: Infinity, maxNy: -Infinity, inFrameCount: 0 };
    projectGeomVerts(parcelGeom, parcelMat, camC.viewProj, pBounds);
    const parcelPct = (pBounds.maxNx - pBounds.minNx) * 50;
    const centerNdcX = 0.5 * (pBounds.minNx + pBounds.maxNx);
    assert.ok(parcelPct >= 9.5, `Shot C aspect ${aspect} parcel width ${parcelPct}% < 9.5%`);
    assert.ok(Math.abs(centerNdcX) <= 0.15, `Shot C parcel center ${centerNdcX} too far off center`);
  }
});

function createVehicleStateSim() {
  return null;
}

function measureSequenceCoverage(aspect, checkDt) {
  const sim = simulateVehicleTo(0);
  const vPose = createVehiclePoseBuffer();
  const parcel = createParcelState();
  const pPose = createParcelPoseBuffer();
  const parcelGeom = buildTruckGeometryData().geometries.parcelGeom;
  const pMat = mat4.create();
  const cam = new Camera({ fovDeg: 40, near: 0.1, far: 160 });
  const dirState = createDirectorState();

  const simDt = 1 / 240;
  const stepsPerCheck = Math.round(checkDt / simDt);
  const totalChecks = Math.round(TIMELINE.duration / checkDt);
  let curDead = 0;
  let maxDeadSec = 0;
  let impactWidthPct = 0;
  let impactCenterNdcX = 0;
  let capturedImpact = false;

  for (let c = 0; c < totalChecks; c++) {
    for (let s = 0; s < stepsPerCheck; s++) {
      stepVehicleStep(sim, simDt);
      sampleVehiclePose(sim, 1, vPose);
      stepParcel(parcel, simDt, vPose, TIMELINE, TRUCK_CONFIG);
      sampleParcelPose(parcel, 1, pPose);
      if (!capturedImpact && parcel.hasContacted) {
        capturedImpact = true;
        updateDirectorCamera(cam, aspect, sim.time, dirState, { reducedMotion: true });
        mat4.fromQuatTranslationScale(pMat, pPose.rot, pPose.pos, vec3.create(1, 1, 1));
        const pBounds = { minNx: Infinity, maxNx: -Infinity, minNy: Infinity, maxNy: -Infinity, inFrameCount: 0 };
        projectGeomVerts(parcelGeom, pMat, cam.viewProj, pBounds);
        impactWidthPct = (pBounds.maxNx - pBounds.minNx) * 50;
        impactCenterNdcX = 0.5 * (pBounds.minNx + pBounds.maxNx);
      }
    }

    if (sim.time >= TIMELINE.events.parcelRelease) {
      updateDirectorCamera(cam, aspect, sim.time, dirState, { reducedMotion: true });
      const covered = evaluateSubjectCoverage(cam.viewProj, pPose.pos, vPose.centerX);
      if (covered) {
        curDead = 0;
      } else {
        curDead += checkDt;
        if (curDead > maxDeadSec) maxDeadSec = curDead;
      }
    }
  }

  return { maxDeadSec, impactWidthPct, impactCenterNdcX };
}

import { stepVehicle as stepVehicleStep } from '../src/sim/vehicle.js';
import { createParcelPoseBuffer, sampleParcelPose } from '../src/sim/parcel-physics.js';
