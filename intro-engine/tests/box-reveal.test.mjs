import test from 'node:test';
import assert from 'node:assert/strict';

import { BOX_REVEAL_CONFIG } from '../src/sim/box-reveal-config.js';
import {
  createBoxRevealState,
  resetBoxRevealState,
  revealPhaseAt,
  stepBoxReveal,
} from '../src/sim/box-reveal.js';
import { parseDebugParams } from '../src/debug.js';

const BASE_POS = new Float32Array([0.12, 0.35, -0.05]);
const BASE_ROT = new Float32Array([0.0, 0.42, 0.0]);
const H = BOX_REVEAL_CONFIG.H;

test('Box-reveal swap continuity, thump peaks, right-panel-only break, and 1.5 s sleep', () => {
  const state = createBoxRevealState(BOX_REVEAL_CONFIG);
  resetBoxRevealState(state, BASE_POS, BASE_ROT, BOX_REVEAL_CONFIG);

  const dt = 1 / 240;
  let maxDispDuringPauses = 0;

  for (let t = H; t <= H + BOX_REVEAL_CONFIG.duration + 1e-6; t += dt) {
    stepBoxReveal(state, t, dt, BASE_POS, BASE_ROT, BOX_REVEAL_CONFIG, false);
    const rel = t - H;
    if (rel < 0.5 || (rel >= 1.35 && rel < 1.8) || (rel >= 3.0 && rel < 3.4)) {
      const disp = Math.hypot(
        state.boxPos[0] - BASE_POS[0],
        state.boxPos[1] - BASE_POS[1],
        state.boxPos[2] - BASE_POS[2],
      );
      if (disp > maxDispDuringPauses) maxDispDuringPauses = disp;
    }
  }

  assert.equal(maxDispDuringPauses, 0, `box moved during hold/pause: ${maxDispDuringPauses}`);
  for (let i = 0; i < BOX_REVEAL_CONFIG.thumps.length; i++) {
    const target = BOX_REVEAL_CONFIG.thumps[i].hop * BOX_REVEAL_CONFIG.boxDimensions.height;
    assert.ok(
      Math.abs(state.thumpPeaks[i] - target) <= target * 0.1,
      `thump ${i} peak=${state.thumpPeaks[i]} expected=${target}`,
    );
  }
  assert.equal(BOX_REVEAL_CONFIG.panelBreak.targetFace, '+y');
  assert.equal(state.punctureRadius, 1);
  assert.equal(state.boxBroken, false, 'main box stays intact');
  assert.equal(state.panelBroken, true);
  assert.equal(state.panelAsleep, true);
  assert.equal(state.flaps.length, 3);
  for (let i = 0; i < state.flaps.length; i++) {
    assert.equal(state.flaps[i].asleep, true);
    assert.ok(state.flaps[i].pos[1] >= 0);
    assert.ok(state.flaps[i].curlRad > 0, `flap ${i} should curl`);
  }
  assert.ok(state.chips.length >= 4);
  for (let i = 0; i < state.chips.length; i++) {
    assert.equal(state.chips[i].asleep, true);
    assert.ok(state.chips[i].pos[1] >= 0);
  }
});

test('Part 2 reveal phases and debug ?t=H+x / ?reveal parse accurately', () => {
  const out = { name: '', start: 0, end: 0, progress: 0, time: 0 };
  assert.equal(revealPhaseAt(H + 0.2, out).name, 'hold');
  assert.equal(revealPhaseAt(H + 0.8, out).name, 'shake1');
  assert.equal(revealPhaseAt(H + 1.5, out).name, 'pause1');
  assert.equal(revealPhaseAt(H + 2.2, out).name, 'shake2');
  assert.equal(revealPhaseAt(H + 3.0, out).name, 'pause2');
  assert.equal(revealPhaseAt(H + 3.5, out).name, 'windUp');
  assert.equal(revealPhaseAt(H + 4.0, out).name, 'break');
  assert.equal(revealPhaseAt(H + 5.0, out).name, 'settle');

  const d1 = parseDebugParams('?t=H+3.65&reveal');
  assert.ok(Math.abs(d1.frozenTime - (H + 3.65)) < 1e-6);
  assert.equal(d1.reveal, true);
});
