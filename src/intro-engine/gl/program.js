// WebGL2 shader compilation, program linking, and uniform location caching.

/**
 * Compile a single vertex or fragment shader and throw with logs if invalid.
 */
export function compileShader(gl, type, source) {
  const shader = gl.createShader(type);
  if (!shader) {
    throw new Error('Failed to allocate WebGLShader.');
  }

  gl.shaderSource(shader, source);
  gl.compileShader(shader);

  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    const info = gl.getShaderInfoLog(shader) || 'Unknown shader compile error';
    gl.deleteShader(shader);
    const kind = type === gl.VERTEX_SHADER ? 'vertex' : 'fragment';
    throw new Error(`WebGL2 ${kind} shader compile failed:\n${info}`);
  }

  return shader;
}

/**
 * Compile vertex + fragment shaders, link them into a WebGLProgram, and cache
 * requested uniform locations once at init time (zero per-frame string lookups).
 */
export function createProgram(gl, vertexSource, fragmentSource, uniformNames = []) {
  const vertexShader = compileShader(gl, gl.VERTEX_SHADER, vertexSource);
  const fragmentShader = compileShader(gl, gl.FRAGMENT_SHADER, fragmentSource);

  const program = gl.createProgram();
  if (!program) {
    gl.deleteShader(vertexShader);
    gl.deleteShader(fragmentShader);
    throw new Error('Failed to allocate WebGLProgram.');
  }

  gl.attachShader(program, vertexShader);
  gl.attachShader(program, fragmentShader);
  gl.linkProgram(program);

  // Shaders are no longer needed once linked into the program.
  gl.detachShader(program, vertexShader);
  gl.detachShader(program, fragmentShader);
  gl.deleteShader(vertexShader);
  gl.deleteShader(fragmentShader);

  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    const info = gl.getProgramInfoLog(program) || 'Unknown program link error';
    gl.deleteProgram(program);
    throw new Error(`WebGL2 program link failed:\n${info}`);
  }

  const uniforms = {};
  for (let i = 0; i < uniformNames.length; i++) {
    const name = uniformNames[i];
    uniforms[name] = gl.getUniformLocation(program, name);
  }

  return { program, uniforms };
}

/**
 * Cleanly release a linked program wrapper.
 */
export function deleteProgram(gl, programResource) {
  if (!gl || !programResource) return;
  if (programResource.program) {
    gl.deleteProgram(programResource.program);
  }
}
