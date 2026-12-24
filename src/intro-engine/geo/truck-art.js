// Canvas 2D procedural generator for Z1-Z8 truck art, glass glint, parcel, tire tread,
// and combined 2048x2048 WebGL2 texture atlas (zero network assets, deterministic seed).

import { mulberry32 } from '../core/math.js';
import { PALETTE } from '../render/palette.js';
import { TRUCK_ART_SEED, TRUCK_ART_ZONES } from './truck-art.data.js';

function makeCanvas(width, height) {
  if (typeof document !== 'undefined') {
    const c = document.createElement('canvas');
    c.width = width;
    c.height = height;
    return c;
  }
  return null;
}

function getColors(scheme) {
  if (scheme === 'whiteOnDark') {
    return {
      bg: PALETTE.DARK,
      fg: PALETTE.WHITE,
      mid: PALETTE.LIGHT,
      line: PALETTE.INK,
      shadow: PALETTE.MID,
    };
  }
  return {
    bg: PALETTE.WHITE,
    fg: PALETTE.INK,
    mid: PALETTE.MID,
    line: PALETTE.INK,
    shadow: PALETTE.LIGHT,
  };
}

function drawBorderRules(ctx, w, h, colors, inset, dotCount) {
  ctx.strokeStyle = colors.fg;
  ctx.lineWidth = Math.max(3, Math.round(Math.min(w, h) * 0.02));
  ctx.strokeRect(inset, inset, w - inset * 2, h - inset * 2);

  ctx.strokeStyle = colors.mid;
  ctx.lineWidth = Math.max(1.5, Math.round(Math.min(w, h) * 0.008));
  ctx.strokeRect(inset * 1.8, inset * 1.8, w - inset * 3.6, h - inset * 3.6);

  if (dotCount > 0) {
    ctx.fillStyle = colors.fg;
    const r = Math.max(2, Math.min(w, h) * 0.015);
    for (let i = 0; i < dotCount; i++) {
      const t = (i + 0.5) / dotCount;
      const x = inset * 1.4 + t * (w - inset * 2.8);
      ctx.beginPath();
      ctx.arc(x, inset * 1.4, r, 0, Math.PI * 2);
      ctx.arc(x, h - inset * 1.4, r, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawSymFloral(ctx, cx, cy, radius, petals, colors, rng) {
  ctx.save();
  ctx.translate(cx, cy);

  // Outer scalloped ring
  ctx.fillStyle = colors.mid;
  ctx.strokeStyle = colors.line;
  ctx.lineWidth = Math.max(2, radius * 0.04);
  for (let i = 0; i < petals; i++) {
    const ang = (i / petals) * Math.PI * 2;
    ctx.save();
    ctx.rotate(ang);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(radius * 0.28, -radius * 0.65, 0, -radius * (0.9 + rng() * 0.08));
    ctx.quadraticCurveTo(-radius * 0.28, -radius * 0.65, 0, 0);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  // Inner rosette
  ctx.fillStyle = colors.fg;
  for (let i = 0; i < petals; i++) {
    const ang = ((i + 0.5) / petals) * Math.PI * 2;
    ctx.save();
    ctx.rotate(ang);
    ctx.beginPath();
    ctx.ellipse(0, -radius * 0.42, radius * 0.13, radius * 0.26, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  // Center concentric rings
  ctx.fillStyle = colors.bg;
  ctx.beginPath();
  ctx.arc(0, 0, radius * 0.24, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = colors.fg;
  ctx.beginPath();
  ctx.arc(0, 0, radius * 0.11, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawFlourishes(ctx, cx, cy, spanX, spanY, loops, colors) {
  ctx.strokeStyle = colors.fg;
  ctx.lineWidth = Math.max(3, spanY * 0.035);
  ctx.lineCap = 'round';

  for (const sign of [-1, 1]) {
    for (let i = 0; i < loops; i++) {
      const k = (i + 1) / loops;
      const startX = cx + sign * spanX * 0.16;
      const endX = cx + sign * spanX * (0.28 + 0.16 * k);
      const yOff = (i - (loops - 1) * 0.5) * (spanY * 0.22);
      ctx.beginPath();
      ctx.moveTo(startX, cy + yOff * 0.5);
      ctx.bezierCurveTo(
        cx + sign * spanX * 0.3,
        cy + yOff - spanY * 0.18,
        endX,
        cy + yOff + spanY * 0.2,
        endX - sign * spanX * 0.04,
        cy + yOff,
      );
      ctx.stroke();

      ctx.fillStyle = colors.mid;
      ctx.beginPath();
      ctx.arc(endX, cy + yOff, Math.max(4, spanY * 0.025), 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawPaisleyUnit(ctx, cx, cy, w, h, petals, colors, rng) {
  drawSymFloral(ctx, cx, cy, Math.min(w, h) * 0.44, petals, colors, rng);
  ctx.strokeStyle = colors.fg;
  ctx.lineWidth = Math.max(2, h * 0.025);
  for (const sign of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(cx + sign * w * 0.24, cy);
    ctx.quadraticCurveTo(cx + sign * w * 0.38, cy - h * 0.34, cx + sign * w * 0.45, cy - h * 0.08);
    ctx.quadraticCurveTo(cx + sign * w * 0.38, cy + h * 0.25, cx + sign * w * 0.26, cy + h * 0.08);
    ctx.stroke();
  }
}

function drawZone(ctx, zone, rng) {
  const { width: w, height: h, scheme, motif } = zone;
  const colors = getColors(scheme);

  ctx.fillStyle = colors.bg;
  ctx.fillRect(0, 0, w, h);

  if (motif === 'medallion_sym') {
    drawBorderRules(ctx, w, h, colors, 20, zone.borderDots);
    drawFlourishes(ctx, w * 0.5, h * 0.5, w * 0.85, h * 0.72, zone.flourishLoops, colors);
    drawSymFloral(ctx, w * 0.5, h * 0.5, h * 0.34, zone.petals, colors, rng);
  } else if (motif === 'paisley_ribbon') {
    drawBorderRules(ctx, w, h, colors, 12, zone.borderDots);
    const step = w / zone.repeats;
    for (let i = 0; i < zone.repeats; i++) {
      drawPaisleyUnit(ctx, step * (i + 0.5), h * 0.5, step * 0.9, h * 0.78, zone.petals, colors, rng);
    }
  } else if (motif === 'framed_floral') {
    drawBorderRules(ctx, w, h, colors, 18, 24);
    drawSymFloral(ctx, w * 0.5, h * 0.5, w * 0.3, zone.petals, colors, rng);
    // Corner diamond ornaments
    const cOff = 54;
    for (const [cx, cy] of [
      [cOff, cOff],
      [w - cOff, cOff],
      [cOff, h - cOff],
      [w - cOff, h - cOff],
    ]) {
      drawSymFloral(ctx, cx, cy, 24, 6, colors, rng);
    }
  } else if (motif === 'chevrons_checker') {
    drawBorderRules(ctx, w, h, colors, 6, 0);
    // Top & bottom checker strip
    const cw = w / zone.checkerCols;
    const ch = 16;
    for (let i = 0; i < zone.checkerCols; i++) {
      ctx.fillStyle = i % 2 === 0 ? colors.fg : colors.bg;
      ctx.fillRect(i * cw, 8, cw, ch);
      ctx.fillRect(i * cw, h - 8 - ch, cw, ch);
    }
    // Center chevrons
    ctx.strokeStyle = colors.fg;
    ctx.lineWidth = 8;
    const seg = w / zone.chevrons;
    for (let i = 0; i < zone.chevrons; i++) {
      const x0 = i * seg;
      const midX = x0 + seg * 0.5;
      ctx.beginPath();
      ctx.moveTo(x0 + 6, h * 0.72);
      ctx.lineTo(midX, h * 0.28);
      ctx.lineTo(x0 + seg - 6, h * 0.72);
      ctx.stroke();
    }
  } else if (motif === 'ornate_center') {
    drawBorderRules(ctx, w, h, colors, 14, zone.borderDots);
    drawFlourishes(ctx, w * 0.5, h * 0.5, w * 0.85, h * 0.76, 3, colors);
    drawSymFloral(ctx, w * 0.5, h * 0.5, h * 0.34, zone.petals, colors, rng);
  } else if (motif === 'scallop') {
    ctx.fillStyle = colors.bg;
    ctx.fillRect(0, 0, w, h);
    const sw = w / zone.scallops;
    ctx.fillStyle = colors.fg;
    ctx.strokeStyle = colors.mid;
    ctx.lineWidth = 3;
    for (let i = 0; i < zone.scallops; i++) {
      const cx = (i + 0.5) * sw;
      ctx.beginPath();
      ctx.arc(cx, 6, sw * 0.45, 0, Math.PI);
      ctx.fill();
      ctx.stroke();
    }
  } else if (motif === 'flap_emblem') {
    drawBorderRules(ctx, w, h, colors, 14, 16);
    drawSymFloral(ctx, w * 0.5, h * 0.5, w * 0.3, zone.petals, colors, rng);
  } else if (motif === 'hubcap_marker') {
    const cx = w * 0.5;
    const cy = h * 0.5;
    ctx.fillStyle = PALETTE.LIGHT;
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = PALETTE.INK;
    ctx.lineWidth = 6;
    for (const r of [112, 84, 42]) {
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.stroke();
    }
    // 6 lug bolts
    ctx.fillStyle = PALETTE.INK;
    for (let i = 0; i < zone.lugs; i++) {
      const ang = (i / zone.lugs) * Math.PI * 2;
      ctx.beginPath();
      ctx.arc(cx + Math.cos(ang) * 64, cy + Math.sin(ang) * 64, 9, 0, Math.PI * 2);
      ctx.fill();
    }
    // ONE bold asymmetric marker notch so rotation speed/direction are unmistakable
    ctx.fillStyle = PALETTE.WHITE;
    ctx.strokeStyle = PALETTE.INK;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(cx + 22, cy - 16);
    ctx.lineTo(cx + 112, cy - 22);
    ctx.lineTo(cx + 112, cy + 22);
    ctx.lineTo(cx + 22, cy + 16);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
}

function drawParcelTexture() {
  const c = makeCanvas(256, 256);
  if (!c) return null;
  const ctx = c.getContext('2d');
  // Gray-white cardboard tone
  ctx.fillStyle = PALETTE.LIGHT;
  ctx.fillRect(0, 0, 256, 256);

  // Subtle cardboard edge border
  ctx.strokeStyle = PALETTE.MID;
  ctx.lineWidth = 8;
  ctx.strokeRect(4, 4, 248, 248);

  // Black tape cross
  ctx.fillStyle = PALETTE.INK;
  ctx.fillRect(114, 0, 28, 256);
  ctx.fillRect(0, 114, 256, 28);

  // Plain blank rectangular label (zero text!)
  ctx.fillStyle = PALETTE.WHITE;
  ctx.strokeStyle = PALETTE.INK;
  ctx.lineWidth = 4;
  ctx.fillRect(36, 36, 92, 54);
  ctx.strokeRect(36, 36, 92, 54);
  return c;
}

function drawGlassTexture() {
  const c = makeCanvas(256, 256);
  if (!c) return null;
  const ctx = c.getContext('2d');
  ctx.fillStyle = PALETTE.DARK;
  ctx.fillRect(0, 0, 256, 256);

  // Anime-style diagonal glint streaks
  ctx.fillStyle = PALETTE.LIGHT;
  ctx.beginPath();
  ctx.moveTo(28, 224);
  ctx.lineTo(66, 224);
  ctx.lineTo(188, 28);
  ctx.lineTo(150, 28);
  ctx.closePath();
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(86, 224);
  ctx.lineTo(104, 224);
  ctx.lineTo(222, 28);
  ctx.lineTo(204, 28);
  ctx.closePath();
  ctx.fill();

  // INK border frame
  ctx.strokeStyle = PALETTE.INK;
  ctx.lineWidth = 14;
  ctx.strokeRect(7, 7, 242, 242);
  return c;
}

function drawTireTreadTexture() {
  const c = makeCanvas(256, 256);
  if (!c) return null;
  const ctx = c.getContext('2d');
  ctx.fillStyle = PALETTE.DARK;
  ctx.fillRect(0, 0, 256, 256);

  // Blocky horizontal tread bands for visible wheel spin
  ctx.fillStyle = PALETTE.MID;
  for (let y = 0; y < 256; y += 32) {
    ctx.fillRect(18, y + 6, 92, 16);
    ctx.fillRect(146, y + 20, 92, 16);
  }
  ctx.fillStyle = PALETTE.INK;
  for (let y = 0; y < 256; y += 32) {
    ctx.fillRect(0, y, 256, 4);
  }
  return c;
}

function drawWhitePaintTexture() {
  const c = makeCanvas(64, 64);
  if (!c) return null;
  const ctx = c.getContext('2d');
  ctx.fillStyle = PALETTE.WHITE;
  ctx.fillRect(0, 0, 64, 64);
  return c;
}

function drawDarkSolidTexture() {
  const c = makeCanvas(64, 64);
  if (!c) return null;
  const ctx = c.getContext('2d');
  ctx.fillStyle = PALETTE.DARK;
  ctx.fillRect(0, 0, 64, 64);
  return c;
}

function drawLightSolidTexture() {
  const c = makeCanvas(64, 64);
  if (!c) return null;
  const ctx = c.getContext('2d');
  ctx.fillStyle = PALETTE.LIGHT;
  ctx.fillRect(0, 0, 64, 64);
  return c;
}

// Fixed 2048x2048 atlas layout (row-packed without overlap, 2px bleed padding on UVs).
export const ATLAS_SIZE = 2048;

export const ATLAS_RECTS = {
  Z2: { x: 0, y: 0, w: 2048, h: 256 },
  Z1: { x: 0, y: 256, w: 1024, h: 512 },
  Z3: { x: 1024, y: 256, w: 512, h: 512 },
  Z7: { x: 1536, y: 256, w: 256, h: 256 },
  Z8: { x: 1792, y: 256, w: 256, h: 256 },
  PARCEL: { x: 1536, y: 512, w: 256, h: 256 },
  GLASS: { x: 1792, y: 512, w: 256, h: 256 },
  Z5: { x: 0, y: 768, w: 1024, h: 256 },
  Z4: { x: 1024, y: 768, w: 1024, h: 128 },
  Z6: { x: 1024, y: 896, w: 1024, h: 64 },
  TREAD: { x: 0, y: 1024, w: 256, h: 256 },
  SOLID_WHITE: { x: 256, y: 1024, w: 64, h: 64 },
  SOLID_LIGHT: { x: 320, y: 1024, w: 64, h: 64 },
  SOLID_DARK: { x: 384, y: 1024, w: 64, h: 64 },
};

/**
 * Convert normalized local [u, v] in [0..1] to atlas [u, v] inside `rectKey`.
 */
export function mapUvToAtlas(u, v, rectKey) {
  const r = ATLAS_RECTS[rectKey];
  const padX = 2 / ATLAS_SIZE;
  const padY = 2 / ATLAS_SIZE;
  const u0 = r.x / ATLAS_SIZE + padX;
  const v0 = r.y / ATLAS_SIZE + padY;
  const uw = r.w / ATLAS_SIZE - padX * 2;
  const vh = r.h / ATLAS_SIZE - padY * 2;
  // Flip V so Canvas 2D top (y=0) maps to box top (v=1) under default UNPACK_FLIP_Y_WEBGL=false.
  return [u0 + u * uw, v0 + (1 - v) * vh];
}

/**
 * Generate all Z1-Z8 zone canvases plus the combined 2048x2048 atlas canvas.
 * Pure deterministic Canvas 2D drawing using `mulberry32(TRUCK_ART_SEED)`.
 */
export function generateTruckArt(seed = TRUCK_ART_SEED) {
  const rng = mulberry32(seed);
  const zones = {};

  for (let i = 0; i < TRUCK_ART_ZONES.length; i++) {
    const spec = TRUCK_ART_ZONES[i];
    const canvas = makeCanvas(spec.width, spec.height);
    if (canvas) {
      const ctx = canvas.getContext('2d');
      drawZone(ctx, spec, rng);
    }
    zones[spec.id] = { spec, canvas };
  }

  const parcelCanvas = drawParcelTexture();
  const glassCanvas = drawGlassTexture();
  const treadCanvas = drawTireTreadTexture();
  const whiteCanvas = drawWhitePaintTexture();
  const lightCanvas = drawLightSolidTexture();
  const darkCanvas = drawDarkSolidTexture();

  const atlasCanvas = makeCanvas(ATLAS_SIZE, ATLAS_SIZE);
  if (atlasCanvas) {
    const ctx = atlasCanvas.getContext('2d');
    ctx.fillStyle = PALETTE.WHITE;
    ctx.fillRect(0, 0, ATLAS_SIZE, ATLAS_SIZE);

    for (const id of ['Z1', 'Z2', 'Z3', 'Z4', 'Z5', 'Z6', 'Z7', 'Z8']) {
      const r = ATLAS_RECTS[id];
      if (zones[id].canvas) ctx.drawImage(zones[id].canvas, r.x, r.y, r.w, r.h);
    }

    const extraDraws = [
      ['PARCEL', parcelCanvas],
      ['GLASS', glassCanvas],
      ['TREAD', treadCanvas],
      ['SOLID_WHITE', whiteCanvas],
      ['SOLID_LIGHT', lightCanvas],
      ['SOLID_DARK', darkCanvas],
    ];
    for (const [key, src] of extraDraws) {
      if (src) {
        const r = ATLAS_RECTS[key];
        ctx.drawImage(src, r.x, r.y, r.w, r.h);
      }
    }
  }

  return {
    zones,
    atlasCanvas,
    atlasSize: ATLAS_SIZE,
    rects: ATLAS_RECTS,
  };
}
