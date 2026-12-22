import test from 'node:test';
import assert from 'node:assert/strict';

import { BOX_REVEAL_CONFIG } from '../src/sim/box-reveal-config.js';
import { addBoxRevealCameraReaction } from '../src/camera/director.js';

test('Camera transform is strictly constant (within 1e-6) from end of pushIn (H) to end of reveal', () => {
  const H = BOX_REVEAL_CONFIG.H;
  const end = H + BOX_REVEAL_CONFIG.duration;
  const dt = 1 / 240;

  const ref = { px: 3.22, py: 1.44, pz: 8.38, tx: 0, ty: 0.72, tz: 0 };
  for (let t = H; t <= end + 1e-6; t += dt) {
    const pose = { px: 3.22, py: 1.44, pz: 8.38, tx: 0, ty: 0.72, tz: 0 };
    addBoxRevealCameraReaction(t, pose, BOX_REVEAL_CONFIG);
    assert.ok(Math.abs(pose.px - ref.px) < 1e-6);
    assert.ok(Math.abs(pose.py - ref.py) < 1e-6);
    assert.ok(Math.abs(pose.pz - ref.pz) < 1e-6);
    assert.ok(Math.abs(pose.tx - ref.tx) < 1e-6);
    assert.ok(Math.abs(pose.ty - ref.ty) < 1e-6);
    assert.ok(Math.abs(pose.tz - ref.tz) < 1e-6);
  }
});
