'use client';

import { useEffect, useRef } from 'react';
import { getPerformanceTier, prefersReducedMotion } from '@/lib/quality-tier';

/**
 * Client-only Phaser host component.
 * Dynamically imports `phaser` inside `useEffect` so it never executes on the
 * server or enters non-`/play` bundles, and stays safe under React Strict Mode.
 */
export default function GameCanvas({ className }) {
  const containerRef = useRef(null);

  useEffect(() => {
    let cancelled = false;
    let gameInstance = null;
    const container = containerRef.current;

    async function initPhaser() {
      if (!container) return;

      // Defensive cleanup in case an interrupted Strict Mode pass left DOM nodes behind.
      container.replaceChildren();

      const [phaserModule, { createGameConfig }] = await Promise.all([
        import('phaser'),
        import('./config/game-config'),
      ]);

      if (cancelled || !container) return;

      const Phaser = phaserModule.default ?? phaserModule;
      const tier = getPerformanceTier();
      const reducedMotion = prefersReducedMotion();

      const config = createGameConfig({
        Phaser,
        parent: container,
        tier,
        reducedMotion,
      });

      gameInstance = new Phaser.Game(config);
    }

    initPhaser();

    return () => {
      cancelled = true;
      if (gameInstance) {
        gameInstance.destroy(true);
        gameInstance = null;
      }
      if (container) {
        container.replaceChildren();
      }
    };
  }, []);

  return (
    <div
      ref={containerRef}
      className={className}
      aria-label="Interactive 2D comic portfolio game canvas"
      style={{
        width: '100%',
        height: '100%',
        touchAction: 'none',
      }}
    />
  );
}
