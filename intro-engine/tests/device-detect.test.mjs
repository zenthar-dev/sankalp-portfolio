import test from 'node:test';
import assert from 'node:assert/strict';

import { COARSE_POINTER_QUERY, MOBILE_BREAKPOINT_PX } from '../src/config/device-constants.js';
import { isMobileDevice } from '../src/lib/device-detect.js';

test('isMobileDevice classifies coarse-pointer narrow viewports as mobile and all others as larger', () => {
  assert.equal(MOBILE_BREAKPOINT_PX, 768);
  assert.equal(COARSE_POINTER_QUERY, '(pointer: coarse)');

  const mobileWin = {
    innerWidth: 390,
    matchMedia: (q) => ({ matches: q === COARSE_POINTER_QUERY }),
  };
  const tabletCoarseWin = {
    innerWidth: 820,
    matchMedia: (q) => ({ matches: q === COARSE_POINTER_QUERY }),
  };
  const desktopWin = {
    innerWidth: 1440,
    matchMedia: () => ({ matches: false }),
  };

  assert.equal(isMobileDevice(mobileWin), true);
  assert.equal(isMobileDevice(tabletCoarseWin), false);
  assert.equal(isMobileDevice(desktopWin), false);
  assert.equal(isMobileDevice(null), false);
});
