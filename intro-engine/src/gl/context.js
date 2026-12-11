// WebGL2 context lifecycle, DPR-aware sizing, and context-loss recovery (Section 8.2).

const CONTEXT_OPTIONS = {
  alpha: false,
  antialias: true,
  depth: true,
  stencil: false,
  powerPreference: 'high-performance',
  preserveDrawingBuffer: false,
};

/**
 * Initialize WebGL2 on `canvas`, attach ResizeObserver + DPR change listeners,
 * and wire context lost/restored handlers. Returns `null` if WebGL2 is unavailable.
 */
export function createGLContext(canvas, callbacks = {}) {
  if (!canvas || typeof canvas.getContext !== 'function') {
    return null;
  }

  const gl = canvas.getContext('webgl2', CONTEXT_OPTIONS);
  if (!gl) {
    return null;
  }

  const state = {
    canvas,
    gl,
    isLost: false,
    cssWidth: 0,
    cssHeight: 0,
    dpr: 1,
    cappedDpr: 1,
    resolutionScale: 1,
    width: 1,
    height: 1,
    maxWidth: 4096,
    maxHeight: 4096,
    setResolutionScale,
    updateSize,
    destroy,
  };

  function queryLimits() {
    const maxRenderbuffer = gl.getParameter(gl.MAX_RENDERBUFFER_SIZE) || 4096;
    const maxViewport = gl.getParameter(gl.MAX_VIEWPORT_DIMS);
    const maxVpW = maxViewport ? maxViewport[0] : maxRenderbuffer;
    const maxVpH = maxViewport ? maxViewport[1] : maxRenderbuffer;
    state.maxWidth = Math.min(maxRenderbuffer, maxVpW);
    state.maxHeight = Math.min(maxRenderbuffer, maxVpH);
  }

  function updateSize(scale = state.resolutionScale) {
    state.resolutionScale = scale;
    const rawDpr = window.devicePixelRatio || 1;
    const cappedDpr = rawDpr > 2 ? 2 : rawDpr;
    state.dpr = rawDpr;
    state.cappedDpr = cappedDpr;

    const cssW = canvas.clientWidth || window.innerWidth || 1;
    const cssH = canvas.clientHeight || window.innerHeight || 1;
    state.cssWidth = cssW;
    state.cssHeight = cssH;

    let targetW = Math.round(cssW * cappedDpr * scale);
    let targetH = Math.round(cssH * cappedDpr * scale);

    if (targetW < 1) targetW = 1;
    if (targetH < 1) targetH = 1;
    if (targetW > state.maxWidth) targetW = state.maxWidth;
    if (targetH > state.maxHeight) targetH = state.maxHeight;

    if (canvas.width !== targetW || canvas.height !== targetH) {
      canvas.width = targetW;
      canvas.height = targetH;
      state.width = targetW;
      state.height = targetH;
      if (!state.isLost) {
        gl.viewport(0, 0, targetW, targetH);
      }
      if (callbacks.onResize) {
        callbacks.onResize(state);
      }
    }
  }

  function setResolutionScale(nextScale) {
    if (nextScale === state.resolutionScale) return;
    updateSize(nextScale);
  }

  // Watch container CSS size changes via ResizeObserver.
  let resizeObserver = null;
  if (typeof ResizeObserver === 'function') {
    resizeObserver = new ResizeObserver(() => {
      updateSize();
    });
    resizeObserver.observe(canvas);
  }

  // Watch devicePixelRatio changes when dragging a window across monitors.
  let dprMediaQuery = null;
  const onDprChange = () => {
    bindDprWatcher();
    updateSize();
  };

  function bindDprWatcher() {
    if (dprMediaQuery && dprMediaQuery.removeEventListener) {
      dprMediaQuery.removeEventListener('change', onDprChange);
    }
    if (typeof window.matchMedia === 'function') {
      const dpr = window.devicePixelRatio || 1;
      dprMediaQuery = window.matchMedia(`(resolution: ${dpr}dppx)`);
      if (dprMediaQuery.addEventListener) {
        dprMediaQuery.addEventListener('change', onDprChange, { once: true });
      }
    }
  }

  const onContextLost = (event) => {
    event.preventDefault();
    state.isLost = true;
    if (callbacks.onContextLost) {
      callbacks.onContextLost(state);
    }
  };

  const onContextRestored = () => {
    state.isLost = false;
    queryLimits();
    updateSize();
    if (callbacks.onContextRestored) {
      callbacks.onContextRestored(state);
    }
  };

  canvas.addEventListener('webglcontextlost', onContextLost, false);
  canvas.addEventListener('webglcontextrestored', onContextRestored, false);

  queryLimits();
  updateSize(1);
  bindDprWatcher();

  function destroy() {
    if (resizeObserver) {
      resizeObserver.disconnect();
      resizeObserver = null;
    }
    if (dprMediaQuery && dprMediaQuery.removeEventListener) {
      dprMediaQuery.removeEventListener('change', onDprChange);
      dprMediaQuery = null;
    }
    canvas.removeEventListener('webglcontextlost', onContextLost, false);
    canvas.removeEventListener('webglcontextrestored', onContextRestored, false);
  }

  return state;
}
