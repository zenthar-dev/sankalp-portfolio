import { BEYOND_CODE } from '@/content/portfolio';
import GlassCard from '@/components/ui/GlassCard';
import Reveal from '@/components/ui/Reveal';
import styles from './sections.module.css';

export default function BeyondCodeSection() {
  return (
    <section id="beyond" className={styles.section} aria-labelledby="beyond-heading">
      <Reveal>
        <div className={styles.sectionHeader}>
          <span className={styles.eyebrow}>
            <span className={styles.eyebrowLine} aria-hidden="true" />
            07 · Beyond Code
          </span>
          <h2 id="beyond-heading" className={styles.sectionTitle}>
            {BEYOND_CODE.heading}
          </h2>
          <p className={styles.mutedLead}>{BEYOND_CODE.intro}</p>
        </div>
      </Reveal>

      <div className={styles.beyondGrid}>
        {BEYOND_CODE.items.map((item, idx) => (
          <Reveal key={item.title} delayMs={(idx % 3) * 50}>
            <GlassCard accent="lavender" backLayer={false} contentClassName={styles.beyondItem}>
              <span className={styles.beyondCode}>0{idx + 1} · {item.code}</span>
              <h3 className={styles.beyondTitle}>{item.title}</h3>
              <p className={styles.beyondText}>{item.text}</p>
            </GlassCard>
          </Reveal>
        ))}
      </div>
    </section>
  );
}
