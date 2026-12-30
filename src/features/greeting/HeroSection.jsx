'use client';

import { useEffect, useState } from 'react';
import { GREETINGS, PROFILE } from '@/content/portfolio';
import GlassCard from '@/components/ui/GlassCard';
import KitsuneMark from '@/components/ui/KitsuneMark';
import LiquidButton from '@/components/ui/LiquidButton';
import styles from '@/components/sections/sections.module.css';

function pickInitialGreetingIndex() {
  if (typeof navigator === 'undefined') return 0;
  const lang = (navigator.language || '').slice(0, 2).toLowerCase();
  const idx = GREETINGS.findIndex((g) => g.lang === lang);
  return idx >= 0 ? idx : 0;
}

export default function HeroSection() {
  const [index, setIndex] = useState(0);
  const [phase, setPhase] = useState('visible');

  useEffect(() => {
    const startIdx = pickInitialGreetingIndex();
    const raf = window.requestAnimationFrame(() => setIndex(startIdx));

    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      return () => window.cancelAnimationFrame(raf);
    }

    let swapTimer = 0;
    const interval = window.setInterval(() => {
      setPhase('entering');
      swapTimer = window.setTimeout(() => {
        setIndex((prev) => (prev + 1) % GREETINGS.length);
        setPhase('visible');
      }, 280);
    }, 1400);

    return () => {
      window.cancelAnimationFrame(raf);
      window.clearInterval(interval);
      if (swapTimer) window.clearTimeout(swapTimer);
    };
  }, []);

  const currentGreeting = GREETINGS[index] || GREETINGS[0];

  return (
    <section id="intro" className={`${styles.section} ${styles.hero}`} aria-label="Introduction">
      <div className={styles.heroLeft}>
        {PROFILE.availability.enabled && (
          <div className={styles.statusPill}>
            <span className={styles.statusDot} aria-hidden="true" />
            <span>{PROFILE.availability.label}</span>
          </div>
        )}

        {/* Screen readers announce a static greeting once rather than every 1.4s cycle */}
        <p className={styles.srOnly}>Hello, welcome to the portfolio of {PROFILE.name}.</p>
        <div className={styles.greetingWrap} aria-hidden="true">
          <span
            className={`${styles.greetingText} ${
              phase === 'entering' ? styles.greetingEntering : styles.greetingVisible
            }`}
          >
            {currentGreeting.text}.
          </span>
        </div>

        <div className={styles.heroIdentity}>
          <span className={styles.heroName}>
            {PROFILE.name} · {PROFILE.role}
          </span>
          <h1 className={styles.heroHeadline}>{PROFILE.headline}</h1>
        </div>

        <p className={styles.heroSub}>{PROFILE.subheadline}</p>

        <div className={styles.heroActions}>
          <LiquidButton href="#projects">View Projects</LiquidButton>
          <LiquidButton href="#about" variant="secondary">
            About Me
          </LiquidButton>
        </div>
      </div>

      <div className={styles.heroRight}>
        <GlassCard accent="cobalt" contentClassName={styles.identityCardBody}>
          <KitsuneMark size={112} strokeWidth={1.5} />
          <div>
            <p className={styles.identityRole}>{PROFILE.brand} Identity</p>
            <p style={{ color: 'var(--z-muted)', fontSize: '0.88rem', marginTop: 6 }}>
              Curiosity · Adaptability · Craft
            </p>
          </div>
          <div className={styles.identityMeta}>
            <span>{PROFILE.location}</span>
            <span>B.Tech CSE</span>
          </div>
        </GlassCard>
      </div>
    </section>
  );
}
