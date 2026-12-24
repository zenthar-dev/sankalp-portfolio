// Road geometry along the X axis (y = 0).
// The invisible speed breaker at x = 0 is intentionally never modeled or drawn.

// ASSUMPTION: 120 m long x 14 m wide road covers all visible Shot A/B/C sightlines
// while the road shader fades smoothly to pure #000000 before reaching any edge.
export const ROAD_LENGTH_M = 120;
export const ROAD_WIDTH_M = 14;

/**
 * Create a flat ground plane at y = 0 with upward +Y normals.
 */
export function createRoadGeometry(length = ROAD_LENGTH_M, width = ROAD_WIDTH_M) {
  const hx = length * 0.5;
  const hz = width * 0.5;

  // Interleaved [px, py, pz, nx, ny, nz, u, v]
  const vertices = new Float32Array([
    -hx, 0,  hz, 0, 1, 0, 0, 1,
     hx, 0,  hz, 0, 1, 0, 1, 1,
     hx, 0, -hz, 0, 1, 0, 1, 0,
    -hx, 0, -hz, 0, 1, 0, 0, 0,
  ]);

  const indices = new Uint16Array([0, 1, 2, 0, 2, 3]);

  return { vertices, indices };
}
