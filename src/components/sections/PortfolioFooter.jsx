import Link from 'next/link';
import { CONTACT, NAV_SECTIONS, PROFILE } from '@/content/portfolio';
import styles from './sections.module.css';

export default function PortfolioFooter() {
  const year = new Date().getFullYear();

  return (
    <footer className={styles.footer}>
      <div className={styles.footerInner}>
        <div>
          <p style={{ color: 'var(--z-white)', fontWeight: 600 }}>
            {PROFILE.name} / {PROFILE.brand}
          </p>
          <p className={styles.footerLine}>
            {PROFILE.role} · Built with curiosity, logic, and a little imagination.
          </p>
        </div>

        <nav className={styles.footerLinks} aria-label="Footer navigation">
          {NAV_SECTIONS.slice(0, 5).map((item) => (
            <a key={item.id} href={`#${item.id}`} className={styles.navLink}>
              {item.label}
            </a>
          ))}
          <Link href="/select" className={styles.navLink}>
            Selector
          </Link>
          {CONTACT.socials
            .filter((s) => s.url)
            .map((s) => (
              <a
                key={s.label}
                href={s.url}
                target="_blank"
                rel="noopener noreferrer"
                className={styles.navLink}
              >
                {s.label}
              </a>
            ))}
        </nav>

        <p className={styles.footerLine}>© {year} {PROFILE.name}</p>
      </div>
    </footer>
  );
}
