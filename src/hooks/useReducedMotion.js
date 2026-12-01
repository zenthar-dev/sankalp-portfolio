/**
 * useReducedMotion
 * Returns true when the user has requested reduced motion via the OS setting.
 *
 * ⚠️  EVERY experience (intro-suitup, web-swing-nav, spider-sense, city-skyline)
 *     MUST call this hook and skip or simplify its animations when it returns true.
 *     This is a non-negotiable accessibility requirement.
 */

import { useState, useEffect } from 'react';

const QUERY = '(prefers-reduced-motion: reduce)';

export function useReducedMotion() {
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(() => {
    // Safe SSR default: assume no reduced motion preference during server render.
    if (typeof window === 'undefined') return false;
    return window.matchMedia(QUERY).matches;
  });

  useEffect(() => {
    const mediaQuery = window.matchMedia(QUERY);
    const listener = (event) => setPrefersReducedMotion(event.matches);

    // Use the modern addEventListener API, fall back to addListener for old browsers.
    if (mediaQuery.addEventListener) {
      mediaQuery.addEventListener('change', listener);
    } else {
      mediaQuery.addListener(listener);
    }

    return () => {
      if (mediaQuery.removeEventListener) {
        mediaQuery.removeEventListener('change', listener);
      } else {
        mediaQuery.removeListener(listener);
      }
    };
  }, []);

  return prefersReducedMotion;
}
