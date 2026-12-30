import { SITE_CONFIG } from '@/config/site';
import { colors } from '@/config/theme';
import '@/styles/globals.css';

export const metadata = {
  title: {
    default: SITE_CONFIG.name,
    template: '%s | Your Name',
  },
  description: SITE_CONFIG.description,
  metadataBase: new URL(SITE_CONFIG.baseUrl),

  // Open Graph (social link previews — LinkedIn, Discord, etc.)
  openGraph: {
    type: 'website',
    siteName: SITE_CONFIG.name,
    title: SITE_CONFIG.name,
    description: SITE_CONFIG.description,
    url: SITE_CONFIG.baseUrl,
    images: [
      {
        url: '/images/og-cover.webp', // TODO: create this image before launch
        width: 1200,
        height: 630,
        alt: `${SITE_CONFIG.name} — open graph cover`,
      },
    ],
  },

  // Twitter / X card
  twitter: {
    card: 'summary_large_image',
    title: SITE_CONFIG.name,
    description: SITE_CONFIG.description,
    images: ['/images/og-cover.webp'],
  },

  robots: {
    index: true,
    follow: true,
  },
};

export const viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 5, // allow pinch-zoom; never lock to 1 — accessibility requirement
  themeColor: colors.night,
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <head>
        <link
          href="https://fonts.googleapis.com/css2?family=Space+Grotesk:wght@400;500;600;700&family=Oxanium:wght@500;600;700;800&family=JetBrains+Mono:wght@400;500;600&family=Cinzel:wght@500;600;700&family=Sedgwick+Ave+Display&family=Passero+One&family=Grenze+Gotisch:wght@700;800;900&family=Sora:wght@400;500;600;700&family=Lekton:wght@400;700&display=swap"
          rel="stylesheet"
        />
      </head>
      <body>{children}</body>
    </html>
  );
}
