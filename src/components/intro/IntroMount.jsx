'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { mountIntro } from '@/intro-engine/main';
import { isMobileDevice } from '@/lib/device-detect';
import ChoiceScreen from '@/components/choice-screen/ChoiceScreen';

export default function IntroMount() {
  const containerRef = useRef(null);
  const router = useRouter();
  const [finished, setFinished] = useState(false);

  useEffect(() => {
    if (finished || !containerRef.current) return undefined;

    const handleFinish = () => {
      if (isMobileDevice(window)) {
        router.replace('/portfolio?mobile=1');
        return;
      }
      setFinished(true);
    };

    const instance = mountIntro(containerRef.current, {
      onFinish: handleFinish,
    });

    return () => {
      if (instance && typeof instance.destroy === 'function') {
        instance.destroy();
      }
    };
  }, [finished, router]);

  if (finished) {
    return <ChoiceScreen />;
  }

  return (
    <div
      ref={containerRef}
      style={{
        position: 'fixed',
        inset: 0,
        width: '100vw',
        height: '100dvh',
        background: '#000000',
        overflow: 'hidden',
      }}
      aria-label="Interactive intro sequence"
    />
  );
}
