/**
 * Site-wide configuration.
 * Base URL is read from the environment so it works on Vercel, localhost, etc.
 * Feature flags are all false by default — flip them when an experience is ready.
 */

export const SITE_CONFIG = {
  name: 'Spidey Portfolio',
  description:
    'A Spider-Man-inspired, cinematic personal portfolio — web-swinging through projects, skills, and beyond.',
  baseUrl: process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000',

  /**
   * Feature flags.
   * Set to true only when the corresponding experience is production-ready.
   */
  features: {
    enableIntro: false,       // Suit-up intro sequence
    enableSound: false,       // Ambient / interaction audio
    enableWebSwingNav: false, // Web-swinging page transitions
    enableSpiderSense: false, // Spider-sense hover effects
    enableCitySkyline: false, // 3-D city background
  },
};
