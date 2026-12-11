// WebGL2 Canvas 2D texture upload with mipmaps and optional anisotropic filtering.

/**
 * Upload a Canvas 2D / ImageData source to a WebGL2 TEXTURE_2D with mipmaps.
 */
export function createTextureFromCanvas(gl, sourceCanvas) {
  if (!gl || !sourceCanvas) return null;

  const texture = gl.createTexture();
  if (!texture) {
    throw new Error('Failed to create WebGLTexture.');
  }

  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, sourceCanvas);
  gl.generateMipmap(gl.TEXTURE_2D);

  if (gl.getError() === gl.NO_ERROR) {
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  } else {
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  }
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

  const ext = gl.getExtension('EXT_texture_filter_anisotropic');
  if (ext) {
    const maxAniso = gl.getParameter(ext.MAX_TEXTURE_MAX_ANISOTROPY_EXT) || 1;
    gl.texParameterf(gl.TEXTURE_2D, ext.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(4, maxAniso));
  }

  gl.bindTexture(gl.TEXTURE_2D, null);
  return texture;
}

export function deleteTexture(gl, texture) {
  if (gl && texture) {
    gl.deleteTexture(texture);
  }
}
