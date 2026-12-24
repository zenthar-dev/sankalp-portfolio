import { isMobileDevice } from '../lib/device-detect.js';

const CHOICE_CSS = `
@property --border-angle { syntax: '<angle>'; initial-value: 0deg; inherits: false; }
@keyframes z-orbit { from { --border-angle: 0deg; } to { --border-angle: 360deg; } }
@keyframes z-heartbeat {
  0%, 65%, 100% { opacity: 0.28; filter: drop-shadow(0 0 2px rgba(121,40,202,0.25)); }
  14% { opacity: 1; filter: drop-shadow(0 0 12px rgba(182,107,255,0.95)); }
  38% { opacity: 0.9; filter: drop-shadow(0 0 10px rgba(239,219,255,0.85)); }
}
#choice-screen {
  position: fixed; inset: 0; z-index: 9999; background: #000000; color: #FFFFFF;
  display: flex; flex-direction: column; justify-content: space-between;
  padding: 24px 32px; overflow-x: hidden;
  font-family: 'Sora', system-ui, -apple-system, sans-serif;
}
#choice-screen .z-ambient {
  pointer-events: none; position: fixed; inset: 0;
  background: radial-gradient(ellipse 62% 52% at 50% 52%, rgba(121,40,202,0.10) 0%, rgba(22,13,32,0.16) 48%, rgba(0,0,0,0) 78%);
}
#choice-screen .z-header, #choice-screen .z-footer {
  position: relative; z-index: 1; width: 100%; max-width: 1120px; margin: 0 auto;
  display: flex; align-items: center; justify-content: space-between;
  font-size: 12px; letter-spacing: 1.5px; color: #A5A0AA;
}
#choice-screen .z-brand { display: flex; align-items: center; gap: 12px; color: #FFFFFF; font-weight: 700; }
#choice-screen .z-mark {
  width: 32px; height: 32px; border-radius: 9999px; border: 1px solid #39313F;
  display: flex; align-items: center; justify-content: center;
}
#choice-screen .z-pill { border: 1px solid #39313F; border-radius: 9999px; padding: 6px 14px; }
#choice-screen .z-main {
  position: relative; z-index: 1; width: 100%; max-width: 1040px; margin: auto;
  display: flex; flex-direction: column; align-items: center; gap: 28px;
}
#choice-screen .z-emblem {
  position: relative; width: 72px; height: 72px; background: #160D20;
  display: flex; align-items: center; justify-content: center;
  clip-path: polygon(22px 0, calc(100% - 10px) 0, 100% 10px, 100% calc(100% - 22px), calc(100% - 22px) 100%, 10px 100%, 0 calc(100% - 10px), 0 22px);
}
#choice-screen .z-emblem-ring {
  position: absolute; inset: 0;
  background: linear-gradient(135deg, #EFDBFF 0%, #B66BFF 42%, #7928CA 100%);
  animation: z-heartbeat 2.2s ease-in-out infinite;
  clip-path: polygon(evenodd, 22px 0, calc(100% - 10px) 0, 100% 10px, 100% calc(100% - 22px), calc(100% - 22px) 100%, 10px 100%, 0 calc(100% - 10px), 0 22px, 22px 0, 22.8px 2px, 2px 22.8px, 2px calc(100% - 10.8px), 10.8px calc(100% - 2px), calc(100% - 22.8px) calc(100% - 2px), calc(100% - 2px) calc(100% - 22.8px), calc(100% - 2px) 10.8px, calc(100% - 10.8px) 2px, 22.8px 2px);
}
#choice-screen h1 {
  margin: 0; text-align: center; font-weight: 900;
  font-size: clamp(2rem, 4.5vw, 3.3rem); letter-spacing: 0.08em;
}
#choice-screen .z-sub { margin: 0; font-size: 14px; color: #A5A0AA; text-align: center; }
#choice-screen .z-grid {
  width: 100%; display: grid; grid-template-columns: repeat(auto-fit, minmax(280px, 1fr));
  gap: 24px; perspective: 1000px;
}
#choice-screen .z-card {
  position: relative; background: transparent; border: 0; padding: 0; text-align: left;
  color: #FFFFFF; cursor: pointer; outline: none;
  transform: translateY(var(--ty, 0px)) rotateX(var(--rx, 0deg)) rotateY(var(--ry, 0deg));
  transition: transform 400ms cubic-bezier(0.22, 1, 0.36, 1), filter 220ms ease-out;
  filter: drop-shadow(0 10px 20px rgba(121,40,202,0.08));
}
#choice-screen .z-card:hover { --ty: -4px; filter: drop-shadow(0 16px 32px rgba(182,107,255,0.18)); }
#choice-screen .z-card:focus-visible { outline: 2px solid #B66BFF; outline-offset: 6px; }
#choice-screen .z-panel {
  position: relative; padding: 30px; min-height: 220px;
  display: flex; flex-direction: column; justify-content: space-between; gap: 16px;
  background: radial-gradient(75% 65% at 14% 96%, rgba(121,40,202,0.10) 0%, rgba(22,13,32,0.45) 48%, rgba(0,0,0,0.55) 100%);
  backdrop-filter: blur(12px);
  clip-path: polygon(24px 0, calc(100% - 8px) 0, 100% 8px, 100% calc(100% - 24px), calc(100% - 24px) 100%, 8px 100%, 0 calc(100% - 8px), 0 24px);
}
#choice-screen .z-ring {
  pointer-events: none; position: absolute; inset: 0;
  background: conic-gradient(from var(--border-angle), rgba(57,49,63,0.85) 0deg, rgba(57,49,63,0.85) 215deg, #7928CA 248deg, #B66BFF 286deg, #EFDBFF 314deg, #FFFFFF 328deg, #B66BFF 350deg, rgba(57,49,63,0.85) 360deg);
  animation: z-orbit 6s linear infinite;
  clip-path: polygon(evenodd, 24px 0, calc(100% - 8px) 0, 100% 8px, 100% calc(100% - 24px), calc(100% - 24px) 100%, 8px 100%, 0 calc(100% - 8px), 0 24px, 24px 0, 24.8px 2px, 2px 24.8px, 2px calc(100% - 8.8px), 8.8px calc(100% - 2px), calc(100% - 24.8px) calc(100% - 2px), calc(100% - 2px) calc(100% - 24.8px), calc(100% - 2px) 8.8px, calc(100% - 8.8px) 2px, 24.8px 2px);
}
#choice-screen .z-tag { font-size: 12px; letter-spacing: 1.5px; color: #B66BFF; text-transform: uppercase; }
#choice-screen h2 { margin: 0 0 6px; font-size: 22px; letter-spacing: 1px; }
#choice-screen .z-desc { margin: 0; font-size: 14px; line-height: 20px; color: #A5A0AA; }
#choice-screen .z-cta { font-size: 13px; font-weight: 700; letter-spacing: 1.5px; color: #EFDBFF; text-transform: uppercase; }
#choice-screen .z-toast {
  min-height: 28px; font-size: 13px; letter-spacing: 1.2px; color: #EFDBFF;
  background: #2B0052; border: 1px solid #B66BFF; border-radius: 9999px;
  padding: 6px 18px; display: inline-block;
}
@media (prefers-reduced-motion: reduce) {
  #choice-screen .z-card { transform: none !important; }
  #choice-screen .z-ring, #choice-screen .z-emblem-ring { animation: none !important; }
}
`;

export function handleIntroFinish(options = {}) {
  const { normalViewUrl = './portfolio.html', reducedMotion = false } = options;
  if (typeof window === 'undefined' || typeof document === 'undefined') return;

  if (isMobileDevice(window)) {
    const sep = normalViewUrl.includes('?') ? '&' : '?';
    window.location.assign(`${normalViewUrl}${sep}mobile=1`);
    return;
  }

  const canvas = document.getElementById('intro-canvas');
  if (canvas) canvas.style.display = 'none';

  const styleEl = document.createElement('style');
  styleEl.textContent = CHOICE_CSS;
  document.head.appendChild(styleEl);

  const root = document.createElement('div');
  root.id = 'choice-screen';
  root.innerHTML = `
    <div class="z-ambient" aria-hidden="true"></div>
    <header class="z-header">
      <div class="z-brand">
        <div class="z-mark" aria-hidden="true">
          <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
            <path d="M8 1L14 8L8 15L2 8L8 1Z" stroke="#B66BFF" stroke-width="1.5"/>
          </svg>
        </div>
        <span>ZENTHAR</span>
      </div>
      <span class="z-pill">MODE SELECT</span>
    </header>
    <main class="z-main" aria-labelledby="z-heading">
      <div class="z-emblem" aria-hidden="true">
        <div class="z-emblem-ring"></div>
        <svg width="28" height="28" viewBox="0 0 28 28" fill="none">
          <path d="M14 2L25 14L14 26L3 14L14 2Z" stroke="#FFFFFF" stroke-width="1.75"/>
          <path d="M14 7L20 14L14 21L8 14L14 7Z" fill="#B66BFF" fill-opacity="0.35"/>
        </svg>
      </div>
      <div>
        <h1 id="z-heading">Select Your Experience</h1>
        <p class="z-sub">Choose how you want to explore the portfolio.</p>
      </div>
      <div class="z-grid">
        <button type="button" class="z-card" data-role="exp" aria-label="Experienced View — coming soon">
          <div class="z-ring" aria-hidden="true"></div>
          <div class="z-panel">
            <span class="z-tag">01 · Interactive 3D</span>
            <div>
              <h2>EXPERIENCED VIEW</h2>
              <p class="z-desc">Explore the interactive 3D city experience with full motion and spatial navigation.</p>
            </div>
            <span class="z-cta">Enter Experience →</span>
          </div>
        </button>
        <button type="button" class="z-card" data-role="norm" aria-label="Normal View">
          <div class="z-ring" aria-hidden="true"></div>
          <div class="z-panel">
            <span class="z-tag">02 · Standard Portfolio</span>
            <div>
              <h2>NORMAL VIEW</h2>
              <p class="z-desc">Jump straight to the fast, accessible HTML portfolio with projects and contact.</p>
            </div>
            <span class="z-cta">Open Portfolio →</span>
          </div>
        </button>
      </div>
      <div role="status" aria-live="polite" data-role="toast-slot"></div>
    </main>
    <footer class="z-footer">
      <span>ZENTHAR</span>
      <span>KEYBOARD &amp; REDUCED MOTION READY</span>
    </footer>
  `;

  document.body.appendChild(root);

  const cards = root.querySelectorAll('.z-card');
  if (!reducedMotion) {
    cards.forEach((card) => {
      card.addEventListener('mousemove', (e) => {
        const r = card.getBoundingClientRect();
        const x = (e.clientX - r.left) / r.width - 0.5;
        const y = (e.clientY - r.top) / r.height - 0.5;
        card.style.setProperty('--rx', `${(-y * 6).toFixed(2)}deg`);
        card.style.setProperty('--ry', `${(x * 6).toFixed(2)}deg`);
      });
      card.addEventListener('mouseleave', () => {
        card.style.setProperty('--rx', '0deg');
        card.style.setProperty('--ry', '0deg');
      });
    });
  }

  root.querySelector('[data-role="exp"]').addEventListener('click', () => {
    const slot = root.querySelector('[data-role="toast-slot"]');
    slot.innerHTML = '<span class="z-toast">Experienced View — Coming soon</span>';
  });

  root.querySelector('[data-role="norm"]').addEventListener('click', () => {
    window.location.assign(normalViewUrl);
  });
}
