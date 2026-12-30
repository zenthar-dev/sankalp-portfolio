'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { isMobileDevice } from '@/lib/device-detect';
import { useReducedMotion } from '@/hooks/useReducedMotion';
import { POSTER_SRC, VIDEO_SRC } from '@/features/sakura-background/sakura-shrine-stages';
import { createSakuraShrineController } from '@/features/sakura-background/sakura-shrine-controller';
import styles from './ChoiceScreen.module.css';

function CardSteppedFrame() {
  return (
    <svg
      className={styles.cardFrameSvg}
      viewBox="0 0 330 430"
      fill="none"
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      <path
        d="M15 2 H315 V8 H323 V16 H328 V414 H323 V422 H315 V428 H15 V422 H7 V414 H2 V16 H7 V8 H15 Z"
        stroke="#D8A98C"
        strokeOpacity="0.68"
        strokeWidth="1.2"
      />
      <path
        d="M20 8 H310 V13 H317 V20 H322 V410 H317 V417 H310 V422 H20 V417 H13 V410 H8 V20 H13 V13 H20 Z"
        stroke="#B66BFF"
        strokeOpacity="0.28"
        strokeWidth="1"
      />
    </svg>
  );
}

function SparkleAccent() {
  return (
    <svg className={styles.sparkle} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M12 2L14.2 9.8L22 12L14.2 14.2L12 22L9.8 14.2L2 12L9.8 9.8L12 2Z" />
    </svg>
  );
}

function ArrowUpRight() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
      <path d="M7 17L17 7M17 7H8M17 7V16" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export default function ChoiceScreen() {
  const router = useRouter();
  const reducedMotion = useReducedMotion();
  const [toastOpen, setToastOpen] = useState(false);

  const toastTimerRef = useRef(0);
  const bgVideoARef = useRef(null);
  const bgVideoBRef = useRef(null);

  const triggerExperienced = useCallback(() => {
    setToastOpen(true);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => {
      setToastOpen(false);
    }, 4500);
  }, []);

  const triggerNormal = useCallback(() => {
    router.push('/normal');
  }, [router]);

  // Subtle pointer-driven 3D tilt (never restarts background animation, disabled under reduced-motion)
  const handleCardMove = useCallback(
    (e) => {
      if (reducedMotion) return;
      const el = e.currentTarget;
      const rect = el.getBoundingClientRect();
      const nx = (e.clientX - rect.left) / rect.width - 0.5;
      const ny = (e.clientY - rect.top) / rect.height - 0.5;
      el.style.setProperty('--ry', `${(nx * 6).toFixed(2)}deg`);
      el.style.setProperty('--rx', `${(-ny * 5).toFixed(2)}deg`);
    },
    [reducedMotion],
  );

  const handleCardLeave = useCallback((e) => {
    const el = e.currentTarget;
    el.style.setProperty('--ry', '0deg');
    el.style.setProperty('--rx', '0deg');
  }, []);

  useEffect(() => {
    const controller = createSakuraShrineController(bgVideoARef.current, bgVideoBRef.current, {
      activeClass: styles.bgVideoActive,
    });
    return () => controller.destroy();
  }, []);

  useEffect(() => {
    if (isMobileDevice(window)) {
      router.replace('/normal?mobile=1');
    }
    return () => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    };
  }, [router]);

  useEffect(() => {
    function handleKeyDown(e) {
      const target = e.target;
      if (
        target &&
        (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)
      ) {
        return;
      }
      if (e.key === '1') {
        triggerExperienced();
      } else if (e.key === '2') {
        triggerNormal();
      }
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [triggerExperienced, triggerNormal]);

  return (
    <div className={styles.wrapper}>
      {/* Layer 1: Time-aware two-layer Sakura Shrine video background */}
      <div className={styles.bgLayer} aria-hidden="true">
        <video
          ref={bgVideoARef}
          className={`${styles.bgVideo} ${styles.bgVideoActive}`}
          src={VIDEO_SRC}
          poster={POSTER_SRC}
          muted
          playsInline
          preload="auto"
          disablePictureInPicture
          tabIndex={-1}
        />
        <video
          ref={bgVideoBRef}
          className={styles.bgVideo}
          src={VIDEO_SRC}
          poster={POSTER_SRC}
          muted
          playsInline
          preload="auto"
          disablePictureInPicture
          tabIndex={-1}
        />
      </div>

      {/* Layer 2: Subtle natural vignette for contrast without muting shrine colors */}
      <div className={styles.readabilityOverlay} aria-hidden="true" />

      {/* Layer 3: Corner brand lockup, headline & Experience cards */}
      <header className={styles.header}>
        <div className={styles.brandLockup}>
          <div className={styles.crestCrop}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/media/select/zenthar-lockup.png" alt="Zenthar Kitsune Crest" />
          </div>
          <div className={styles.wordmarkCrop}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/media/select/zenthar-lockup.png" alt="ZENTHAR" />
          </div>
        </div>
      </header>

      <main className={styles.main}>
        <section className={styles.heroSection}>
          <h1 className={styles.srOnly}>CHOOSE YOUR PATH — SELECT YOUR PORTFOLIO EXPERIENCE</h1>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/media/select/choose-your-path-headline.png"
            alt="CHOOSE YOUR PATH — SELECT YOUR PORTFOLIO EXPERIENCE"
            className={styles.headlineImg}
          />
        </section>

        <section aria-label="Choose Your Experience" className={styles.pathStage}>
          <button
            type="button"
            className={`${styles.card} ${styles.tiltLeft}`}
            aria-label="Experienced View — Launch Advanced Experience"
            onPointerMove={handleCardMove}
            onPointerLeave={handleCardLeave}
            onClick={triggerExperienced}
          >
            <CardSteppedFrame />
            <div className={styles.emblemWrap}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/media/select/crest-kitsune.png"
                alt="Kitsune Circular Emblem"
                className={styles.emblemImg}
              />
              <SparkleAccent />
            </div>
            <h2 className={styles.cardTitle}>EXPERIENCED VIEW</h2>
            <div className={styles.ctaWrap}>
              <span className={styles.ctaBtn}>
                <span>LAUNCH ADVANCED EXPERIENCE</span>
                <ArrowUpRight />
              </span>
            </div>
          </button>

          <button
            type="button"
            className={`${styles.card} ${styles.tiltRight}`}
            aria-label="Normal View — Enter Portfolio"
            onPointerMove={handleCardMove}
            onPointerLeave={handleCardLeave}
            onClick={triggerNormal}
          >
            <CardSteppedFrame />
            <div className={styles.emblemWrap}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/media/select/crest-pagoda.png"
                alt="Pagoda and Bridge Circular Emblem"
                className={styles.emblemImg}
              />
              <SparkleAccent />
            </div>
            <h2 className={styles.cardTitle}>NORMAL VIEW</h2>
            <div className={styles.ctaWrap}>
              <span className={`${styles.ctaBtn} ${styles.ctaBtnWide}`}>
                <span>ENTER PORTFOLIO</span>
                <ArrowUpRight />
              </span>
            </div>
          </button>
        </section>
      </main>

      <footer className={styles.footer}>
        <div className={styles.keypadPill}>
          <span className={styles.keypadText}>
            PRESS <span className={styles.keypadKey}>[1]</span> OR{' '}
            <span className={styles.keypadKey}>[2]</span> TO ENTER
          </span>
        </div>
      </footer>

      {/* Layer 4: Interaction Feedback Toast */}
      {toastOpen && (
        <div role="status" aria-live="polite" className={styles.toast}>
          <svg
            className={styles.toastIcon}
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            aria-hidden="true"
          >
            <path d="M12 2L20 6.5V17.5L12 22L4 17.5V6.5L12 2Z" strokeLinejoin="round" />
            <path d="M12 22V12M12 12L20 6.5M12 12L4 6.5" strokeLinejoin="round" />
          </svg>
          <div className={styles.toastBody}>
            <span className={styles.toastTitle}>COMING SOON</span>
            <span className={styles.toastMessage}>
              The immersive 3D Experienced View is currently in development.
            </span>
          </div>
          <button
            type="button"
            aria-label="Dismiss feedback"
            className={styles.toastDismiss}
            onClick={() => {
              setToastOpen(false);
              if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
            }}
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
              <path d="M18 6L6 18M6 6l12 12" strokeLinecap="round" />
            </svg>
          </button>
        </div>
      )}
    </div>
  );
}
