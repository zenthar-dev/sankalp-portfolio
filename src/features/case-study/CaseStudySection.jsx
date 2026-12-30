import { FEATURED_CASE_STUDY } from '@/content/portfolio';
import GlassCard from '@/components/ui/GlassCard';
import Reveal from '@/components/ui/Reveal';
import styles from '@/components/sections/sections.module.css';

export default function CaseStudySection() {
  return (
    <div className={styles.caseStudyBand}>
      <section id="case-study" className={styles.section} aria-labelledby="case-study-heading">
        <div className={styles.caseStudyGrid}>
          <aside className={styles.caseSticky}>
            <span className={styles.eyebrow}>
              <span className={styles.eyebrowLine} aria-hidden="true" />
              06 · {FEATURED_CASE_STUDY.eyebrow}
            </span>
            <h2 id="case-study-heading" className={styles.caseTitle}>
              {FEATURED_CASE_STUDY.title}
            </h2>

            <div className={styles.metaRow}>
              <span className={styles.metaLabel}>Role</span>
              <span className={styles.metaValue}>{FEATURED_CASE_STUDY.role}</span>
            </div>
            <div className={styles.metaRow}>
              <span className={styles.metaLabel}>Category · Year</span>
              <span className={styles.metaValue}>
                {FEATURED_CASE_STUDY.category} · {FEATURED_CASE_STUDY.year}
              </span>
            </div>

            <div className={styles.tagRow}>
              {FEATURED_CASE_STUDY.stack.map((tech) => (
                <span key={tech} className={styles.techTag}>
                  {tech}
                </span>
              ))}
            </div>

            <p className={styles.caseNote}>{FEATURED_CASE_STUDY.note}</p>
          </aside>

          <div className={styles.caseChapters}>
            {FEATURED_CASE_STUDY.chapters.map((chapter) => (
              <Reveal key={chapter.id}>
                <GlassCard
                  accent={chapter.id === 'decisions' ? 'sakura' : 'cobalt'}
                  backLayer={false}
                  contentClassName={styles.chapterBody}
                >
                  <div className={styles.chapterHeader}>
                    <span className={styles.chapterNum}>{chapter.number}</span>
                    <h3 className={styles.chapterTitle}>{chapter.title}</h3>
                  </div>

                  {chapter.body?.map((para, i) => (
                    <p key={i} className={styles.chapterText}>
                      {para}
                    </p>
                  ))}

                  {chapter.bullets && (
                    <ul className={styles.expHighlights} style={{ gridTemplateColumns: '1fr' }}>
                      {chapter.bullets.map((b) => (
                        <li key={b} className={styles.expBullet}>
                          {b}
                        </li>
                      ))}
                    </ul>
                  )}

                  {chapter.decisions && (
                    <div className={styles.decisionGrid}>
                      {chapter.decisions.map((decision) => (
                        <div key={decision.label} className={styles.decisionNote}>
                          <span className={styles.decisionLabel}>{decision.label}</span>
                          <p className={styles.chapterText}>{decision.text}</p>
                        </div>
                      ))}
                    </div>
                  )}

                  {chapter.flowSteps && (
                    <div className={styles.flowStrip} aria-label="Authentication module flow">
                      {chapter.flowSteps.map((step, idx) => (
                        <span key={step} style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                          <span className={styles.flowNode}>{step}</span>
                          {idx < chapter.flowSteps.length - 1 && (
                            <span className={styles.flowArrow} aria-hidden="true">
                              →
                            </span>
                          )}
                        </span>
                      ))}
                    </div>
                  )}
                </GlassCard>
              </Reveal>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
