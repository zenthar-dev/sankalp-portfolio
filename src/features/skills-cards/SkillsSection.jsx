'use client';

import { useState } from 'react';
import { SKILL_GROUPS } from '@/content/portfolio';
import GlassCard from '@/components/ui/GlassCard';
import Reveal from '@/components/ui/Reveal';
import styles from '@/components/sections/sections.module.css';

export default function SkillsSection() {
  const [expandedId, setExpandedId] = useState(SKILL_GROUPS[0].id);

  return (
    <section id="skills" className={styles.section} aria-labelledby="skills-heading">
      <Reveal>
        <div className={styles.sectionHeader}>
          <span className={styles.eyebrow}>
            <span className={styles.eyebrowLine} aria-hidden="true" />
            03 · Skills &amp; Technology
          </span>
          <h2 id="skills-heading" className={styles.sectionTitle}>
            Tools I use. Concepts I explore.
          </h2>
          <p className={styles.mutedLead}>
            Organized by discipline. Select any card to explore the tools and concepts inside.
          </p>
        </div>
      </Reveal>

      <div className={styles.skillsGrid}>
        {SKILL_GROUPS.map((group, idx) => {
          const isOpen = expandedId === group.id;
          return (
            <Reveal key={group.id} delayMs={idx * 60}>
              <GlassCard
                accent={group.accent}
                tiltEnabled={isOpen}
                contentClassName={styles.skillCardBody}
              >
                <button
                  type="button"
                  className={styles.skillTrigger}
                  aria-expanded={isOpen}
                  aria-controls={`skills-panel-${group.id}`}
                  onClick={() => setExpandedId(isOpen ? '' : group.id)}
                >
                  <div className={styles.skillTop}>
                    <span className={styles.skillCode}>DISCIPLINE {group.code}</span>
                    <span className={styles.skillToggle}>{isOpen ? 'Close' : 'Explore'}</span>
                  </div>
                  <h3 className={styles.skillTitle}>{group.title}</h3>
                  <p className={styles.skillSummary}>{group.summary}</p>
                </button>

                {isOpen && (
                  <ul id={`skills-panel-${group.id}`} className={styles.skillList}>
                    {group.items.map((item) => (
                      <li key={item.name} className={styles.skillRow}>
                        <span className={styles.skillName}>{item.name}</span>
                        <span className={styles.skillNote}>{item.note}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </GlassCard>
            </Reveal>
          );
        })}
      </div>
    </section>
  );
}
