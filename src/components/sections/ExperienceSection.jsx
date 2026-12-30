import { EXPERIENCE } from '@/content/portfolio';
import GlassCard from '@/components/ui/GlassCard';
import Reveal from '@/components/ui/Reveal';
import styles from './sections.module.css';

export default function ExperienceSection() {
  return (
    <section id="experience" className={styles.section} aria-labelledby="experience-heading">
      <Reveal>
        <div className={styles.sectionHeader}>
          <span className={styles.eyebrow}>
            <span className={styles.eyebrowLine} aria-hidden="true" />
            04 · Experience
          </span>
          <h2 id="experience-heading" className={styles.sectionTitle}>
            Where I&apos;ve been building.
          </h2>
        </div>
      </Reveal>

      <div className={styles.timeline}>
        {EXPERIENCE.map((item) => (
          <Reveal key={item.id} className={styles.expItem}>
            <span className={styles.expDot} aria-hidden="true" />
            <GlassCard accent="cobalt" contentClassName={styles.expCardBody}>
              <div className={styles.expHeader}>
                <div>
                  <h3 className={styles.expOrg}>{item.organization}</h3>
                  <p className={styles.expRole}>{item.role}</p>
                </div>
                <span className={styles.expPeriod}>{item.period}</span>
              </div>

              <p className={styles.mutedLead}>{item.summary}</p>

              <ul className={styles.expHighlights}>
                {item.highlights.map((bullet) => (
                  <li key={bullet} className={styles.expBullet}>
                    {bullet}
                  </li>
                ))}
              </ul>

              <div className={styles.tagRow}>
                {item.technologies.map((tech) => (
                  <span key={tech} className={styles.techTag}>
                    {tech}
                  </span>
                ))}
              </div>
            </GlassCard>
          </Reveal>
        ))}
      </div>
    </section>
  );
}
