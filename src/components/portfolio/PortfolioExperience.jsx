import Link from 'next/link';
import { NAV_SECTIONS, PROFILE } from '@/data/portfolio';
import FilamentNav from './FilamentNav';
import KitsuneMark from './KitsuneMark';
import SakuraBackdrop from './SakuraBackdrop';
import HeroSection from './sections/HeroSection';
import AboutSection from './sections/AboutSection';
import SkillsSection from './sections/SkillsSection';
import ExperienceSection from './sections/ExperienceSection';
import ProjectsSection from './sections/ProjectsSection';
import CaseStudySection from './sections/CaseStudySection';
import BeyondCodeSection from './sections/BeyondCodeSection';
import ContactSection from './sections/ContactSection';
import PortfolioFooter from './sections/PortfolioFooter';
import prim from './primitives.module.css';
import styles from './sections/sections.module.css';

export default function PortfolioExperience() {
  return (
    <div className={prim.root}>
      <SakuraBackdrop />
      <FilamentNav sections={NAV_SECTIONS} />

      <header className={styles.header}>
        <div className={styles.headerInner}>
          <a href="#intro" className={styles.brand}>
            <KitsuneMark size={26} strokeWidth={1.8} />
            <span>{PROFILE.brand}</span>
          </a>

          <nav className={styles.navList} aria-label="Primary sections">
            {NAV_SECTIONS.filter((s) =>
              ['about', 'skills', 'experience', 'projects', 'case-study', 'contact'].includes(s.id),
            ).map((section) => (
              <a key={section.id} href={`#${section.id}`} className={styles.navLink}>
                {section.label}
              </a>
            ))}
          </nav>

          <Link href="/select" className={styles.selectorLink}>
            ← Views
          </Link>
        </div>
      </header>

      <main className={styles.content}>
        <HeroSection />
        <div className={styles.divider} aria-hidden="true" />
        <AboutSection />
        <div className={styles.divider} aria-hidden="true" />
        <SkillsSection />
        <div className={styles.divider} aria-hidden="true" />
        <ExperienceSection />
        <div className={styles.divider} aria-hidden="true" />
        <ProjectsSection />
        <CaseStudySection />
        <BeyondCodeSection />
        <div className={styles.divider} aria-hidden="true" />
        <ContactSection />
      </main>

      <PortfolioFooter />
    </div>
  );
}
