// URL debug parameters & interactive inspection tools (Rebuild Spec Section 8).
// Supported query params:
//   ?t=3.6                        Freeze timeline at t seconds; '[' and ']' step +/-1/60 s
//   ?cam=A|B|L|C|free             Force shot A, B, L, C or pointer orbit camera
//   ?turntable[=front|side|...]   Static truck pose on #000000 with slow orbit (or angle preset)
//   ?wire                         Toggle wireframe rendering
//   ?parts=cab,bed,wheels,...     Isolate geometry/texture groups
//   ?art                          Render flat Canvas 2D Z1..Z8 truck-art sheets
//   ?hud                          Show PerfHud telemetry

import { REVEAL_BASE_H } from './sim/box-reveal-config.js';

export const STEP_FRAME_SEC = 1 / 60;

export function parseDebugParams(search = '') {
  const params = new URLSearchParams(search);

  let frozenTime = null;
  if (params.has('t')) {
    const rawStr = (params.get('t') || '').trim();
    if (/^h[\s+]+/i.test(rawStr)) {
      const offset = Number.parseFloat(rawStr.replace(/^h[\s+]+/i, ''));
      if (Number.isFinite(offset) && offset >= 0) {
        frozenTime = REVEAL_BASE_H + offset;
      }
    } else {
      const rawT = Number.parseFloat(rawStr);
      if (Number.isFinite(rawT) && rawT >= 0) {
        frozenTime = rawT;
      }
    }
  }

  let cam = null;
  if (params.has('cam')) {
    const val = (params.get('cam') || '').trim();
    const upper = val.toUpperCase();
    if (val === 'free') {
      cam = 'free';
    } else if (upper === 'A' || upper === 'B' || upper === 'L' || upper === 'C') {
      cam = upper;
    }
  }

  let turntable = null;
  if (params.has('turntable')) {
    const rawMode = (params.get('turntable') || '').trim().toLowerCase();
    turntable = rawMode || true;
  }

  let parts = null;
  if (params.has('parts')) {
    const rawParts = (params.get('parts') || '')
      .split(',')
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean);
    if (rawParts.length > 0) {
      parts = new Set(rawParts);
    }
  }

  return {
    frozenTime,
    cam,
    turntable,
    wireframe: params.has('wire'),
    parts,
    showArtSheet: params.has('art'),
    hud: params.has('hud'),
    reveal: params.has('reveal'),
  };
}

export function shouldDrawGroup(group, debugState) {
  const parts = debugState.parts;
  if (!parts) return true;

  if (group === 'art') {
    return parts.has('art');
  }
  if (group === 'road') {
    return parts.has('road');
  }
  if (group === 'particles') {
    return parts.has('dust') || parts.has('particles');
  }

  const onlyArt = parts.size === 1 && parts.has('art');
  if (onlyArt) {
    return (
      group === 'cab' ||
      group === 'mirrors' ||
      group === 'bed' ||
      group === 'wheels' ||
      group === 'mudflaps'
    );
  }

  if (group === 'cab' || group === 'mirrors' || group === 'charm') {
    return parts.has('cab');
  }
  if (group === 'chassis' || group === 'leafSprings') {
    return parts.has('chassis');
  }
  if (group === 'bed' || group === 'mudflaps' || group === 'chains') {
    return parts.has('bed');
  }
  if (group === 'wheels') {
    return parts.has('wheels');
  }
  if (group === 'parcelsBase' || group === 'straps' || group === 'parcelHero') {
    return parts.has('cargo');
  }
  return true;
}

export function attachDebugControls(canvas, debugState, directorState, callbacks = {}) {
  let dragging = false;
  let lastX = 0;
  let lastY = 0;

  const onKeyDown = (event) => {
    if (event.metaKey || event.ctrlKey || event.altKey) return;

    if (event.key === '[' || event.key === ']') {
      if (debugState.frozenTime !== null) {
        const delta = event.key === ']' ? STEP_FRAME_SEC : -STEP_FRAME_SEC;
        debugState.frozenTime = Math.max(0, debugState.frozenTime + delta);
        if (callbacks.onTimeStep) {
          callbacks.onTimeStep(debugState.frozenTime);
        }
      }
      return;
    }

    if (event.key === 'w' || event.key === 'W') {
      debugState.wireframe = !debugState.wireframe;
      if (callbacks.onWireToggle) {
        callbacks.onWireToggle(debugState.wireframe);
      }
    }
  };

  const onPointerDown = (event) => {
    if (debugState.cam !== 'free') return;
    dragging = true;
    lastX = event.clientX;
    lastY = event.clientY;
    canvas.setPointerCapture?.(event.pointerId);
  };

  const onPointerMove = (event) => {
    if (!dragging || debugState.cam !== 'free') return;
    const dx = event.clientX - lastX;
    const dy = event.clientY - lastY;
    lastX = event.clientX;
    lastY = event.clientY;
    directorState.freeYaw -= dx * 0.0065;
    directorState.freePitch = Math.max(-0.35, Math.min(1.35, directorState.freePitch + dy * 0.0055));
  };

  const onPointerUp = (event) => {
    dragging = false;
    canvas.releasePointerCapture?.(event.pointerId);
  };

  const onWheel = (event) => {
    if (debugState.cam !== 'free') return;
    event.preventDefault();
    directorState.freeDistance = Math.max(
      2.2,
      Math.min(35.0, directorState.freeDistance + event.deltaY * 0.012),
    );
  };

  window.addEventListener('keydown', onKeyDown);
  canvas.addEventListener('pointerdown', onPointerDown);
  window.addEventListener('pointermove', onPointerMove);
  window.addEventListener('pointerup', onPointerUp);
  canvas.addEventListener('wheel', onWheel, { passive: false });

  return () => {
    window.removeEventListener('keydown', onKeyDown);
    canvas.removeEventListener('pointerdown', onPointerDown);
    window.removeEventListener('pointermove', onPointerMove);
    window.removeEventListener('pointerup', onPointerUp);
    canvas.removeEventListener('wheel', onWheel);
  };
}

const PARCEL_CORNERS = [
  [-0.54, -0.42, -0.48],
  [0.54, -0.42, -0.48],
  [-0.54, 0.42, -0.48],
  [0.54, 0.42, -0.48],
  [-0.54, -0.42, 0.48],
  [0.54, -0.42, 0.48],
  [-0.54, 0.42, 0.48],
  [0.54, 0.42, 0.48],
];

const TRUCK_SAMPLE_POINTS = [
  [-4.0, 0.4, -1.2],
  [-2.0, 0.4, -1.2],
  [0.0, 0.4, -1.2],
  [2.0, 0.4, -1.2],
  [4.0, 0.4, -1.2],
  [-4.0, 2.8, 1.2],
  [-2.0, 2.8, 1.2],
  [0.0, 2.8, 1.2],
  [2.0, 2.8, 1.2],
  [4.0, 2.8, 1.2],
];

/**
 * Zero-allocation debug check for P2: verifies whether the hero parcel is inside
 * NDC [-1, 1]^2 OR at least 25% of truck sample points lie inside NDC [-1, 1]^2.
 */
export function evaluateSubjectCoverage(viewProj, parcelPos, truckCenterX) {
  let parcelInFrame = false;
  for (let i = 0; i < PARCEL_CORNERS.length; i++) {
    const c = PARCEL_CORNERS[i];
    const wx = parcelPos[0] + c[0];
    const wy = parcelPos[1] + c[1];
    const wz = parcelPos[2] + c[2];
    const cw = viewProj[3] * wx + viewProj[7] * wy + viewProj[11] * wz + viewProj[15];
    if (cw > 0) {
      const nx = (viewProj[0] * wx + viewProj[4] * wy + viewProj[8] * wz + viewProj[12]) / cw;
      const ny = (viewProj[1] * wx + viewProj[5] * wy + viewProj[9] * wz + viewProj[13]) / cw;
      if (nx >= -1 && nx <= 1 && ny >= -1 && ny <= 1) {
        parcelInFrame = true;
        break;
      }
    }
  }

  let truckVisibleCount = 0;
  for (let i = 0; i < TRUCK_SAMPLE_POINTS.length; i++) {
    const s = TRUCK_SAMPLE_POINTS[i];
    const wx = truckCenterX + s[0];
    const wy = s[1];
    const wz = s[2];
    const cw = viewProj[3] * wx + viewProj[7] * wy + viewProj[11] * wz + viewProj[15];
    if (cw > 0) {
      const nx = (viewProj[0] * wx + viewProj[4] * wy + viewProj[8] * wz + viewProj[12]) / cw;
      const ny = (viewProj[1] * wx + viewProj[5] * wy + viewProj[9] * wz + viewProj[13]) / cw;
      if (nx >= -1 && nx <= 1 && ny >= -1 && ny <= 1) {
        truckVisibleCount += 1;
      }
    }
  }

  const truckVisibleFraction = truckVisibleCount / TRUCK_SAMPLE_POINTS.length;
  return parcelInFrame || truckVisibleFraction >= 0.25;
}

/**
 * Render the Canvas 2D procedural Z1..Z8 truck-art zones flat on #000000 for `?art`.
 */
export function renderArtSheetOverlay(artResult) {
  if (typeof document === 'undefined' || !document.body || !artResult) return null;

  const container = document.createElement('div');
  container.id = 'art-debug-overlay';
  container.style.cssText =
    'position:fixed;inset:0;overflow:auto;background:#000000;color:#F2F2F2;' +
    'padding:20px;box-sizing:border-box;z-index:2000;' +
    'font-family:ui-monospace,"SFMono-Regular",Menlo,monospace;';

  const header = document.createElement('div');
  header.textContent = 'PROCEDURAL TRUCK ART ZONES (Z1-Z8) | MONOCHROME CANVAS 2D';
  header.style.cssText = 'font-size:13px;letter-spacing:0.06em;margin-bottom:16px;color:#BDBDBD;';
  container.appendChild(header);

  const grid = document.createElement('div');
  grid.style.cssText =
    'display:grid;grid-template-columns:repeat(auto-fit,minmax(300px,1fr));gap:14px;';

  const entries = Object.entries(artResult.zones || {});
  for (let i = 0; i < entries.length; i++) {
    const [key, zoneEntry] = entries[i];
    const zoneCanvas = zoneEntry && zoneEntry.canvas ? zoneEntry.canvas : zoneEntry;
    if (!zoneCanvas) continue;

    const card = document.createElement('div');
    card.style.cssText = 'border:1px solid #2B2B2B;background:#0B0B0B;padding:10px;';

    const caption = document.createElement('div');
    const title = zoneEntry && zoneEntry.spec ? `${key}: ${zoneEntry.spec.name}` : key;
    caption.textContent = `${title} (${zoneCanvas.width}x${zoneCanvas.height})`;
    caption.style.cssText = 'font-size:11px;color:#BDBDBD;margin-bottom:8px;';
    card.appendChild(caption);

    zoneCanvas.style.cssText =
      'display:block;width:100%;height:auto;max-height:180px;object-fit:contain;' +
      'border:1px solid #1E1E1E;background:#000000;';
    card.appendChild(zoneCanvas);
    grid.appendChild(card);
  }

  container.appendChild(grid);

  if (artResult.atlasCanvas) {
    const atlasCard = document.createElement('div');
    atlasCard.style.cssText = 'margin-top:16px;border:1px solid #2B2B2B;background:#0B0B0B;padding:10px;';
    const cap = document.createElement('div');
    cap.textContent = `COMBINED TEXTURE ATLAS (${artResult.atlasSize}x${artResult.atlasSize})`;
    cap.style.cssText = 'font-size:11px;color:#BDBDBD;margin-bottom:8px;';
    atlasCard.appendChild(cap);
    artResult.atlasCanvas.style.cssText =
      'display:block;width:100%;max-width:640px;height:auto;border:1px solid #1E1E1E;background:#000000;';
    atlasCard.appendChild(artResult.atlasCanvas);
    container.appendChild(atlasCard);
  }

  document.body.appendChild(container);
  return container;
}
