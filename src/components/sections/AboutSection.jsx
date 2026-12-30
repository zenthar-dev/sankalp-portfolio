import { PROFILE } from '@/content/portfolio';
import GlassCard from '@/components/ui/GlassCard';
import Reveal from '@/components/ui/Reveal';
import styles from './sections.module.css';

export default function AboutSection() {
  return (
    <section id="about" className={styles.section} aria-labelledby="about-heading">
      <Reveal>
        <div className={styles.sectionHeader}>
          <span className={styles.eyebrow}>
            <span className={styles.eyebrowLine} aria-hidden="true" />
            02 · About
          </span>
          <h2 id="about-heading" className={styles.sectionTitle}>
            {PROFILE.aboutHeading}
          </h2>
        </div>
      </Reveal>

      <div className={styles.aboutGrid}>
        <Reveal className={styles.aboutCopy}>
          {PROFILE.aboutParagraphs.map((paragraph, i) => (
            <p key={i}>{paragraph}</p>
          ))}
          <blockquote className={styles.quoteBlock}>
            &ldquo;{PROFILE.positioningStatement}&rdquo;
          </blockquote>
        </Reveal>

        <Reveal delayMs={120}>
          <GlassCard accent="sakura" contentClassName={styles.metaCardBody}>
            <div className={styles.metaRow}>
              <span className={styles.metaLabel}>Education</span>
              <span className={styles.metaValue}>{PROFILE.education}</span>
            </div>
            <div className={styles.metaRow}>
              <span className={styles.metaLabel}>Institution</span>
              <span className={styles.metaValue}>{PROFILE.institution}</span>
            </div>
            <div className={styles.metaRow}>
              <span className={styles.metaLabel}>Current Role</span>
              <span className={styles.metaValue}>{PROFILE.currentRole}</span>
            </div>
            <div className={styles.metaRow}>
              <span className={styles.metaLabel}>Focus Areas</span>
              <div className={styles.focusTags}>
                {PROFILE.focusAreas.map((area) => (
                  <span key={area} className={styles.focusTag}>
                    {area}
                  </span>
                ))}
              </div>
            </div>
          </GlassCard>
        </Reveal>
      </div>
    </section>
  );
}
