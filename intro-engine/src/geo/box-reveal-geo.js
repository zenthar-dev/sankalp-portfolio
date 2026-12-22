// Geometry & procedural crack texture for the Part A Box-Break Reveal.
// Created once at startup; zero per-frame allocations.

import { mulberry32 } from '../core/math.js';
import { createBeveledBox } from './primitives.js';
import { PALETTE } from '../render/palette.js';

/**
 * Build 14 rigid pre-fractured box pieces (8 side slabs, 4 top flaps, 2 tape strips).
 * Each piece is centered around its own local origin so it tumbles cleanly.
 */
export function buildFracturedBoxPieces(seed = 0x424F58) {
  const rng = mulberry32(seed);
  const pieces = [];

  // 8 side/bottom beveled slabs
  for (let i = 0; i < 8; i++) {
    const w = 0.36 + rng() * 0.14;
    const h = 0.28 + rng() * 0.14;
    const d = 0.05;
    const outer = createBeveledBox(w, h, d, 0.015, i % 2 === 0 ? PALETTE.light : PALETTE.dark);
    pieces.push(outer);
  }

  // 4 top flaps
  for (let i = 0; i < 4; i++) {
    const w = 0.42 + rng() * 0.1;
    const h = 0.04;
    const d = 0.32 + rng() * 0.08;
    pieces.push(createBeveledBox(w, h, d, 0.012, PALETTE.light));
  }

  // 2 tape strips
  for (let i = 0; i < 2; i++) {
    pieces.push(createBeveledBox(0.55, 0.02, 0.08, 0.005, PALETTE.ink));
  }

  return pieces;
}

/**
 * Build 3 irregular top-face (+y) torn flap meshes along a seeded zig-zag seam,
 * plus `chipCount` small torn-edge debris shards.
 */
export function buildTopTornFlapsAndChips(flapCount = 3, chipCount = 5, seed = 0x544F50) {
  const rng = mulberry32(seed);
  const meshes = [];

  // 3 irregular top flaps (outer cardboard + dark inner backing)
  for (let i = 0; i < flapCount; i++) {
    const w = 0.28 + rng() * 0.12;
    const h = 0.035;
    const d = 0.34 + rng() * 0.14;
    meshes.push(createBeveledBox(w, h, d, 0.012, i % 2 === 0 ? PALETTE.light : PALETTE.dark));
  }

  // Small torn-edge debris chips
  for (let i = 0; i < chipCount; i++) {
    const cw = 0.06 + rng() * 0.05;
    const ch = 0.02;
    const cd = 0.05 + rng() * 0.05;
    meshes.push(createBeveledBox(cw, ch, cd, 0.005, i % 2 === 0 ? PALETTE.light : PALETTE.ink));
  }

  return meshes;
}

/**
 * Placeholder mark: plain white rounded cube, 0.7 m.
 */
export function buildPlaceholderMarkMesh(size = 0.7) {
  return createBeveledBox(size, size, size, 0.07, PALETTE.white);
}

/**
 * Procedural white hairline cracks on a black Canvas 2D (for crack mask).
 */
export function createCrackMaskCanvas(size = 256, seed = 0xC4AC) {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#000000';
  ctx.fillRect(0, 0, size, size);

  const rng = mulberry32(seed);
  ctx.strokeStyle = '#F2F2F2';
  ctx.lineCap = 'round';

  for (let c = 0; c < 14; c++) {
    let x = size * (0.2 + rng() * 0.6);
    let y = size * (0.2 + rng() * 0.6);
    let angle = rng() * Math.PI * 2;
    ctx.lineWidth = 1.2 + rng() * 1.4;
    ctx.beginPath();
    ctx.moveTo(x, y);
    const segs = 5 + Math.floor(rng() * 6);
    for (let s = 0; s < segs; s++) {
      angle += (rng() - 0.5) * 1.1;
      const len = 10 + rng() * 22;
      x += Math.cos(angle) * len;
      y += Math.sin(angle) * len;
      ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  return canvas;
}
