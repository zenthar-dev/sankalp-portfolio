import test from 'node:test';
import assert from 'node:assert/strict';

import { mat4, quat, vec3 } from '../src/core/math.js';
import { TRUCK_SPEC } from '../src/geo/truck-spec.js';
import { addParcelShakeCameraReaction } from '../src/camera/director.js';
import {
  createParcelShakeState,
  evaluateParcelShake,
  postShakePhaseAt,
} from '../src/sim/parcel-shake.js';
import { createParcelPoseBuffer, simulateParcelTo } from '../src/sim/parcel-physics.js';
import { PARCEL_SHAKE_CONFIG } from '../src/sim/truck-config.js';

const [W, H, D] = TRUCK_SPEC.cargo.parcelSize;
const CORNERS = [];
for (const x of [-W * 0.5, W * 0.5]) {
  for (const y of [-H * 0.5, H * 0.5]) {
    for (const z of [-D * 0.5, D * 0.5]) CORNERS.push([x, y, z]);
  }
}

function minWorldCornerY(pos, rot, scale) {
  const m = mat4.create();
  mat4.fromQuatTranslationScale(m, rot, pos, scale);
  let low = Infinity;
  for (const [cx, cy, cz] of CORNERS) {
    const wy = m[1] * cx + m[5] * cy + m[9] * cz + m[13];
    if (wy < low) low = wy;
  }
  return low;
}

test('Post-7.50 s parcel shakes stay inactive <= 7.50 s, keep 0.9 s stillness, then fire two discrete shakes', () => {
  const settled = simulateParcelTo(7.5);
  assert.equal(settled.sleeping, true);

  const shakeState = createParcelShakeState();
  const outPose = createParcelPoseBuffer();
  vec3.copy(outPose.pos, settled.pos);
  quat.copy(outPose.rot, settled.rot);

  // 1. Existing 0..7.50 s timeline is 100% unaffected
  for (let t = 0; t <= 7.49; t += 0.5) {
    const active = evaluateParcelShake(t, settled.sleeping, settled.pos, settled.rot, shakeState, outPose);
    assert.equal(active, false, `Shake activated prematurely at t=${t}`);
  }

  // 2. Pure still hold from 7.50 to 8.38 s: zero displacement, zero scale change
  for (let t = 7.5; t <= 8.38; t += 0.05) {
    const active = evaluateParcelShake(t, true, settled.pos, settled.rot, shakeState, outPose);
    assert.equal(active, true);
    assert.ok(Math.abs(outPose.pos[0] - settled.pos[0]) < 1e-6);
    assert.ok(Math.abs(outPose.pos[2] - settled.pos[2]) < 1e-6);
    assert.equal(outPose.scale[1], 1);
  }

  // 3. Discrete shakes: Shake 1 (8.40..8.77 s) -> frozen pause (8.77..9.12 s) -> Shake 2 (9.12..9.67 s)
  const events = [];
  let maxLiftClearance = 0;
  let minSquashY = 1;
  let maxPosMoveInPause = 0;
  let pauseStartPos = null;

  for (let ms = 8400; ms <= 10400; ms += 4) {
    const t = ms / 1000;
    evaluateParcelShake(t, true, settled.pos, settled.rot, shakeState, outPose, PARCEL_SHAKE_CONFIG);
    const lowY = minWorldCornerY(outPose.pos, outPose.rot, outPose.scale);
    assert.ok(lowY >= -1e-4, `Corner penetrated road at t=${t}: lowY=${lowY}`);
    maxLiftClearance = Math.max(maxLiftClearance, lowY);
    minSquashY = Math.min(minSquashY, outPose.scale[1]);

    if (t >= 8.78 && t <= 9.11) {
      if (!pauseStartPos) pauseStartPos = Array.from(outPose.pos);
      maxPosMoveInPause = Math.max(
        maxPosMoveInPause,
        Math.hypot(outPose.pos[0] - pauseStartPos[0], outPose.pos[1] - pauseStartPos[1], outPose.pos[2] - pauseStartPos[2]),
      );
    }

    while (shakeState.pendingEvents.length > 0) {
      events.push({ t, ...shakeState.pendingEvents.shift() });
    }
  }

  assert.ok(maxPosMoveInPause < 1e-6, `Parcel drifted ${maxPosMoveInPause} m during discrete pause window`);
  assert.ok(maxLiftClearance >= 0.03, `Expected Second Shake hop >= 0.03 m, got ${maxLiftClearance}`);
  assert.ok(minSquashY <= 0.96, `Expected compression squash <= 0.96, got ${minSquashY}`);

  const thud1 = events.find((e) => e.type === 'thud');
  const thud2 = events.find((e) => e.type === 'doubleThud');
  assert.ok(thud1 && thud2);
  assert.ok(Math.abs(thud2.t - (7.5 + 1.66)) < 0.02);
  assert.ok(Math.abs(thud1.t - (7.5 + 0.97)) < 0.02);
  assert.ok(thud2.t - thud1.t >= 0.65 && thud2.t - thud1.t <= 0.85);

  // Verify phase labels & camera reaction after 7.50 s
  const pOut = { name: '', start: 0, end: 0, progress: 0, time: 0 };
  assert.equal(postShakePhaseAt(8.0, pOut).name, 'afterStill');
  assert.equal(postShakePhaseAt(8.47, pOut).name, 'shake1');
  assert.equal(postShakePhaseAt(8.95, pOut).name, 'shakePause');
  assert.equal(postShakePhaseAt(9.25, pOut).name, 'shake2');
  assert.equal(postShakePhaseAt(10.0, pOut).name, 'afterHold');

  const camPose = { px: 3.22, py: 1.44, pz: 8.38, tx: 0, ty: 0.72, tz: 0 };
  addParcelShakeCameraReaction(7.5 + 1.84, camPose);
  assert.ok(camPose.py < 1.44);
  addParcelShakeCameraReaction(10.3, camPose);
  assert.ok(camPose.pz < 8.38);
});
