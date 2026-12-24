// Procedural 3D primitive builders producing interleaved [px, py, pz, nx, ny, nz, u, v] buffers.

function pushVertex(arr, px, py, pz, nx, ny, nz, u, v) {
  arr.push(px, py, pz, nx, ny, nz, u, v);
}

/**
 * Axis-aligned box centered at origin with crisp face normals (24 vertices, 36 indices).
 */
export function createBox(width = 1, height = 1, depth = 1) {
  const hx = width * 0.5;
  const hy = height * 0.5;
  const hz = depth * 0.5;

  const verts = [];
  const indices = [];

  const faces = [
    // +Z front
    { n: [0, 0, 1], c: [[-hx, -hy, hz], [hx, -hy, hz], [hx, hy, hz], [-hx, hy, hz]] },
    // -Z back
    { n: [0, 0, -1], c: [[hx, -hy, -hz], [-hx, -hy, -hz], [-hx, hy, -hz], [hx, hy, -hz]] },
    // +X right
    { n: [1, 0, 0], c: [[hx, -hy, hz], [hx, -hy, -hz], [hx, hy, -hz], [hx, hy, hz]] },
    // -X left
    { n: [-1, 0, 0], c: [[-hx, -hy, -hz], [-hx, -hy, hz], [-hx, hy, hz], [-hx, hy, -hz]] },
    // +Y top
    { n: [0, 1, 0], c: [[-hx, hy, hz], [hx, hy, hz], [hx, hy, -hz], [-hx, hy, -hz]] },
    // -Y bottom
    { n: [0, -1, 0], c: [[-hx, -hy, -hz], [hx, -hy, -hz], [hx, -hy, hz], [-hx, -hy, hz]] },
  ];

  const uvs = [
    [0, 0],
    [1, 0],
    [1, 1],
    [0, 1],
  ];

  for (let f = 0; f < faces.length; f++) {
    const face = faces[f];
    const baseVertex = f * 4;
    for (let i = 0; i < 4; i++) {
      const p = face.c[i];
      const uv = uvs[i];
      pushVertex(verts, p[0], p[1], p[2], face.n[0], face.n[1], face.n[2], uv[0], uv[1]);
    }
    indices.push(baseVertex, baseVertex + 1, baseVertex + 2, baseVertex, baseVertex + 2, baseVertex + 3);
  }

  return {
    vertices: new Float32Array(verts),
    indices: new Uint16Array(indices),
  };
}

/**
 * Chamfered box using a 1-step corner bevel for stylized chunky silhouettes.
 */
export function createBeveledBox(width = 1, height = 1, depth = 1, bevel = 0.08) {
  const b = Math.min(bevel, width * 0.25, height * 0.25, depth * 0.25);
  if (b <= 1e-5) {
    return createBox(width, height, depth);
  }

  const hx = width * 0.5;
  const hy = height * 0.5;
  const hz = depth * 0.5;
  const ix = hx - b;
  const iy = hy - b;
  const iz = hz - b;

  const verts = [];
  const indices = [];

  function addQuad(a, bPt, c, d) {
    const ux = bPt[0] - a[0];
    const uy = bPt[1] - a[1];
    const uz = bPt[2] - a[2];
    const vx = c[0] - a[0];
    const vy = c[1] - a[1];
    const vz = c[2] - a[2];
    let nx = uy * vz - uz * vy;
    let ny = uz * vx - ux * vz;
    let nz = ux * vy - uy * vx;
    const len = Math.hypot(nx, ny, nz) || 1;
    nx /= len;
    ny /= len;
    nz /= len;

    const base = verts.length / 8;
    pushVertex(verts, a[0], a[1], a[2], nx, ny, nz, 0, 0);
    pushVertex(verts, bPt[0], bPt[1], bPt[2], nx, ny, nz, 1, 0);
    pushVertex(verts, c[0], c[1], c[2], nx, ny, nz, 1, 1);
    pushVertex(verts, d[0], d[1], d[2], nx, ny, nz, 0, 1);
    indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
  }

  function addTri(a, bPt, c) {
    const ux = bPt[0] - a[0];
    const uy = bPt[1] - a[1];
    const uz = bPt[2] - a[2];
    const vx = c[0] - a[0];
    const vy = c[1] - a[1];
    const vz = c[2] - a[2];
    let nx = uy * vz - uz * vy;
    let ny = uz * vx - ux * vz;
    let nz = ux * vy - uy * vx;
    const len = Math.hypot(nx, ny, nz) || 1;
    nx /= len;
    ny /= len;
    nz /= len;

    const base = verts.length / 8;
    pushVertex(verts, a[0], a[1], a[2], nx, ny, nz, 0, 0);
    pushVertex(verts, bPt[0], bPt[1], bPt[2], nx, ny, nz, 1, 0);
    pushVertex(verts, c[0], c[1], c[2], nx, ny, nz, 0.5, 1);
    indices.push(base, base + 1, base + 2);
  }

  // 6 inset main faces
  addQuad([-ix, -iy, hz], [ix, -iy, hz], [ix, iy, hz], [-ix, iy, hz]); // +Z
  addQuad([ix, -iy, -hz], [-ix, -iy, -hz], [-ix, iy, -hz], [ix, iy, -hz]); // -Z
  addQuad([hx, -iy, iz], [hx, -iy, -iz], [hx, iy, -iz], [hx, iy, iz]); // +X
  addQuad([-hx, -iy, -iz], [-hx, -iy, iz], [-hx, iy, iz], [-hx, iy, -iz]); // -X
  addQuad([-ix, hy, iz], [ix, hy, iz], [ix, hy, -iz], [-ix, hy, -iz]); // +Y
  addQuad([-ix, -hy, -iz], [ix, -hy, -iz], [ix, -hy, iz], [-ix, -hy, iz]); // -Y

  // 12 edge chamfer quads
  addQuad([-ix, iy, hz], [ix, iy, hz], [ix, hy, iz], [-ix, hy, iz]); // +Z/+Y
  addQuad([-ix, -hy, iz], [ix, -hy, iz], [ix, -iy, hz], [-ix, -iy, hz]); // +Z/-Y
  addQuad([ix, -iy, hz], [hx, -iy, iz], [hx, iy, iz], [ix, iy, hz]); // +Z/+X
  addQuad([-hx, -iy, iz], [-ix, -iy, hz], [-ix, iy, hz], [-hx, iy, iz]); // +Z/-X

  addQuad([ix, iy, -hz], [-ix, iy, -hz], [-ix, hy, -iz], [ix, hy, -iz]); // -Z/+Y
  addQuad([ix, -hy, -iz], [-ix, -hy, -iz], [-ix, -iy, -hz], [ix, -iy, -hz]); // -Z/-Y
  addQuad([hx, -iy, -iz], [ix, -iy, -hz], [ix, iy, -hz], [hx, iy, -iz]); // -Z/+X
  addQuad([-ix, -iy, -hz], [-hx, -iy, -iz], [-hx, iy, -iz], [-ix, iy, -hz]); // -Z/-X

  addQuad([hx, iy, iz], [hx, iy, -iz], [ix, hy, -iz], [ix, hy, iz]); // +X/+Y
  addQuad([ix, -hy, iz], [ix, -hy, -iz], [hx, -iy, -iz], [hx, -iy, iz]); // +X/-Y
  addQuad([-hx, iy, -iz], [-hx, iy, iz], [-ix, hy, iz], [-ix, hy, -iz]); // -X/+Y
  addQuad([-hx, -iy, iz], [-hx, -iy, -iz], [-ix, -hy, -iz], [-ix, -hy, iz]); // -X/-Y

  // 8 corner bevel triangles
  addTri([ix, iy, hz], [hx, iy, iz], [ix, hy, iz]);
  addTri([-ix, iy, hz], [-ix, hy, iz], [-hx, iy, iz]);
  addTri([ix, -iy, hz], [ix, -hy, iz], [hx, -iy, iz]);
  addTri([-ix, -iy, hz], [-hx, -iy, iz], [-ix, -hy, iz]);

  addTri([ix, iy, -hz], [ix, hy, -iz], [hx, iy, -iz]);
  addTri([-ix, iy, -hz], [-hx, iy, -iz], [-ix, hy, -iz]);
  addTri([ix, -iy, -hz], [hx, -iy, -iz], [ix, -hy, -iz]);
  addTri([-ix, -iy, -hz], [-ix, -hy, -iz], [-hx, -iy, -iz]);

  return {
    vertices: new Float32Array(verts),
    indices: new Uint16Array(indices),
  };
}

/**
 * Cylinder along the Y axis centered at the origin with top and bottom caps.
 */
export function createCylinder(
  radiusTop = 0.5,
  radiusBottom = 0.5,
  height = 1,
  radialSegments = 16,
) {
  const segs = Math.max(3, Math.floor(radialSegments));
  const halfH = height * 0.5;
  const verts = [];
  const indices = [];

  const slope = radiusBottom - radiusTop;
  const sideStart = 0;

  for (let i = 0; i <= segs; i++) {
    const u = i / segs;
    const theta = u * Math.PI * 2;
    const sin = Math.sin(theta);
    const cos = Math.cos(theta);

    const nxRaw = sin;
    const nyRaw = slope / (height || 1);
    const nzRaw = cos;
    const nLen = Math.hypot(nxRaw, nyRaw, nzRaw) || 1;
    const nx = nxRaw / nLen;
    const ny = nyRaw / nLen;
    const nz = nzRaw / nLen;

    pushVertex(verts, radiusTop * sin, halfH, radiusTop * cos, nx, ny, nz, u, 1);
    pushVertex(verts, radiusBottom * sin, -halfH, radiusBottom * cos, nx, ny, nz, u, 0);
  }

  for (let i = 0; i < segs; i++) {
    const a = sideStart + i * 2;
    const b = a + 1;
    const c = a + 2;
    const d = a + 3;
    indices.push(a, b, c, c, b, d);
  }

  // Top cap
  if (radiusTop > 0) {
    const topCenter = verts.length / 8;
    pushVertex(verts, 0, halfH, 0, 0, 1, 0, 0.5, 0.5);
    for (let i = 0; i <= segs; i++) {
      const theta = (i / segs) * Math.PI * 2;
      const sin = Math.sin(theta);
      const cos = Math.cos(theta);
      pushVertex(
        verts,
        radiusTop * sin,
        halfH,
        radiusTop * cos,
        0,
        1,
        0,
        sin * 0.5 + 0.5,
        cos * 0.5 + 0.5,
      );
    }
    for (let i = 0; i < segs; i++) {
      indices.push(topCenter, topCenter + 1 + i, topCenter + 2 + i);
    }
  }

  // Bottom cap
  if (radiusBottom > 0) {
    const botCenter = verts.length / 8;
    pushVertex(verts, 0, -halfH, 0, 0, -1, 0, 0.5, 0.5);
    for (let i = 0; i <= segs; i++) {
      const theta = (i / segs) * Math.PI * 2;
      const sin = Math.sin(theta);
      const cos = Math.cos(theta);
      pushVertex(
        verts,
        radiusBottom * sin,
        -halfH,
        radiusBottom * cos,
        0,
        -1,
        0,
        sin * 0.5 + 0.5,
        cos * 0.5 + 0.5,
      );
    }
    for (let i = 0; i < segs; i++) {
      indices.push(botCenter, botCenter + 2 + i, botCenter + 1 + i);
    }
  }

  return {
    vertices: new Float32Array(verts),
    indices: new Uint16Array(indices),
  };
}
