'use client';

import { useEffect, useRef } from 'react';
import { POSTER_SRC, VIDEO_SRC } from '@/components/choice-screen/sakura-shrine-stages';
import { createSakuraShrineController } from '@/components/choice-screen/sakura-shrine-controller';
import styles from './primitives.module.css';

/**
 * Atmospheric Sakura Shrine backdrop reusing the existing time-aware video controller.
 * Stays deeply veiled behind portfolio content so text contrast remains crisp.
 */
export default function SakuraBackdrop() {
  const videoARef = useRef(null);
  const videoBRef = useRef(null);

  useEffect(() => {
    const controller = createSakuraShrineController(videoARef.current, videoBRef.current, {
      activeClass: styles.backdropVideoActive,
    });
    return () => controller.destroy();
  }, []);

  return (
    <div className={styles.backdrop} aria-hidden="true">
      <video
        ref={videoARef}
        className={`${styles.backdropVideo} ${styles.backdropVideoActive}`}
        src={VIDEO_SRC}
        poster={POSTER_SRC}
        muted
        playsInline
        preload="metadata"
        disablePictureInPicture
        tabIndex={-1}
      />
      <video
        ref={videoBRef}
        className={styles.backdropVideo}
        src={VIDEO_SRC}
        poster={POSTER_SRC}
        muted
        playsInline
        preload="metadata"
        disablePictureInPicture
        tabIndex={-1}
      />
      <div className={styles.backdropVeil} />
    </div>
  );
}
