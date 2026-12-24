import { COARSE_POINTER_QUERY, MOBILE_BREAKPOINT_PX } from '../config/device-constants.js';

/**
 * Classify visitor as mobile when touch-primary (pointer: coarse) AND narrow viewport (< 768px).
 */
export function isMobileDevice(win = typeof window !== 'undefined' ? window : null) {
  if (!win) return false;
  const isCoarse =
    typeof win.matchMedia === 'function' && win.matchMedia(COARSE_POINTER_QUERY).matches;
  const isNarrow = win.innerWidth < MOBILE_BREAKPOINT_PX;
  return Boolean(isCoarse && isNarrow);
}
