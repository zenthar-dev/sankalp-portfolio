// WebGL2 vertex/index buffer, wireframe line index, and instanced VAO helpers.
// Standard vertex layout: 8 floats per vertex [px, py, pz, nx, ny, nz, u, v].

export const VERTEX_STRIDE_FLOATS = 8;
export const VERTEX_STRIDE_BYTES = VERTEX_STRIDE_FLOATS * Float32Array.BYTES_PER_ELEMENT;

/**
 * Convert triangle indices into unique-ish line segment indices for ?wire debug view.
 */
export function buildWireIndices(triIndices) {
  const triCount = Math.floor(triIndices.length / 3);
  const UseUint32 = triIndices instanceof Uint32Array;
  const wire = UseUint32 ? new Uint32Array(triCount * 6) : new Uint16Array(triCount * 6);

  for (let i = 0; i < triCount; i++) {
    const a = triIndices[i * 3];
    const b = triIndices[i * 3 + 1];
    const c = triIndices[i * 3 + 2];
    const w = i * 6;
    wire[w] = a;
    wire[w + 1] = b;
    wire[w + 2] = b;
    wire[w + 3] = c;
    wire[w + 4] = c;
    wire[w + 5] = a;
  }
  return wire;
}

function bindBaseMeshAttributes(gl, vbo, smoothNormals) {
  gl.bindBuffer(gl.ARRAY_BUFFER, vbo);

  // Attribute 0: position (vec3)
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 3, gl.FLOAT, false, VERTEX_STRIDE_BYTES, 0);

  // Attribute 1: surface normal (vec3)
  gl.enableVertexAttribArray(1);
  gl.vertexAttribPointer(
    1,
    3,
    gl.FLOAT,
    false,
    VERTEX_STRIDE_BYTES,
    3 * Float32Array.BYTES_PER_ELEMENT,
  );

  // Attribute 2: uv (vec2)
  gl.enableVertexAttribArray(2);
  gl.vertexAttribPointer(
    2,
    2,
    gl.FLOAT,
    false,
    VERTEX_STRIDE_BYTES,
    6 * Float32Array.BYTES_PER_ELEMENT,
  );

  let outlineVbo = null;
  if (smoothNormals) {
    outlineVbo = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, outlineVbo);
    gl.bufferData(gl.ARRAY_BUFFER, smoothNormals, gl.STATIC_DRAW);
    // Attribute 3: averaged normal for inverted-hull outline extrusion (vec3)
    gl.enableVertexAttribArray(3);
    gl.vertexAttribPointer(3, 3, gl.FLOAT, false, 3 * Float32Array.BYTES_PER_ELEMENT, 0);
  }

  return outlineVbo;
}

/**
 * Upload interleaved geometry (`{ vertices, indices }`) into a VAO, optional smooth
 * normal VBO (loc 3), and wireframe index buffer.
 */
export function createMeshBuffers(gl, geometry, smoothNormals = null, withWire = true) {
  const vao = gl.createVertexArray();
  const vbo = gl.createBuffer();
  const ibo = gl.createBuffer();

  if (!vao || !vbo || !ibo) {
    throw new Error('Failed to allocate WebGL2 mesh buffers.');
  }

  gl.bindVertexArray(vao);
  gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
  gl.bufferData(gl.ARRAY_BUFFER, geometry.vertices, gl.STATIC_DRAW);
  const outlineVbo = bindBaseMeshAttributes(gl, vbo, smoothNormals);

  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ibo);
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, geometry.indices, gl.STATIC_DRAW);

  let wireVao = null;
  let wireIbo = null;
  let wireIndexCount = 0;

  if (withWire) {
    const wireIndices = buildWireIndices(geometry.indices);
    wireIndexCount = wireIndices.length;
    wireVao = gl.createVertexArray();
    wireIbo = gl.createBuffer();
    gl.bindVertexArray(wireVao);
    gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, VERTEX_STRIDE_BYTES, 0);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, wireIbo);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, wireIndices, gl.STATIC_DRAW);
  }

  gl.bindVertexArray(null);
  gl.bindBuffer(gl.ARRAY_BUFFER, null);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, null);

  const indexType =
    geometry.indices instanceof Uint32Array ? gl.UNSIGNED_INT : gl.UNSIGNED_SHORT;

  return {
    vao,
    vbo,
    ibo,
    outlineVbo,
    wireVao,
    wireIbo,
    wireIndexCount,
    indexCount: geometry.indices.length,
    indexType,
    isInstanced: false,
  };
}

/**
 * Upload an instanced mesh whose per-instance mat4 columns bind to locations 4..7.
 */
export function createInstancedMeshBuffers(gl, geometry, smoothNormals, maxInstances) {
  const vao = gl.createVertexArray();
  const vbo = gl.createBuffer();
  const ibo = gl.createBuffer();
  const instanceVbo = gl.createBuffer();

  if (!vao || !vbo || !ibo || !instanceVbo) {
    throw new Error('Failed to allocate WebGL2 instanced mesh buffers.');
  }

  gl.bindVertexArray(vao);
  gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
  gl.bufferData(gl.ARRAY_BUFFER, geometry.vertices, gl.STATIC_DRAW);
  const outlineVbo = bindBaseMeshAttributes(gl, vbo, smoothNormals);

  gl.bindBuffer(gl.ARRAY_BUFFER, instanceVbo);
  gl.bufferData(gl.ARRAY_BUFFER, maxInstances * 16 * Float32Array.BYTES_PER_ELEMENT, gl.DYNAMIC_DRAW);

  const matStride = 16 * Float32Array.BYTES_PER_ELEMENT;
  for (let col = 0; col < 4; col++) {
    const loc = 4 + col;
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 4, gl.FLOAT, false, matStride, col * 4 * Float32Array.BYTES_PER_ELEMENT);
    gl.vertexAttribDivisor(loc, 1);
  }

  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ibo);
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, geometry.indices, gl.STATIC_DRAW);

  // Wireframe instanced VAO sharing vbo & instanceVbo
  const wireIndices = buildWireIndices(geometry.indices);
  const wireVao = gl.createVertexArray();
  const wireIbo = gl.createBuffer();
  gl.bindVertexArray(wireVao);
  gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 3, gl.FLOAT, false, VERTEX_STRIDE_BYTES, 0);
  gl.bindBuffer(gl.ARRAY_BUFFER, instanceVbo);
  for (let col = 0; col < 4; col++) {
    const loc = 4 + col;
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 4, gl.FLOAT, false, matStride, col * 4 * Float32Array.BYTES_PER_ELEMENT);
    gl.vertexAttribDivisor(loc, 1);
  }
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, wireIbo);
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, wireIndices, gl.STATIC_DRAW);

  gl.bindVertexArray(null);
  gl.bindBuffer(gl.ARRAY_BUFFER, null);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, null);

  const indexType =
    geometry.indices instanceof Uint32Array ? gl.UNSIGNED_INT : gl.UNSIGNED_SHORT;

  return {
    vao,
    vbo,
    ibo,
    outlineVbo,
    instanceVbo,
    maxInstances,
    wireVao,
    wireIbo,
    wireIndexCount: wireIndices.length,
    indexCount: geometry.indices.length,
    indexType,
    isInstanced: true,
  };
}

export function uploadInstanceMatrices(gl, mesh, matricesFloat32) {
  gl.bindBuffer(gl.ARRAY_BUFFER, mesh.instanceVbo);
  gl.bufferSubData(gl.ARRAY_BUFFER, 0, matricesFloat32);
}

/**
 * Release all GPU buffer objects owned by a mesh.
 */
export function deleteMeshBuffers(gl, mesh) {
  if (!gl || !mesh) return;
  if (mesh.vao) gl.deleteVertexArray(mesh.vao);
  if (mesh.vbo) gl.deleteBuffer(mesh.vbo);
  if (mesh.ibo) gl.deleteBuffer(mesh.ibo);
  if (mesh.outlineVbo) gl.deleteBuffer(mesh.outlineVbo);
  if (mesh.instanceVbo) gl.deleteBuffer(mesh.instanceVbo);
  if (mesh.wireVao) gl.deleteVertexArray(mesh.wireVao);
  if (mesh.wireIbo) gl.deleteBuffer(mesh.wireIbo);
}
