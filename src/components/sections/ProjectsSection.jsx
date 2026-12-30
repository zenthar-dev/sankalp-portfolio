import { PROJECTS } from '@/content/portfolio';
import GlassCard from '@/components/ui/GlassCard';
import Reveal from '@/components/ui/Reveal';
import styles from './sections.module.css';

function ProjectPreviewArt({ variant }) {
  if (variant === 'auth-flow') {
    return (
      <svg viewBox="0 0 240 120" width="100%" height="100%" fill="none" aria-hidden="true">
        <rect x="14" y="24" width="60" height="72" rx="8" stroke="#4169E1" strokeOpacity="0.65" />
        <rect x="26" y="42" width="36" height="8" rx="4" fill="#F5F5F7" fillOpacity="0.22" />
        <rect x="26" y="56" width="36" height="8" rx="4" fill="#F5F5F7" fillOpacity="0.14" />
        <rect x="26" y="72" width="24" height="10" rx="5" fill="#4169E1" fillOpacity="0.55" />
        <path d="M74 60 H102" stroke="#E9A6C0" strokeWidth="1.5" strokeDasharray="3 3" />
        <circle cx="122" cy="60" r="18" stroke="#E9A6C0" strokeOpacity="0.7" />
        <path d="M115 60 L120 65 L130 55" stroke="#F5F5F7" strokeWidth="1.6" strokeLinecap="round" />
        <path d="M140 60 H166" stroke="#B9A6E8" strokeWidth="1.5" strokeDasharray="3 3" />
        <rect x="166" y="24" width="60" height="72" rx="8" stroke="#B9A6E8" strokeOpacity="0.65" />
        <rect x="178" y="40" width="36" height="6" rx="3" fill="#B9A6E8" fillOpacity="0.4" />
        <rect x="178" y="54" width="28" height="6" rx="3" fill="#F5F5F7" fillOpacity="0.18" />
        <rect x="178" y="68" width="32" height="6" rx="3" fill="#F5F5F7" fillOpacity="0.12" />
      </svg>
    );
  }
  if (variant === 'kanban') {
    return (
      <svg viewBox="0 0 240 120" width="100%" height="100%" fill="none" aria-hidden="true">
        {[18, 92, 166].map((x, idx) => (
          <g key={x}>
            <rect x={x} y="16" width="58" height="88" rx="6" stroke="#4169E1" strokeOpacity={0.3 + idx * 0.14} />
            <rect x={x + 8} y="26" width="42" height="14" rx="4" fill="#F5F5F7" fillOpacity="0.14" />
            <rect x={x + 8} y="46" width="42" height="18" rx="4" fill={idx === 1 ? '#E9A6C0' : '#4169E1'} fillOpacity="0.28" />
            <rect x={x + 8} y="70" width="34" height="12" rx="4" fill="#F5F5F7" fillOpacity="0.1" />
          </g>
        ))}
      </svg>
    );
  }
  if (variant === 'catalogue') {
    return (
      <svg viewBox="0 0 240 120" width="100%" height="100%" fill="none" aria-hidden="true">
        {[18, 86, 154].map((x, idx) => (
          <g key={x}>
            <rect x={x} y="16" width="56" height="88" rx="6" stroke="#B9A6E8" strokeOpacity="0.35" />
            <rect x={x + 7} y="23" width="42" height="44" rx="4" fill={idx === 1 ? '#E9A6C0' : '#172B55'} fillOpacity="0.45" />
            <rect x={x + 7} y="75" width="32" height="6" rx="3" fill="#F5F5F7" fillOpacity="0.26" />
            <rect x={x + 7} y="86" width="22" height="5" rx="2.5" fill="#4169E1" fillOpacity="0.5" />
          </g>
        ))}
      </svg>
    );
  }
  if (variant === 'weather-news') {
    return (
      <svg viewBox="0 0 240 120" width="100%" height="100%" fill="none" aria-hidden="true">
        <rect x="18" y="18" width="90" height="84" rx="8" stroke="#4169E1" strokeOpacity="0.45" />
        <circle cx="52" cy="52" r="14" stroke="#E9A6C0" strokeWidth="1.6" />
        <path d="M40 76 H86" stroke="#F5F5F7" strokeOpacity="0.28" strokeWidth="3" strokeLinecap="round" />
        <rect x="122" y="18" width="100" height="38" rx="6" stroke="#B9A6E8" strokeOpacity="0.38" />
        <rect x="132" y="30" width="60" height="6" rx="3" fill="#F5F5F7" fillOpacity="0.25" />
        <rect x="132" y="42" width="44" height="5" rx="2.5" fill="#F5F5F7" fillOpacity="0.14" />
        <rect x="122" y="64" width="100" height="38" rx="6" stroke="#4169E1" strokeOpacity="0.32" />
        <rect x="132" y="76" width="72" height="6" rx="3" fill="#F5F5F7" fillOpacity="0.2" />
        <rect x="132" y="88" width="48" height="5" rx="2.5" fill="#E9A6C0" fillOpacity="0.35" />
      </svg>
    );
  }
  if (variant === 'dashboard') {
    return (
      <svg viewBox="0 0 240 120" width="100%" height="100%" fill="none" aria-hidden="true">
        <rect x="16" y="16" width="208" height="88" rx="8" stroke="#4169E1" strokeOpacity="0.4" />
        <rect x="16" y="16" width="46" height="88" rx="8" fill="#172B55" fillOpacity="0.4" />
        {[34, 48, 62, 76].map((y, idx) => (
          <rect key={y} x="26" y={y} width="26" height="5" rx="2.5" fill={idx === 0 ? '#E9A6C0' : '#F5F5F7'} fillOpacity={idx === 0 ? 0.7 : 0.22} />
        ))}
        <rect x="76" y="28" width="60" height="30" rx="5" stroke="#4169E1" strokeOpacity="0.45" />
        <rect x="148" y="28" width="60" height="30" rx="5" stroke="#B9A6E8" strokeOpacity="0.4" />
        <path d="M78 88 L108 72 L138 80 L168 68 L206 76" stroke="#E9A6C0" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 240 120" width="100%" height="100%" fill="none" aria-hidden="true">
      <rect x="24" y="18" width="192" height="84" rx="8" stroke="#B9A6E8" strokeOpacity="0.4" />
      <rect x="42" y="34" width="104" height="8" rx="4" fill="#F5F5F7" fillOpacity="0.28" />
      <rect x="42" y="50" width="156" height="10" rx="4" fill="#172B55" fillOpacity="0.65" stroke="#4169E1" strokeOpacity="0.32" />
      <rect x="42" y="68" width="110" height="10" rx="4" fill="#172B55" fillOpacity="0.65" stroke="#4169E1" strokeOpacity="0.32" />
      <rect x="160" y="68" width="38" height="16" rx="8" fill="#E9A6C0" fillOpacity="0.45" />
    </svg>
  );
}

export default function ProjectsSection() {
  return (
    <section id="projects" className={styles.section} aria-labelledby="projects-heading">
      <Reveal>
        <div className={styles.sectionHeader}>
          <span className={styles.eyebrow}>
            <span className={styles.eyebrowLine} aria-hidden="true" />
            05 · Selected Projects
          </span>
          <h2 id="projects-heading" className={styles.sectionTitle}>
            Things I&apos;ve built and explored.
          </h2>
          <p className={styles.mutedLead}>
            Modules and interfaces I&apos;ve contributed to. Previews use restrained interface
            diagrams where production screenshots aren&apos;t yet attached.
          </p>
        </div>
      </Reveal>

      <div className={styles.projectsGrid}>
        {PROJECTS.map((project, idx) => (
          <Reveal key={project.slug} delayMs={(idx % 3) * 60}>
            <GlassCard
              accent={project.featured ? 'sakura' : 'cobalt'}
              contentClassName={styles.projectCardBody}
            >
              <div className={styles.projectPreview}>
                <ProjectPreviewArt variant={project.previewVariant} />
              </div>

              <div className={styles.projectMetaTop}>
                <span>{project.type}</span>
                <span>{project.year}</span>
              </div>

              <h3 className={styles.projectTitle}>{project.shortTitle}</h3>
              <p className={styles.projectRole}>{project.role}</p>
              <p className={styles.projectSummary}>{project.summary}</p>

              <div className={styles.tagRow}>
                {project.technologies.map((tech) => (
                  <span key={tech} className={styles.techTag}>
                    {tech}
                  </span>
                ))}
              </div>

              {(project.caseStudyAnchor || project.links.github || project.links.live) && (
                <div className={styles.projectLinks}>
                  {project.caseStudyAnchor && (
                    <a href={project.caseStudyAnchor} className={styles.projectLink}>
                      Read case study →
                    </a>
                  )}
                  {project.links.github && (
                    <a
                      href={project.links.github}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={styles.projectLink}
                    >
                      GitHub ↗
                    </a>
                  )}
                  {project.links.live && (
                    <a
                      href={project.links.live}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={styles.projectLink}
                    >
                      Live ↗
                    </a>
                  )}
                </div>
              )}
            </GlassCard>
          </Reveal>
        ))}
      </div>
    </section>
  );
}
