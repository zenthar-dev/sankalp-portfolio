import Link from 'next/link';

export const metadata = {
  title: 'Experienced View — Coming Soon | Zenthar',
  description: 'The immersive 3D Experienced View is currently in development.',
};

export default function ExperiencedPage() {
  return (
    <main
      style={{
        minHeight: '100dvh',
        background: '#08090D',
        color: '#F5F5F7',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: '16px',
        padding: '24px',
        textAlign: 'center',
        fontFamily: "'Space Grotesk', system-ui, sans-serif",
      }}
    >
      <p
        style={{
          fontFamily: "'JetBrains Mono', ui-monospace, monospace",
          fontSize: '0.75rem',
          letterSpacing: '0.14em',
          textTransform: 'uppercase',
          color: '#E9A6C0',
        }}
      >
        Coming Soon
      </p>
      <h1 style={{ fontFamily: "'Oxanium', system-ui, sans-serif", fontSize: '2.2rem' }}>
        Experienced View
      </h1>
      <p style={{ color: '#A2A5B0', maxWidth: '46ch' }}>
        The immersive 3D Experienced View is currently in development.
      </p>
      <div style={{ display: 'flex', gap: '12px', marginTop: '8px' }}>
        <Link
          href="/normal"
          style={{
            padding: '10px 20px',
            borderRadius: '9999px',
            border: '1px solid rgba(65, 105, 225, 0.5)',
            color: '#F5F5F7',
            textDecoration: 'none',
          }}
        >
          Open Normal View
        </Link>
        <Link
          href="/select"
          style={{
            padding: '10px 20px',
            borderRadius: '9999px',
            border: '1px solid rgba(245, 245, 247, 0.18)',
            color: '#A2A5B0',
            textDecoration: 'none',
          }}
        >
          Back to Selector
        </Link>
      </div>
    </main>
  );
}
