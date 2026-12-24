'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { isMobileDevice } from '@/lib/device-detect';
import { useReducedMotion } from '@/hooks/useReducedMotion';
import { mulberry32 } from '@/intro-engine/core/math';
import styles from './ChoiceScreen.module.css';

export default function ChoiceScreen() {
  const router = useRouter();
  const reducedMotion = useReducedMotion();
  const [toastOpen, setToastOpen] = useState(false);

  const particleCanvasRef = useRef(null);
  const expCardRef = useRef(null);
  const normCardRef = useRef(null);
  const expSparkRef = useRef(null);
  const normSparkRef = useRef(null);
  const expRingRef = useRef(null);
  const normRingRef = useRef(null);
  const toastTimerRef = useRef(0);

  useEffect(() => {
    if (isMobileDevice(window)) {
      router.replace('/portfolio?mobile=1');
    }
    return () => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    };
  }, [router]);

  // Sparse, edge-weighted atmospheric purple particle field
  useEffect(() => {
    const canvas = particleCanvasRef.current;
    if (!canvas) return undefined;
    const ctx = canvas.getContext('2d');
    const rng = mulberry32(0x5A454E54);
    const palette = [
      [121, 40, 202],
      [182, 107, 255],
      [107, 78, 132],
    ];

    let width = 0;
    let height = 0;
    let particles = [];
    let targetMouseX = 0;
    let targetMouseY = 0;
    let currentMouseX = 0;
    let currentMouseY = 0;
    let rafId = 0;

    function createParticle() {
      let nx = rng();
      let ny = rng();
      for (let i = 0; i < 6; i++) {
        const dx = nx - 0.5;
        const dy = ny - 0.52;
        if (Math.hypot(dx, dy) > 0.3 || rng() < 0.18) break;
        nx = rng();
        ny = rng();
      }
      const color = palette[Math.floor(rng() * palette.length)];
      const angle = rng() * Math.PI * 2;
      const speed = 0.04 + rng() * 0.1;
      return {
        x: nx * width,
        y: ny * height,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        radius: 1.0 + rng() * 1.5,
        baseAlpha: 0.14 + rng() * 0.24,
        twinkleSpeed: 0.0004 + rng() * 0.0009,
        twinklePhase: rng() * Math.PI * 2,
        swayPhase: rng() * Math.PI * 2,
        depth: 0.4 + rng() * 0.6,
        color,
      };
    }

    function resize() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const count = width < 768 ? 18 : 36;
      particles = Array.from({ length: count }, createParticle);
    }

    function draw(time, animate) {
      ctx.clearRect(0, 0, width, height);
      if (animate) {
        currentMouseX += (targetMouseX - currentMouseX) * 0.04;
        currentMouseY += (targetMouseY - currentMouseY) * 0.04;
      }
      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        if (animate) {
          p.x += p.vx + Math.sin(time * 0.0003 + p.swayPhase) * 0.03;
          p.y += p.vy + Math.cos(time * 0.00025 + p.swayPhase) * 0.03;
          if (p.x < -16) p.x = width + 16;
          if (p.x > width + 16) p.x = -16;
          if (p.y < -16) p.y = height + 16;
          if (p.y > height + 16) p.y = -16;
        }
        const px = p.x + currentMouseX * 8 * p.depth;
        const py = p.y + currentMouseY * 8 * p.depth;
        const centerDist = Math.hypot(px / width - 0.5, py / height - 0.52);
        const edgeFactor = Math.min(1, Math.max(0.22, (centerDist - 0.12) / 0.34));
        const twinkle = animate ? 0.65 + 0.35 * Math.sin(time * p.twinkleSpeed + p.twinklePhase) : 0.85;
        const alpha = p.baseAlpha * edgeFactor * twinkle;
        const [r, g, b] = p.color;
        const glowRadius = p.radius * 3.4;
        const grad = ctx.createRadialGradient(px, py, 0, px, py, glowRadius);
        grad.addColorStop(0, `rgba(${r}, ${g}, ${b}, ${alpha.toFixed(3)})`);
        grad.addColorStop(0.45, `rgba(${r}, ${g}, ${b}, ${(alpha * 0.35).toFixed(3)})`);
        grad.addColorStop(1, `rgba(${r}, ${g}, ${b}, 0)`);
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(px, py, glowRadius, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    const onResize = () => {
      resize();
      if (reducedMotion) draw(0, false);
    };
    const onPointerMove = (e) => {
      targetMouseX = (e.clientX / (width || 1) - 0.5) * 2;
      targetMouseY = (e.clientY / (height || 1) - 0.5) * 2;
    };

    resize();
    window.addEventListener('resize', onResize);

    if (!reducedMotion) {
      window.addEventListener('pointermove', onPointerMove, { passive: true });
      const tick = (time) => {
        draw(time, true);
        rafId = requestAnimationFrame(tick);
      };
      rafId = requestAnimationFrame(tick);
    } else {
      draw(0, false);
    }

    return () => {
      window.removeEventListener('resize', onResize);
      window.removeEventListener('pointermove', onPointerMove);
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, [reducedMotion]);

  // Metal-friction spark particles at the leading tip of each card's orbiting border light
  useEffect(() => {
    if (reducedMotion) return undefined;
    const rng = mulberry32(0x53504152);
    const pad = 16;
    const items = [
      { card: expCardRef.current, canvas: expSparkRef.current, ring: expRingRef.current },
      { card: normCardRef.current, canvas: normSparkRef.current, ring: normRingRef.current },
    ]
      .filter((x) => x.card && x.canvas && x.ring)
      .map((x) => ({ ...x, ctx: x.canvas.getContext('2d'), sparks: [], w: 0, h: 0 }));

    function sync() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      items.forEach((item) => {
        item.w = item.card.offsetWidth;
        item.h = item.card.offsetHeight;
        const w = item.w + pad * 2;
        const h = item.h + pad * 2;
        item.canvas.width = Math.floor(w * dpr);
        item.canvas.height = Math.floor(h * dpr);
        item.canvas.style.width = `${w}px`;
        item.canvas.style.height = `${h}px`;
        item.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      });
    }

    function getTip(w, h, angleDeg) {
      const rad = (angleDeg * Math.PI) / 180;
      const dx = Math.sin(rad);
      const dy = -Math.cos(rad);
      const cx = w * 0.5;
      const cy = h * 0.5;
      const verts = [
        [24, 0], [w - 8, 0], [w, 8], [w, h - 24],
        [w - 24, h], [8, h], [0, h - 8], [0, 24],
      ];
      for (let i = 0; i < verts.length; i++) {
        const [ax, ay] = verts[i];
        const [bx, by] = verts[(i + 1) % verts.length];
        const ex = bx - ax;
        const ey = by - ay;
        const denom = dx * ey - dy * ex;
        if (Math.abs(denom) < 1e-6) continue;
        const rx = ax - cx;
        const ry = ay - cy;
        const t = (rx * ey - ry * ex) / denom;
        const u = (rx * dy - ry * dx) / denom;
        if (t > 0 && u >= -0.002 && u <= 1.002) {
          const len = Math.hypot(ex, ey) || 1;
          return { x: cx + t * dx, y: cy + t * dy, tx: ex / len, ty: ey / len, nx: ey / len, ny: -ex / len };
        }
      }
      return null;
    }

    let rafId = 0;
    function tickSparks(now) {
      items.forEach((item) => {
        const { ctx, w, h, ring, sparks } = item;
        if (!w || !h) return;
        ctx.clearRect(0, 0, w + pad * 2, h + pad * 2);
        const raw = getComputedStyle(ring).getPropertyValue('--border-angle').trim();
        const parsed = Number.parseFloat(raw);
        const borderAngle = Number.isNaN(parsed) ? ((now % 6000) / 6000) * 360 : parsed;
        const tip = getTip(w, h, (borderAngle + 330) % 360);

        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        if (tip) {
          const ox = tip.x + pad;
          const oy = tip.y + pad;
          const flare = ctx.createRadialGradient(ox, oy, 0, ox, oy, 5.5);
          flare.addColorStop(0, 'rgba(255, 255, 255, 1)');
          flare.addColorStop(0.4, 'rgba(239, 219, 255, 0.75)');
          flare.addColorStop(0.75, 'rgba(182, 107, 255, 0.35)');
          flare.addColorStop(1, 'rgba(182, 107, 255, 0)');
          ctx.fillStyle = flare;
          ctx.beginPath();
          ctx.arc(ox, oy, 5.5, 0, Math.PI * 2);
          ctx.fill();

          const burst = rng() < 0.35 ? 3 : 2;
          for (let i = 0; i < burst; i++) {
            const backW = 0.55 + rng() * 0.65;
            const outW = (rng() < 0.78 ? 1 : -0.35) * (0.35 + rng() * 0.75);
            const jitter = (rng() - 0.5) * 0.6;
            const vxRaw = -tip.tx * backW + tip.nx * outW + jitter;
            const vyRaw = -tip.ty * backW + tip.ny * outW + jitter;
            const vLen = Math.hypot(vxRaw, vyRaw) || 1;
            const speed = 1.4 + rng() * 2.4;
            sparks.push({
              x: ox + (rng() - 0.5) * 1.2,
              y: oy + (rng() - 0.5) * 1.2,
              px: ox,
              py: oy,
              vx: (vxRaw / vLen) * speed,
              vy: (vyRaw / vLen) * speed,
              life: 0,
              maxLife: 5 + rng() * 7,
              size: 0.55 + rng() * 0.65,
            });
          }
        }
        ctx.shadowBlur = 4;
        ctx.shadowColor = 'rgba(182, 107, 255, 0.9)';
        for (let i = sparks.length - 1; i >= 0; i--) {
          const s = sparks[i];
          s.life += 1;
          if (s.life >= s.maxLife) {
            sparks.splice(i, 1);
            continue;
          }
          s.px = s.x;
          s.py = s.y;
          s.vx *= 0.89;
          s.vy = s.vy * 0.89 + 0.025;
          s.x += s.vx;
          s.y += s.vy;
          const p = s.life / s.maxLife;
          const alpha = Math.max(0, 1 - p * p);
          let rgb = '255, 255, 255';
          if (p > 0.68) rgb = '121, 40, 202';
          else if (p > 0.4) rgb = '182, 107, 255';
          else if (p > 0.16) rgb = '239, 219, 255';
          ctx.strokeStyle = `rgba(${rgb}, ${alpha.toFixed(3)})`;
          ctx.lineWidth = s.size;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(s.px, s.py);
          ctx.lineTo(s.x, s.y);
          ctx.stroke();
        }
        ctx.restore();
      });
      rafId = requestAnimationFrame(tickSparks);
    }

    sync();
    window.addEventListener('resize', sync);
    rafId = requestAnimationFrame(tickSparks);
    return () => {
      window.removeEventListener('resize', sync);
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, [reducedMotion]);

  const handleCardEnter = (e) => {
    if (!reducedMotion) e.currentTarget.classList.add('is-tilting');
  };

  const handleCardMove = (e) => {
    if (reducedMotion) return;
    const card = e.currentTarget;
    const rect = card.getBoundingClientRect();
    const px = (e.clientX - rect.left) / rect.width;
    const py = (e.clientY - rect.top) / rect.height;
    card.style.setProperty('--rx', `${((0.5 - py) * 8).toFixed(2)}deg`);
    card.style.setProperty('--ry', `${((px - 0.5) * 8).toFixed(2)}deg`);
    card.style.setProperty('--mx', `${(px * 100).toFixed(1)}%`);
    card.style.setProperty('--my', `${(py * 100).toFixed(1)}%`);
    card.style.setProperty('--hx', `${((px - 0.5) * -10).toFixed(1)}px`);
    card.style.setProperty('--hy', `${((py - 0.5) * -10).toFixed(1)}px`);
  };

  const handleCardLeave = (e) => {
    const card = e.currentTarget;
    card.classList.remove('is-tilting');
    card.style.setProperty('--rx', '0deg');
    card.style.setProperty('--ry', '0deg');
    card.style.setProperty('--hx', '0px');
    card.style.setProperty('--hy', '0px');
  };

  const triggerExperienced = () => {
    setToastOpen(true);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToastOpen(false), 4500);
  };

  return (
    <div className={styles.wrapper}>
      <div className={styles.ambientGlow} aria-hidden="true" />
      <canvas ref={particleCanvasRef} className={styles.ambientParticles} aria-hidden="true" />

      <header className={styles.header}>
        <div className={styles.brandGroup}>
          <div className={styles.brandMark}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/images/zenthar-kitsune.png" alt="Zenthar emblem" className={styles.brandMarkImg} />
          </div>
          <span className={styles.brandName}>ZENTHAR</span>
          <span className={styles.brandRule} aria-hidden="true" />
        </div>
      </header>

      <main className={styles.main}>
        <section className={styles.heroSection}>
          <div className={styles.emblemWrap}>
            <div className={styles.emblemAmbient} aria-hidden="true" />
            <div className={styles.emblemSecondary} aria-hidden="true" />
            <div className={styles.emblemChamber} aria-hidden="true" />
            <div className={styles.emblemRing} aria-hidden="true" />
            <svg className={styles.emblemReticle} viewBox="0 0 160 160" fill="none" aria-hidden="true">
              <polygon points="30,12 142,12 148,18 148,130 130,148 18,148 12,142 12,30" stroke="#7928CA" strokeOpacity="0.38" strokeWidth="1" />
              <path d="M80 4V14M80 146V156M4 80H14M146 80H156" stroke="#B66BFF" strokeOpacity="0.55" strokeWidth="1" />
              <path d="M80 8L82.2 11.8L86 14L82.2 16.2L80 20L77.8 16.2L74 14L77.8 11.8L80 8Z" fill="#7928CA" fillOpacity="0.85" />
              <path d="M80 140L82.2 143.8L86 146L82.2 148.2L80 152L77.8 148.2L74 146L77.8 143.8L80 140Z" fill="#7928CA" fillOpacity="0.85" />
            </svg>
            <svg className={styles.cornerTL} width="32" height="32" viewBox="0 0 32 32" fill="none" aria-hidden="true">
              <path d="M6 20L20 6" stroke="currentColor" strokeWidth="1.5" strokeLinecap="square" />
              <rect x="24" y="0" width="4" height="2" fill="currentColor" />
            </svg>
            <svg className={styles.cornerBR} width="32" height="32" viewBox="0 0 32 32" fill="none" aria-hidden="true">
              <path d="M12 26L26 12" stroke="currentColor" strokeWidth="1.5" strokeLinecap="square" />
              <rect x="4" y="30" width="4" height="2" fill="currentColor" />
            </svg>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/images/zenthar-kitsune.png" alt="Zenthar Geometric Kitsune Emblem" className={styles.emblemImg} />
          </div>

          <div className={styles.titleGroup}>
            <svg className={styles.srOnlySvg} width="0" height="0" aria-hidden="true">
              <defs>
                <filter id="eroded-text" x="-5%" y="-10%" width="110%" height="120%" colorInterpolationFilters="sRGB">
                  <feTurbulence type="fractalNoise" baseFrequency="0.16 0.22" numOctaves="3" seed="7" result="noise" />
                  <feDisplacementMap in="SourceGraphic" in2="noise" scale="2.2" xChannelSelector="R" yChannelSelector="G" result="roughened" />
                  <feColorMatrix in="noise" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  3.0 0 0 0 -1.75" result="erosionMask" />
                  <feComposite in="roughened" in2="erosionMask" operator="out" />
                </filter>
              </defs>
            </svg>
            <h1 className={styles.heroTitle}>SELECT YOUR EXPERIENCE</h1>
            <div className={styles.divider} aria-hidden="true">
              <span className={styles.dividerLine} />
              <svg width="14" height="14" viewBox="0 0 16 16" fill="none">
                <path d="M8 0L9.8 6.2L16 8L9.8 9.8L8 16L6.2 9.8L0 8L6.2 6.2L8 0Z" fill="#7928CA" />
              </svg>
              <span className={styles.dividerLine} />
            </div>
          </div>
        </section>

        <section aria-label="Experience Selection" className={styles.cardStage}>
          <button
            ref={expCardRef}
            type="button"
            className={styles.tiltCard}
            aria-label="Experienced View — coming soon"
            onPointerEnter={handleCardEnter}
            onPointerMove={handleCardMove}
            onPointerLeave={handleCardLeave}
            onClick={triggerExperienced}
          >
            <div className={styles.hudSecondaryFrame} aria-hidden="true" />
            <div className={styles.cardOrbitGlow} aria-hidden="true" />
            <div className={styles.cardSurfaceWrap} aria-hidden="true">
              <div className={styles.cardSurfaceGlow} />
              <div className={styles.cardHoloLayer}>
                <div className={styles.cardHoloSheen} />
                <svg className={styles.cardHoloGrid} viewBox="0 0 460 260" fill="none" preserveAspectRatio="none">
                  <path d="M0 54H460M0 206H460" stroke="currentColor" strokeWidth="0.6" strokeDasharray="3 6" />
                  <path d="M310 0V260M392 0V260" stroke="currentColor" strokeWidth="0.6" strokeDasharray="3 6" />
                  <path d="M292 260L460 92" stroke="currentColor" strokeWidth="0.75" opacity="0.7" />
                  <path d="M342 260L460 142" stroke="currentColor" strokeWidth="0.6" opacity="0.45" />
                  <g transform="translate(362, 118)" opacity="0.75">
                    <polygon points="0,-24 24,0 0,24 -24,0" stroke="currentColor" strokeWidth="0.9" />
                    <polygon points="0,-13 13,0 0,13 -13,0" stroke="currentColor" strokeWidth="0.75" />
                    <circle cx="0" cy="0" r="2.5" fill="currentColor" />
                    <path d="M-32 0H-26M26 0H32M0 -32V-26M0 26V32" stroke="currentColor" strokeWidth="0.9" />
                  </g>
                </svg>
              </div>
              <div className={styles.cardReflection} />
            </div>
            <div ref={expRingRef} className={styles.cardOrbitRing} aria-hidden="true" />
            <canvas ref={expSparkRef} className={styles.cardSparkCanvas} aria-hidden="true" />
            <svg className={styles.cornerTL} width="32" height="32" viewBox="0 0 32 32" fill="none" aria-hidden="true">
              <path d="M6 20L20 6" stroke="currentColor" strokeWidth="1.5" strokeLinecap="square" />
              <rect x="24" y="0" width="4" height="2" fill="currentColor" />
            </svg>
            <svg className={styles.cornerBR} width="32" height="32" viewBox="0 0 32 32" fill="none" aria-hidden="true">
              <path d="M12 26L26 12" stroke="currentColor" strokeWidth="1.5" strokeLinecap="square" />
              <rect x="4" y="30" width="4" height="2" fill="currentColor" />
            </svg>
            <div className={styles.cardHeader}>
              <h2 className={styles.cardTitle}>EXPERIENCED VIEW</h2>
            </div>
            <div className={styles.cardFooter}>
              <svg className={styles.cardArrow} width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <path d="M7 17L17 7M17 7H9M17 7V15" stroke="currentColor" strokeWidth="2" strokeLinecap="square" />
              </svg>
              <span className={styles.cardLabel}>COMING SOON</span>
            </div>
          </button>

          <button
            ref={normCardRef}
            type="button"
            className={styles.tiltCard}
            aria-label="Normal View"
            onPointerEnter={handleCardEnter}
            onPointerMove={handleCardMove}
            onPointerLeave={handleCardLeave}
            onClick={() => router.push('/portfolio')}
          >
            <div className={styles.hudSecondaryFrame} aria-hidden="true" />
            <div className={styles.cardOrbitGlow} aria-hidden="true" />
            <div className={styles.cardSurfaceWrap} aria-hidden="true">
              <div className={styles.cardSurfaceGlow} />
              <div className={styles.cardHoloLayer}>
                <div className={styles.cardHoloSheen} />
                <svg className={styles.cardHoloGrid} viewBox="0 0 460 260" fill="none" preserveAspectRatio="none">
                  <path d="M0 54H460M0 206H460" stroke="currentColor" strokeWidth="0.6" strokeDasharray="3 6" />
                  <path d="M310 0V260M392 0V260" stroke="currentColor" strokeWidth="0.6" strokeDasharray="3 6" />
                  <path d="M292 260L460 92" stroke="currentColor" strokeWidth="0.75" opacity="0.7" />
                  <path d="M342 260L460 142" stroke="currentColor" strokeWidth="0.6" opacity="0.45" />
                  <g transform="translate(362, 118)" opacity="0.75">
                    <polygon points="0,-24 24,0 0,24 -24,0" stroke="currentColor" strokeWidth="0.9" />
                    <polygon points="0,-13 13,0 0,13 -13,0" stroke="currentColor" strokeWidth="0.75" />
                    <circle cx="0" cy="0" r="2.5" fill="currentColor" />
                    <path d="M-32 0H-26M26 0H32M0 -32V-26M0 26V32" stroke="currentColor" strokeWidth="0.9" />
                  </g>
                </svg>
              </div>
              <div className={styles.cardReflection} />
            </div>
            <div ref={normRingRef} className={styles.cardOrbitRing} aria-hidden="true" />
            <canvas ref={normSparkRef} className={styles.cardSparkCanvas} aria-hidden="true" />
            <svg className={styles.cornerTL} width="32" height="32" viewBox="0 0 32 32" fill="none" aria-hidden="true">
              <path d="M6 20L20 6" stroke="currentColor" strokeWidth="1.5" strokeLinecap="square" />
              <rect x="24" y="0" width="4" height="2" fill="currentColor" />
            </svg>
            <svg className={styles.cornerBR} width="32" height="32" viewBox="0 0 32 32" fill="none" aria-hidden="true">
              <path d="M12 26L26 12" stroke="currentColor" strokeWidth="1.5" strokeLinecap="square" />
              <rect x="4" y="30" width="4" height="2" fill="currentColor" />
            </svg>
            <div className={styles.cardHeader}>
              <h2 className={styles.cardTitle}>NORMAL VIEW</h2>
            </div>
            <div className={styles.cardFooter}>
              <svg className={styles.cardArrow} width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <path d="M7 17L17 7M17 7H9M17 7V15" stroke="currentColor" strokeWidth="2" strokeLinecap="square" />
              </svg>
              <span className={styles.cardLabel}>EXPLORE PORTFOLIO</span>
            </div>
          </button>
        </section>
      </main>

      {toastOpen && (
        <div role="status" aria-live="polite" className={styles.toast}>
          <div className={styles.toastText}>
            <span className={styles.toastTitle}>COMING SOON</span>
            <span className={styles.toastMsg}>The immersive 3D Experienced View is currently in development.</span>
          </div>
          <button type="button" aria-label="Dismiss feedback" className={styles.toastClose} onClick={() => setToastOpen(false)}>
            ×
          </button>
        </div>
      )}
    </div>
  );
}
