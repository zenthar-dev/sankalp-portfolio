'use client';

import { useEffect, useState } from 'react';
import { performance } from '@/config/theme';
import { getPerformanceTier, prefersReducedMotion } from '@/lib/quality-tier';
import styles from './design-check.module.css';

const OVERRIDE_OPTIONS = ['low', 'medium', 'high'];

export default function QualityTierReadout() {
  const [tier, setTier] = useState(null);
  const [reducedMotion, setReducedMotion] = useState(false);

  useEffect(() => {
    const syncTier = () => {
      setTier(getPerformanceTier());
      setReducedMotion(prefersReducedMotion());
    };
    syncTier();
    window.addEventListener('popstate', syncTier);
    return () => window.removeEventListener('popstate', syncTier);
  }, []);

  const activeSpecs = tier ? performance[tier] : null;

  function applyOverride(nextTier) {
    const url = new URL(window.location.href);
    if (nextTier) {
      url.searchParams.set('quality', nextTier);
    } else {
      url.searchParams.delete('quality');
    }
    window.history.pushState({}, '', url);
    setTier(getPerformanceTier());
  }

  return (
    <div className={styles.tierCard}>
      <div className={styles.tierHeader}>
        <div>
          <p className={styles.tokenName}>Active 2D Performance Tier (client-detected)</p>
          <p className={styles.tokenMeta}>
            Override via URL query string: <code>?quality=low|medium|high</code> · Reduced motion:{' '}
            {String(reducedMotion)}
          </p>
        </div>
        <span className={styles.tierBadge} data-testid="quality-tier-badge">
          {tier ?? 'detecting...'}
        </span>
      </div>

      {activeSpecs && (
        <div className={styles.tierSpecs}>
          <div className={styles.tierSpecItem}>
            <span className={styles.tokenMeta}>targetFps</span>
            <span className={styles.tokenName}>{activeSpecs.targetFps}</span>
          </div>
          <div className={styles.tierSpecItem}>
            <span className={styles.tokenMeta}>maxParticles</span>
            <span className={styles.tokenName}>{activeSpecs.maxParticles}</span>
          </div>
          <div className={styles.tierSpecItem}>
            <span className={styles.tokenMeta}>parallaxLayers</span>
            <span className={styles.tokenName}>{activeSpecs.parallaxLayers}</span>
          </div>
          <div className={styles.tierSpecItem}>
            <span className={styles.tokenMeta}>screenShake</span>
            <span className={styles.tokenName}>
              {String(activeSpecs.screenShake && !reducedMotion)}
            </span>
          </div>
        </div>
      )}

      <div className={styles.tierControls}>
        {OVERRIDE_OPTIONS.map((option) => (
          <button
            key={option}
            type="button"
            className={styles.tierOverrideBtn}
            onClick={() => applyOverride(option)}
          >
            ?quality={option}
          </button>
        ))}
        <button
          type="button"
          className={styles.tierOverrideBtn}
          onClick={() => applyOverride(null)}
        >
          auto detect
        </button>
      </div>
    </div>
  );
}
