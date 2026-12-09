import Link from 'next/link';
import { about } from '@/content/about';
import { projects } from '@/content/projects';
import { socials } from '@/content/socials';
import styles from './portfolio.module.css';

export const metadata = {
  title: 'Portfolio Quick View',
  description: 'Accessible HTML overview of projects, background, and contact links.',
};

export default function PortfolioPage() {
  return (
    <main className={styles.page}>
      <nav className={styles.topBar} aria-label="Portfolio navigation">
        <div className={styles.navLinks}>
          <Link href="/" className={styles.navLink}>
            Title
          </Link>
          <Link href="/about" className={styles.navLink}>
            About
          </Link>
          <Link href="/projects" className={styles.navLink}>
            Projects
          </Link>
          <Link href="/contact" className={styles.navLink}>
            Contact
          </Link>
        </div>
        <Link href="/play" className={styles.playCta}>
          Play Game
        </Link>
      </nav>

      <header className={styles.hero}>
        <span className={styles.eyebrow}>Quick View · Plain HTML Portfolio</span>
        <h1 className={styles.title}>{about.name}</h1>
        <p className={styles.tagline}>{about.tagline}</p>
        <p className={styles.cardSummary}>{about.bio}</p>
      </header>

      <section className={styles.section} aria-labelledby="projects-overview">
        <div className={styles.sectionHeader}>
          <h2 id="projects-overview" className={styles.sectionTitle}>
            Projects ({projects.length})
          </h2>
          <Link href="/projects" className={styles.moreLink}>
            View all projects →
          </Link>
        </div>

        <div className={styles.grid}>
          {projects.map((project) => (
            <article key={project.slug} className={styles.card}>
              <Link href={`/projects/${project.slug}`} className={styles.cardTitle}>
                <h3>{project.title}</h3>
              </Link>
              <p className={styles.cardSummary}>{project.summary}</p>
              <ul className={styles.tags}>
                {project.tags.map((tag) => (
                  <li key={tag} className={styles.tag}>
                    {tag}
                  </li>
                ))}
              </ul>
            </article>
          ))}
        </div>
      </section>

      <section className={styles.section} aria-labelledby="socials-overview">
        <div className={styles.sectionHeader}>
          <h2 id="socials-overview" className={styles.sectionTitle}>
            Connect &amp; Contact
          </h2>
          <Link href="/contact" className={styles.moreLink}>
            Contact page →
          </Link>
        </div>

        <ul className={styles.socialList}>
          {socials.map((social) => (
            <li key={social.platform}>
              <a
                href={social.url}
                target="_blank"
                rel="noopener noreferrer"
                className={styles.socialLink}
              >
                {social.platform} — {social.handle}
              </a>
            </li>
          ))}
        </ul>
      </section>
    </main>
  );
}
