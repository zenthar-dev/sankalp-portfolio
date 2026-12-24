export const MOBILE_BREAKPOINT_PX = 768;
export const COARSE_POINTER_QUERY = '(pointer: coarse)';

export function isMobileDevice(win = typeof window !== 'undefined' ? window : null) {
  if (!win) return false;
  const isCoarse =
    typeof win.matchMedia === 'function' && win.matchMedia(COARSE_POINTER_QUERY).matches;
  const isNarrow = win.innerWidth < MOBILE_BREAKPOINT_PX;
  return Boolean(isCoarse && isNarrow);
}
