// Init-time geometry transform, UV atlas mapping, bounds, and merge utilities.

import { mat4 } from '../core/math.js';
import { VERTEX_STRIDE_FLOATS } from '../gl/buffers.js';
import { mapUvToAtlas } from './truck-art.js';

/**
 * Return a transformed copy of `geometry` using a 4x4 matrix (init-time only).
 */
export function transformGeometry(geometry, matrix) {
  const src = geometry.vertices;
  const out = new Float32Array(src.length);
  const normalMat = new Float32Array(9);
  mat4.normalFromMat4(normalMat, matrix);

  const count = Math.floor(src.length / VERTEX_STRIDE_FLOATS);
  for (let i = 0; i < count; i++) {
    const base = i * VERTEX_STRIDE_FLOATS;
    const px = src[base];
    const py = src[base + 1];
    const pz = src[base + 2];

    out[base] = matrix[0] * px + matrix[4] * py + matrix[8] * pz + matrix[12];
    out[base + 1] = matrix[1] * px + matrix[5] * py + matrix[9] * pz + matrix[13];
    out[base + 2] = matrix[2] * px + matrix[6] * py + matrix[10] * pz + matrix[14];

    const nx = src[base + 3];
    const ny = src[base + 4];
    const nz = src[base + 5];

    const tnx = normalMat[0] * nx + normalMat[3] * ny + normalMat[6] * nz;
    const tny = normalMat[1] * nx + normalMat[4] * ny + normalMat[7] * nz;
    const tnz = normalMat[2] * nx + normalMat[5] * ny + normalMat[8] * nz;
    const nLen = Math.hypot(tnx, tny, tnz) || 1;

    out[base + 3] = tnx / nLen;
    out[base + 4] = tny / nLen;
    out[base + 5] = tnz / nLen;
    out[base + 6] = src[base + 6];
    out[base + 7] = src[base + 7];
  }

  return {
    vertices: out,
    indices: geometry.indices.slice(),
  };
}

/**
 * Map all vertex UVs in `geometry` into a packed sub-rect of the truck-art atlas.
 * Optional `faceFilter(nx, ny, nz)` applies `rectKey` to matching faces and
 * `fallbackRectKey` to remaining faces (useful for painting only the front/outer side).
 */
export function mapGeometryAtlasUv(geometry, rectKey, faceFilter = null, fallbackRectKey = 'SOLID_WHITE') {
  const verts = geometry.vertices;
  const count = Math.floor(verts.length / VERTEX_STRIDE_FLOATS);

  for (let i = 0; i < count; i++) {
    const base = i * VERTEX_STRIDE_FLOATS;
    const useKey =
      !faceFilter || faceFilter(verts[base + 3], verts[base + 4], verts[base + 5])
        ? rectKey
        : fallbackRectKey;
    const [u, v] = mapUvToAtlas(verts[base + 6], verts[base + 7], useKey);
    verts[base + 6] = u;
    verts[base + 7] = v;
  }

  return geometry;
}

/**
 * Merge multiple `{ vertices, indices }` chunks into one static mesh buffer.
 */
export function mergeGeometries(geometries) {
  let totalVertexFloats = 0;
  let totalIndices = 0;

  for (let i = 0; i < geometries.length; i++) {
    totalVertexFloats += geometries[i].vertices.length;
    totalIndices += geometries[i].indices.length;
  }

  const totalVertices = Math.floor(totalVertexFloats / VERTEX_STRIDE_FLOATS);
  const vertices = new Float32Array(totalVertexFloats);
  const indices =
    totalVertices > 65535 ? new Uint32Array(totalIndices) : new Uint16Array(totalIndices);

  let vOffset = 0;
  let iOffset = 0;
  let baseVertex = 0;

  for (let i = 0; i < geometries.length; i++) {
    const geom = geometries[i];
    vertices.set(geom.vertices, vOffset);
    for (let k = 0; k < geom.indices.length; k++) {
      indices[iOffset + k] = geom.indices[k] + baseVertex;
    }
    vOffset += geom.vertices.length;
    iOffset += geom.indices.length;
    baseVertex += Math.floor(geom.vertices.length / VERTEX_STRIDE_FLOATS);
  }

  return { vertices, indices };
}

/**
 * Compute axis-aligned bounding box across one or more geometry objects.
 */
export function computeGeometryBounds(geometries) {
  let minX = Infinity, minY = Infinity, minZ = Infinity;
  let maxX = -Infinity, maxY = -Infinity, maxZ = -Infinity;
  let hasNaN = false;

  for (let g = 0; g < geometries.length; g++) {
    const verts = geometries[g].vertices;
    const count = Math.floor(verts.length / VERTEX_STRIDE_FLOATS);
    for (let i = 0; i < count; i++) {
      const b = i * VERTEX_STRIDE_FLOATS;
      const x = verts[b];
      const y = verts[b + 1];
      const z = verts[b + 2];
      if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(z)) {
        hasNaN = true;
        continue;
      }
      if (x < minX) minX = x;
      if (y < minY) minY = y;
      if (z < minZ) minZ = z;
      if (x > maxX) maxX = x;
      if (y > maxY) maxY = y;
      if (z > maxZ) maxZ = z;
    }
  }

  return {
    min: [minX, minY, minZ],
    max: [maxX, maxY, maxZ],
    size: [maxX - minX, maxY - minY, maxZ - minZ],
    hasNaN,
  };
}
