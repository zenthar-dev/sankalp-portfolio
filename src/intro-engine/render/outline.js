// Outline geometry helpers for gap-free inverted-hull cel outlines (Section 5).
// Averaging normals across coincident positions lets sharp-edged meshes keep
// flat cel shading faces while extruding seamless silhouette outlines.

import { VERTEX_STRIDE_FLOATS } from '../gl/buffers.js';

// ASSUMPTION: 2.5 px outline thickness at 1080p drawing-buffer height (Section 5).
export const DEFAULT_OUTLINE_PX = 2.5;

/**
 * Compute smoothed unit normals by summing normals at identical quantized positions.
 * Intended for init-time mesh construction only (never called per frame).
 */
export function computeAveragedNormals(vertices, stride = VERTEX_STRIDE_FLOATS) {
  const vertexCount = Math.floor(vertices.length / stride);
  const accum = new Map();

  for (let i = 0; i < vertexCount; i++) {
    const base = i * stride;
    const key =
      `${Math.round(vertices[base] * 10000)},` +
      `${Math.round(vertices[base + 1] * 10000)},` +
      `${Math.round(vertices[base + 2] * 10000)}`;

    let sum = accum.get(key);
    if (!sum) {
      sum = [0, 0, 0];
      accum.set(key, sum);
    }
    sum[0] += vertices[base + 3];
    sum[1] += vertices[base + 4];
    sum[2] += vertices[base + 5];
  }

  const out = new Float32Array(vertexCount * 3);
  for (let i = 0; i < vertexCount; i++) {
    const base = i * stride;
    const key =
      `${Math.round(vertices[base] * 10000)},` +
      `${Math.round(vertices[base + 1] * 10000)},` +
      `${Math.round(vertices[base + 2] * 10000)}`;

    const sum = accum.get(key);
    const len = Math.hypot(sum[0], sum[1], sum[2]);
    const outBase = i * 3;
    if (len > 1e-8) {
      out[outBase] = sum[0] / len;
      out[outBase + 1] = sum[1] / len;
      out[outBase + 2] = sum[2] / len;
    } else {
      out[outBase] = vertices[base + 3];
      out[outBase + 1] = vertices[base + 4];
      out[outBase + 2] = vertices[base + 5];
    }
  }

  return out;
}
