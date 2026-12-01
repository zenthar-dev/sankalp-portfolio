import { SITE_CONFIG } from '@/config/site';
import '@/styles/globals.css';

export const metadata = {
  title: {
    default: SITE_CONFIG.name,
    template: `%s | ${SITE_CONFIG.name}`,
  },
  description: SITE_CONFIG.description,
  metadataBase: new URL(SITE_CONFIG.baseUrl),

  // Open Graph (social link previews — Facebook, LinkedIn, Discord, etc.)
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
    images: ['/images/og-cover.webp'], // same image, Twitter will crop
    // creator: '@your-handle', // TODO: uncomment and fill in
  },

  // Misc
  robots: {
    index: true,
    follow: true,
  },
};

export const viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 5, // allow pinch-zoom; never lock to 1 — accessibility requirement
  themeColor: '#0a0a0a',
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
