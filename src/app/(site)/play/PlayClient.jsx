'use client';

import { useState } from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import styles from './play.module.css';

// Next.js 16 requires `ssr: false` inside a Client Component so Phaser is
// excluded from SSR and isolated to the `/play` client bundle.
const GameCanvas = dynamic(() => import('@/game/GameCanvas'), {
  ssr: false,
  loading: () => (
    <div className={styles.loading} role="status">
      <span className={styles.loadingBadge}>Loading game engine...</span>
    </div>
  ),
});

export default function PlayClient() {
  const [hintDismissed, setHintDismissed] = useState(false);

  return (
    <div className={styles.stage}>
      <GameCanvas className={styles.canvasHost} />

      {!hintDismissed && (
        <aside className={styles.rotateHint} aria-label="Orientation hint">
          <p className={styles.rotateText}>Rotate your device for the best experience</p>
          <div className={styles.rotateActions}>
            <Link href="/portfolio" className={styles.rotateQuickView}>
              Quick view
            </Link>
            <button
              type="button"
              className={styles.dismissButton}
              onClick={() => setHintDismissed(true)}
            >
              Dismiss
            </button>
          </div>
        </aside>
      )}
    </div>
  );
}
