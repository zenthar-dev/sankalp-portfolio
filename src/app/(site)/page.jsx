import Link from 'next/link';
import { SITE_CONFIG } from '@/config/site';
import { about } from '@/content/about';
import { projects } from '@/content/projects';
import styles from './home.module.css';

export default function HomePage() {
  return (
    <main className={styles.main}>
      <section className={styles.panel} aria-labelledby="game-title">
        <span className={styles.badge}>Phase 0 · Title Screen</span>
        <h1 id="game-title" className={styles.title}>
          {SITE_CONFIG.gameTitle}
        </h1>
        <p className={styles.subtitle}>
          Interactive comic-book 2D portfolio by {about.name}. Jump into the game sandbox or skip
          straight to the full HTML portfolio.
        </p>

        <div className={styles.actions}>
          <Link href="/play" className={styles.playButton}>
            Play
          </Link>
          <Link href="/portfolio" className={styles.skipLink}>
            Skip to portfolio
          </Link>
        </div>

        <footer className={styles.meta}>
          <span>{about.tagline}</span>
          <span>{projects.length} featured projects</span>
        </footer>
      </section>
    </main>
  );
}
