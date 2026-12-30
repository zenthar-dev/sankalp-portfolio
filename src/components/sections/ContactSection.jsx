'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { CONTACT } from '@/content/portfolio';
import GlassCard from '@/components/ui/GlassCard';
import LiquidButton from '@/components/ui/LiquidButton';
import Reveal from '@/components/ui/Reveal';
import styles from './sections.module.css';

export default function ContactSection() {
  const [feedback, setFeedback] = useState('');
  const timerRef = useRef(0);

  const handleCopyEmail = useCallback(async () => {
    if (!CONTACT.email) {
      setFeedback('Add your email address in src/content/portfolio.js to enable copying.');
    } else {
      try {
        await navigator.clipboard.writeText(CONTACT.email);
        setFeedback(`Copied ${CONTACT.email} to clipboard.`);
      } catch {
        setFeedback(`Email: ${CONTACT.email}`);
      }
    }
    if (timerRef.current) window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(() => setFeedback(''), 4000);
  }, []);

  useEffect(() => {
    return () => {
      if (timerRef.current) window.clearTimeout(timerRef.current);
    };
  }, []);

  return (
    <section id="contact" className={styles.section} aria-labelledby="contact-heading">
      <Reveal>
        <GlassCard accent="sakura" contentClassName={styles.contactCardBody}>
          <div className={styles.sectionHeader} style={{ marginBottom: 0 }}>
            <span className={styles.eyebrow}>
              <span className={styles.eyebrowLine} aria-hidden="true" />
              08 · Contact
            </span>
            <h2 id="contact-heading" className={styles.sectionTitle}>
              {CONTACT.heading}
            </h2>
            <p className={styles.mutedLead}>{CONTACT.body}</p>
          </div>

          <div className={styles.contactActions}>
            <LiquidButton onClick={handleCopyEmail}>
              {CONTACT.email ? 'Copy Email Address' : 'Copy Email (Editable)'}
            </LiquidButton>

            {CONTACT.email && (
              <LiquidButton href={`mailto:${CONTACT.email}`} variant="secondary">
                Send Email ↗
              </LiquidButton>
            )}

            {CONTACT.socials.map(
              (social) =>
                social.url && (
                  <LiquidButton
                    key={social.label}
                    href={social.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    variant="secondary"
                  >
                    {social.label} ↗
                  </LiquidButton>
                ),
            )}
          </div>

          {feedback && (
            <p role="status" aria-live="polite" className={styles.contactFeedback}>
              {feedback}
            </p>
          )}

          <div className={styles.contactMeta}>
            <span>Email: {CONTACT.email || CONTACT.emailPlaceholder}</span>
            {CONTACT.socials.map((s) => (
              <span key={s.label}>
                {s.label}: {s.url || s.handle}
              </span>
            ))}
          </div>
        </GlassCard>
      </Reveal>
    </section>
  );
}
