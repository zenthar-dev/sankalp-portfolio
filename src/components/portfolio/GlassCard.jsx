'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import styles from './primitives.module.css';

const ACCENT_MAP = {
  cobalt: '',
  sakura: styles.accentSakura,
  lavender: styles.accentLavender,
};

/**
 * Physical bevelled Glass 3D card with restrained cursor tilt (max 4 deg),
 * tilt-dependent holographic sheen, and a single 0.7s diagonal light sweep
 * on hover entry, focus, or tap. Flattens cleanly on touch devices & reduced motion.
 */
export default function GlassCard({
  children,
  className = '',
  contentClassName = '',
  accent = 'cobalt',
  tiltEnabled = true,
  backLayer = true,
  as: Tag = 'div',
  ...props
}) {
  const outerRef = useRef(null);
  const rafRef = useRef(0);
  const [sweeping, setSweeping] = useState(false);

  const triggerSweep = useCallback(() => {
    setSweeping(false);
    // Restart animation cleanly on next frame
    window.requestAnimationFrame(() => {
      setSweeping(true);
    });
  }, []);

  const handlePointerMove = useCallback(
    (e) => {
      if (!tiltEnabled || e.pointerType === 'touch') return;
      if (
        typeof window !== 'undefined' &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches
      ) {
        return;
      }
      const el = outerRef.current;
      if (!el) return;
      const clientX = e.clientX;
      const clientY = e.clientY;
      if (rafRef.current) return;
      rafRef.current = window.requestAnimationFrame(() => {
        rafRef.current = 0;
        const rect = el.getBoundingClientRect();
        if (!rect.width || !rect.height) return;
        const nx = (clientX - rect.left) / rect.width;
        const ny = (clientY - rect.top) / rect.height;
        const rx = (0.5 - ny) * 6; // ±3 deg
        const ry = (nx - 0.5) * 8; // ±4 deg
        el.style.setProperty('--tilt-x', `${rx.toFixed(2)}deg`);
        el.style.setProperty('--tilt-y', `${ry.toFixed(2)}deg`);
        el.style.setProperty('--sheen-x', `${(nx * 100).toFixed(1)}%`);
        el.style.setProperty('--sheen-y', `${(ny * 100).toFixed(1)}%`);
        el.style.setProperty('--sheen-opacity', '1');
      });
    },
    [tiltEnabled],
  );

  const handlePointerLeave = useCallback(() => {
    const el = outerRef.current;
    if (!el) return;
    el.style.setProperty('--tilt-x', '0deg');
    el.style.setProperty('--tilt-y', '0deg');
    el.style.setProperty('--sheen-opacity', '0');
  }, []);

  useEffect(() => {
    return () => {
      if (rafRef.current) window.cancelAnimationFrame(rafRef.current);
    };
  }, []);

  const accentClass = ACCENT_MAP[accent] || '';

  return (
    <Tag
      ref={outerRef}
      className={`${styles.glassOuter} ${accentClass} ${className}`}
      onPointerEnter={triggerSweep}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      onFocus={triggerSweep}
      {...props}
    >
      {backLayer && <span className={styles.glassBackLayer} aria-hidden="true" />}
      <div className={styles.glassCard}>
        <span className={styles.holoSheen} aria-hidden="true" />
        <span
          className={`${styles.lightSweep} ${sweeping ? styles.sweepActive : ''}`}
          onAnimationEnd={() => setSweeping(false)}
          aria-hidden="true"
        />
        <div className={`${styles.glassContent} ${contentClassName}`}>{children}</div>
      </div>
    </Tag>
  );
}
