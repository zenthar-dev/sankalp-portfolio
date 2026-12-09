/**
 * Pure runtime helpers for 2D game performance scaling and reduced-motion detection.
 *
 * Safe on the server (never accesses browser globals when `window` is undefined).
 * Zero external dependencies.
 */

const VALID_TIERS = new Set(['low', 'medium', 'high']);

/**
 * Check whether the user requested reduced motion in OS/browser preferences.
 * Note: reduced motion does NOT disable the 2D game — it disables screen shake
 * and shortens transitions inside scenes.
 *
 * @returns {boolean}
 */
export function prefersReducedMotion() {
  if (typeof window === 'undefined') {
    return false;
  }

  return Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
}

/**
 * Classify the current browser/device into a 2D performance tier:
 * 'low' | 'medium' | 'high'.
 *
 * @returns {'low' | 'medium' | 'high'}
 */
export function getPerformanceTier() {
  // Rule 1: SSR fallback — return 'low' conservatively when `window` is unavailable.
  if (typeof window === 'undefined') {
    return 'low';
  }

  // Rule 2: Explicit query-string override (`?quality=low|medium|high`) for QA/testing.
  try {
    const params = new URLSearchParams(window.location.search);
    const override = params.get('quality')?.trim().toLowerCase();
    if (override && VALID_TIERS.has(override)) {
      return override;
    }
  } catch {
    // Ignore malformed search strings and fall back to hardware heuristics.
  }

  // Rule 3: Heuristic hardware, viewport, and touch scoring (no reduced-motion gate for 2D).
  let score = 0;

  // CPU logical cores: >= 8 strong (+2), 4–7 moderate (+1), < 4 weak (-1).
  const cores = navigator.hardwareConcurrency;
  if (typeof cores === 'number') {
    if (cores >= 8) score += 2;
    else if (cores >= 4) score += 1;
    else score -= 1;
  }

  // Approximate RAM in GB (available in Chromium browsers; safely ignored elsewhere).
  const memory = navigator.deviceMemory;
  if (typeof memory === 'number') {
    if (memory >= 8) score += 2;
    else if (memory >= 4) score += 1;
    else score -= 2;
  }

  // Viewport width: wide desktops (+1), narrow mobile screens (-1).
  const width = window.innerWidth || window.screen?.width || 0;
  if (width >= 1280) {
    score += 1;
  } else if (width > 0 && width < 768) {
    score -= 1;
  }

  // Touch / coarse-pointer detection: penalize (-2) so mobile phones conserve battery and thermals.
  const isTouchDevice =
    'ontouchstart' in window ||
    (typeof navigator.maxTouchPoints === 'number' && navigator.maxTouchPoints > 0) ||
    Boolean(window.matchMedia?.('(pointer: coarse)').matches);

  if (isTouchDevice) {
    score -= 2;
  }

  // Rule 4: Map cumulative score to 'low' | 'medium' | 'high'.
  if (score <= 0) return 'low';
  if (score <= 2) return 'medium';
  return 'high';
}
