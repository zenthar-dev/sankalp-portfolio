'use client';

import dynamic from 'next/dynamic';

const IntroMount = dynamic(() => import('./IntroMount'), {
  ssr: false,
  loading: () => (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        background: '#000000',
      }}
      aria-hidden="true"
    />
  ),
});

export default function IntroStage() {
  return <IntroMount />;
}
