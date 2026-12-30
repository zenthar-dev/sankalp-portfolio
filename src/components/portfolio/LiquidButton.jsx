'use client';

import { useCallback, useState } from 'react';
import styles from './primitives.module.css';

/**
 * Liquid Metal Control — pill or circular icon variant.
 * Dark glass center stays calm while a thin metallic ring gently catches light.
 */
export default function LiquidButton({
  children,
  href,
  onClick,
  variant = 'primary',
  shape = 'pill',
  className = '',
  target,
  rel,
  type = 'button',
  ...props
}) {
  const [sweeping, setSweeping] = useState(false);

  const triggerSweep = useCallback(() => {
    setSweeping(false);
    window.requestAnimationFrame(() => setSweeping(true));
  }, []);

  const handleClick = useCallback(
    (e) => {
      triggerSweep();
      if (onClick) onClick(e);
    },
    [onClick, triggerSweep],
  );

  const wrapClass = [
    styles.liquidWrap,
    variant === 'secondary' ? styles.liquidSecondary : '',
    shape === 'circle' ? styles.liquidCircle : '',
    className,
  ]
    .filter(Boolean)
    .join(' ');

  const inner = (
    <>
      <span
        className={`${styles.lightSweep} ${sweeping ? styles.sweepActive : ''}`}
        onAnimationEnd={() => setSweeping(false)}
        aria-hidden="true"
      />
      <span style={{ position: 'relative', zIndex: 1, display: 'inline-flex', alignItems: 'center', gap: 8 }}>
        {children}
      </span>
    </>
  );

  return (
    <span className={wrapClass} onPointerEnter={triggerSweep}>
      <span className={styles.liquidRing} aria-hidden="true" />
      {href ? (
        <a
          href={href}
          className={styles.liquidCore}
          onClick={handleClick}
          onFocus={triggerSweep}
          target={target}
          rel={rel}
          {...props}
        >
          {inner}
        </a>
      ) : (
        <button
          type={type}
          className={styles.liquidCore}
          onClick={handleClick}
          onFocus={triggerSweep}
          {...props}
        >
          {inner}
        </button>
      )}
    </span>
  );
}
