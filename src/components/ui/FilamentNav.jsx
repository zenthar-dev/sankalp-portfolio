'use client';

import { useEffect, useState } from 'react';
import styles from './primitives.module.css';

/**
 * Minimal chapter filament navigation along the right margin on large viewports.
 * Tracks active section via IntersectionObserver and stays out of content flow.
 */
export default function FilamentNav({ sections }) {
  const [activeId, setActiveId] = useState(sections[0]?.id || 'intro');

  useEffect(() => {
    if (typeof IntersectionObserver === 'undefined') return;
    const elements = sections
      .map((s) => document.getElementById(s.id))
      .filter(Boolean);
    if (elements.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((e) => e.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio);
        if (visible[0]?.target?.id) {
          setActiveId(visible[0].target.id);
        }
      },
      { threshold: [0.2, 0.5], rootMargin: '-18% 0px -35% 0px' },
    );

    elements.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, [sections]);

  return (
    <nav className={styles.filamentNav} aria-label="Chapter navigation">
      <span className={styles.filamentTrack} aria-hidden="true" />
      {sections.map((section) => {
        const isActive = activeId === section.id;
        return (
          <a
            key={section.id}
            href={`#${section.id}`}
            className={`${styles.filamentLink} ${isActive ? styles.filamentActive : ''}`}
            aria-current={isActive ? 'true' : undefined}
          >
            <span className={styles.filamentLabel}>{section.label}</span>
            <span className={styles.filamentDot} aria-hidden="true" />
          </a>
        );
      })}
    </nav>
  );
}
