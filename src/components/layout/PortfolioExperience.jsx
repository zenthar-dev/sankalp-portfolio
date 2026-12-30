import Link from 'next/link';
import { NAV_SECTIONS, PROFILE } from '@/content/portfolio';
import FilamentNav from '@/components/ui/FilamentNav';
import KitsuneMark from '@/components/ui/KitsuneMark';
import SakuraBackdrop from '@/features/sakura-background/SakuraBackdrop';
import HeroSection from '@/features/greeting/HeroSection';
import AboutSection from '@/components/sections/AboutSection';
import SkillsSection from '@/features/skills-cards/SkillsSection';
import ExperienceSection from '@/components/sections/ExperienceSection';
import ProjectsSection from '@/components/sections/ProjectsSection';
import CaseStudySection from '@/features/case-study/CaseStudySection';
import BeyondCodeSection from '@/components/sections/BeyondCodeSection';
import ContactSection from '@/components/sections/ContactSection';
import PortfolioFooter from '@/components/sections/PortfolioFooter';
import prim from '@/components/ui/primitives.module.css';
import styles from '@/components/sections/sections.module.css';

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
