import { connection } from 'next/server';
import { notFound } from 'next/navigation';
import { colors } from '@/config/theme';
import QualityTierReadout from './QualityTierReadout';
import styles from './design-check.module.css';

export const metadata = {
  title: {
    absolute: 'Design Check',
  },
  description: 'Internal verification sheet for comic-night design tokens and 2D game tiers.',
  robots: {
    index: false,
    follow: false,
  },
};

const CORE_SWATCHES = [
  { cssVar: '--color-night', jsKey: 'colors.night', hex: colors.night, note: 'Main night-blue background' },
  {
    cssVar: '--color-skyline-far',
    jsKey: 'colors.skylineFar',
    hex: colors.skylineFar,
    note: 'Far skyline / card surface',
  },
  {
    cssVar: '--color-skyline-near',
    jsKey: 'colors.skylineNear',
    hex: colors.skylineNear,
    note: 'Near skyline / raised surface',
  },
  {
    cssVar: '--color-red',
    jsKey: 'colors.red',
    hex: colors.red,
    note: 'Hero red, key actions, danger',
  },
  {
    cssVar: '--color-blue',
    jsKey: 'colors.blue',
    hex: colors.blue,
    note: 'Hero blue, secondary, UI frames',
  },
  {
    cssVar: '--color-paper',
    jsKey: 'colors.paper',
    hex: colors.paper,
    note: 'Comic paper, captions, readable text',
  },
  {
    cssVar: '--color-ink',
    jsKey: 'colors.ink',
    hex: colors.ink,
    note: 'Outlines and hard offset shadows',
  },
  {
    cssVar: '--color-burst',
    jsKey: 'colors.burst',
    hex: colors.burst,
    note: 'Sound effects and highlights (sparingly)',
  },
];

const SEMANTIC_SWATCHES = [
  { cssVar: '--color-bg', aliasOf: '--color-night' },
  { cssVar: '--color-surface', aliasOf: '--color-skyline-far' },
  { cssVar: '--color-surface-raised', aliasOf: '--color-skyline-near' },
  { cssVar: '--color-text', aliasOf: '--color-paper' },
  { cssVar: '--color-text-muted', aliasOf: 'rgba(245, 241, 232, 0.72)' },
  { cssVar: '--color-border', aliasOf: '--color-ink' },
];

const TYPE_STEPS = [
  { token: '--text-5xl', sample: 'Display 5XL — Cover Title' },
  { token: '--text-4xl', sample: 'Display 4XL — Section Lead' },
  { token: '--text-3xl', sample: 'Heading 3XL — Issue Header' },
  { token: '--text-2xl', sample: 'Heading 2XL — Sub-section' },
  { token: '--text-xl', sample: 'Title XL — Panel Headline' },
  { token: '--text-lg', sample: 'Lead LG — Intro caption copy' },
  { token: '--text-base', sample: 'Body Base — Readable portfolio copy' },
  { token: '--text-sm', sample: 'Small SM — Metadata and badges' },
  { token: '--text-xs', sample: 'Extra Small XS — Monospace captions' },
];

const SPACING_STEPS = [
  { token: '--space-1', px: '4px' },
  { token: '--space-2', px: '8px' },
  { token: '--space-3', px: '12px' },
  { token: '--space-4', px: '16px' },
  { token: '--space-5', px: '20px' },
  { token: '--space-6', px: '24px' },
  { token: '--space-8', px: '32px' },
  { token: '--space-10', px: '40px' },
  { token: '--space-12', px: '48px' },
  { token: '--space-16', px: '64px' },
  { token: '--space-20', px: '80px' },
  { token: '--space-24', px: '96px' },
];

const RADII_STEPS = [
  { token: '--radius-sm', value: '4px' },
  { token: '--radius-md', value: '8px' },
  { token: '--radius-lg', value: '16px' },
  { token: '--radius-full', value: '9999px' },
];

export default async function DesignCheckPage() {
  // Read runtime env per request so production builds hide this page unless SHOW_DESIGN_CHECK=true.
  await connection();
  if (process.env.NODE_ENV === 'production' && process.env.SHOW_DESIGN_CHECK !== 'true') {
    notFound();
  }

  return (
    <main className={styles.page}>
      <header className={styles.header}>
        <span className={styles.eyebrow}>Phase 0 · Internal Verification</span>
        <h1 className={styles.title}>Comic-Night Design Tokens &amp; Tier Check</h1>
        <p className={styles.subtitle}>
          Reference sheet verifying the night-blue comic palette, semantic aliases, comic panel
          shapes, fluid typography, spacing, motion durations, and 2D performance tier detection.
        </p>
      </header>

      <section className={styles.section} aria-labelledby="palette-heading">
        <h2 id="palette-heading" className={styles.sectionTitle}>
          1. Palette Swatches &amp; Semantic Aliases
        </h2>
        <div className={styles.grid}>
          {CORE_SWATCHES.map((swatch) => (
            <div key={swatch.cssVar} className={styles.card}>
              <div className={styles.swatch} style={{ backgroundColor: `var(${swatch.cssVar})` }} />
              <span className={styles.tokenName}>{swatch.cssVar}</span>
              <span className={styles.tokenMeta}>
                {swatch.hex} · {swatch.jsKey}
              </span>
              <span className={styles.tokenMeta}>{swatch.note}</span>
            </div>
          ))}
        </div>
        <div className={styles.grid}>
          {SEMANTIC_SWATCHES.map((item) => (
            <div key={item.cssVar} className={styles.card}>
              <div className={styles.swatch} style={{ backgroundColor: `var(${item.cssVar})` }} />
              <span className={styles.tokenName}>{item.cssVar}</span>
              <span className={styles.tokenMeta}>Alias: {item.aliasOf}</span>
            </div>
          ))}
        </div>
      </section>

      <section className={styles.section} aria-labelledby="surfaces-heading">
        <h2 id="surfaces-heading" className={styles.sectionTitle}>
          2. Text Colors on Each Background
        </h2>
        <div className={styles.surfaceSamples}>
          {[
            { name: '--color-night', hex: colors.night },
            { name: '--color-skyline-far', hex: colors.skylineFar },
            { name: '--color-skyline-near', hex: colors.skylineNear },
          ].map((surface) => (
            <div
              key={surface.name}
              className={styles.surfaceBox}
              style={{ backgroundColor: `var(${surface.name})` }}
            >
              <span className={styles.tokenMeta}>
                Background: {surface.name} ({surface.hex})
              </span>
              <p style={{ color: 'var(--color-text)' }}>
                Primary paper text (--color-text) stays crisp on every night-blue surface.
              </p>
              <p style={{ color: 'var(--color-text-muted)' }}>
                Muted paper text (--color-text-muted) handles captions and secondary metadata.
              </p>
            </div>
          ))}
        </div>
      </section>

      <section className={styles.section} aria-labelledby="comic-heading">
        <h2 id="comic-heading" className={styles.sectionTitle}>
          3. Comic Book Samples
        </h2>
        <div className={styles.comicGrid}>
          <div className={styles.comicPanelSample}>
            <span className={styles.tokenName}>Ink-Outlined Panel + Hard Shadow</span>
            <span className={styles.tokenMeta}>
              --outline-width (3px) · --outline-color · --shadow-comic
            </span>
          </div>

          <div className={styles.halftoneSample}>
            <span className={styles.tokenName}>Halftone Dot Texture</span>
            <span className={styles.tokenMeta}>--halftone-dot pattern at low opacity</span>
          </div>

          <div className={styles.angledOuter}>
            <div className={styles.angledPanel}>
              <span className={styles.tokenName}>Angled Comic Panel</span>
              <span className={styles.tokenMeta} style={{ color: 'var(--color-paper)' }}>
                clip-path: var(--panel-clip)
              </span>
            </div>
          </div>

          <div className={styles.burstWrapper}>
            <div className={styles.burstShape}>ZAP!</div>
          </div>
        </div>
      </section>

      <section className={styles.section} aria-labelledby="type-heading">
        <h2 id="type-heading" className={styles.sectionTitle}>
          4. Fluid Type Scale (System Stack Placeholders)
        </h2>
        <div className={styles.typeList}>
          {TYPE_STEPS.map((step) => (
            <div key={step.token} className={styles.typeRow}>
              <span className={styles.tokenMeta}>{step.token}</span>
              <p style={{ fontSize: `var(${step.token})`, lineHeight: 'var(--leading-tight)' }}>
                {step.sample}
              </p>
            </div>
          ))}
        </div>
      </section>

      <section className={styles.section} aria-labelledby="spacing-heading">
        <h2 id="spacing-heading" className={styles.sectionTitle}>
          5. Spacing Scale (4px Base)
        </h2>
        <div className={styles.spacingList}>
          {SPACING_STEPS.map((step) => (
            <div key={step.token} className={styles.spacingRow}>
              <span className={styles.tokenMeta}>
                {step.token} ({step.px})
              </span>
              <div className={styles.spacingBar} style={{ width: `var(${step.token})` }} />
            </div>
          ))}
        </div>
      </section>

      <section className={styles.section} aria-labelledby="radii-heading">
        <h2 id="radii-heading" className={styles.sectionTitle}>
          6. Border Radii
        </h2>
        <div className={styles.radiiGrid}>
          {RADII_STEPS.map((item) => (
            <div
              key={item.token}
              className={styles.radiusBox}
              style={{ borderRadius: `var(${item.token})` }}
            >
              {item.token} ({item.value})
            </div>
          ))}
        </div>
      </section>

      <section className={styles.section} aria-labelledby="motion-heading">
        <h2 id="motion-heading" className={styles.sectionTitle}>
          7. Motion Durations (Hover to Test)
        </h2>
        <div className={styles.motionGrid}>
          <button type="button" className={`${styles.motionButton} ${styles.motionFast}`}>
            <span className={styles.tokenName}>--duration-fast</span>
            <span className={styles.tokenMeta}>200ms · --ease-out</span>
          </button>
          <button type="button" className={`${styles.motionButton} ${styles.motionBase}`}>
            <span className={styles.tokenName}>--duration-base</span>
            <span className={styles.tokenMeta}>400ms · --ease-out</span>
          </button>
          <button type="button" className={`${styles.motionButton} ${styles.motionSlow}`}>
            <span className={styles.tokenName}>--duration-slow</span>
            <span className={styles.tokenMeta}>700ms · --ease-out</span>
          </button>
          <button type="button" className={`${styles.motionButton} ${styles.motionCinematic}`}>
            <span className={styles.tokenName}>--duration-cinematic</span>
            <span className={styles.tokenMeta}>1000ms · --ease-in-out</span>
          </button>
        </div>
      </section>

      <section className={styles.section} aria-labelledby="quality-heading">
        <h2 id="quality-heading" className={styles.sectionTitle}>
          8. 2D Performance Tier Detection
        </h2>
        <QualityTierReadout />
      </section>
    </main>
  );
}
