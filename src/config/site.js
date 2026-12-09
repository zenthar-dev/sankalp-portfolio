/**
 * Site-wide configuration.
 * Base URL is read from the environment so it works on Vercel, localhost, etc.
 * Keep public-facing titles and descriptions original (placeholder copy only in Phase 0).
 */

export const SITE_CONFIG = {
  name: 'Your Name | Portfolio',
  gameTitle: 'UNTITLED GAME',
  description:
    'An interactive 2D comic-style portfolio game with an accessible HTML quick-view showcase.',
  baseUrl: process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000',

  /**
   * Feature flags.
   * Keep existing legacy flags for reference alongside active Phase 0 game flags.
   */
  features: {
    enableGame: true, // Phase 0+ Phaser game route (/play)
    soundDefault: false, // Game audio off by default
    enableIntro: false, // Phase 1 intro sequence
    enableSound: false, // Ambient / interaction audio
    enableWebSwingNav: false, // Legacy flag (retained)
    enableSpiderSense: false, // Legacy flag (retained)
    enableCitySkyline: false, // Legacy flag (retained)
  },
};
