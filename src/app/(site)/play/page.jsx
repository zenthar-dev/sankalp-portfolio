import Link from 'next/link';
import { SITE_CONFIG } from '@/config/site';
import PlayClient from './PlayClient';
import styles from './play.module.css';

export const metadata = {
  title: 'Play',
  description: 'Interactive 2D comic portfolio sandbox.',
};

export default function PlayPage() {
  return (
    <main className={styles.viewport}>
      <header className={styles.topBar}>
        <div className={styles.gameLabel}>
          <span>{SITE_CONFIG.gameTitle}</span>
          <Link href="/" className={styles.titleLink}>
            Title
          </Link>
        </div>

        <Link href="/portfolio" className={styles.quickViewLink}>
          Quick view
        </Link>
      </header>

      <PlayClient />
    </main>
  );
}
