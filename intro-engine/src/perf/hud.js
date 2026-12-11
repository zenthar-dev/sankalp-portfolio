// Performance telemetry and toggleable HUD overlay (Section 8.3).
//
// Uses preallocated Float32Array ring buffers and an in-place sort so tracking
// frame timings creates zero per-frame allocations. DOM text updates at most 4 Hz.

export const BUFFER_CAPACITY = 240;

const COMMON_REFRESH_RATES = [60, 75, 90, 120, 144, 165, 240];
const HUD_UPDATE_INTERVAL_MS = 250; // 4 times per second
// ASSUMPTION: wait 15 samples before counting dropped frames so refresh-rate
// estimation settles after initial mount.
const DROP_WARMUP_SAMPLES = 15;
// ASSUMPTION: ignore intervals > 100 ms when calculating FPS/drops (tab switches).
const MAX_FRAME_INTERVAL_MS = 100;

/**
 * In-place Shell sort over `buf[0 .. count - 1]` — allocates zero arrays or objects.
 */
export function sortFloat32InPlace(buf, count) {
  let gap = count >> 1;
  while (gap > 0) {
    for (let i = gap; i < count; i++) {
      const temp = buf[i];
      let j = i;
      while (j >= gap && buf[j - gap] > temp) {
        buf[j] = buf[j - gap];
        j -= gap;
      }
      buf[j] = temp;
    }
    gap >>= 1;
  }
}

/**
 * Snap an observed median frame interval (ms) to the closest standard display Hz.
 */
export function snapRefreshRate(medianIntervalMs) {
  if (!Number.isFinite(medianIntervalMs) || medianIntervalMs <= 0) {
    return 60;
  }
  const rawHz = 1000 / medianIntervalMs;
  let bestHz = COMMON_REFRESH_RATES[0];
  let bestDiff = Math.abs(rawHz - bestHz);

  for (let i = 1; i < COMMON_REFRESH_RATES.length; i++) {
    const rate = COMMON_REFRESH_RATES[i];
    const diff = Math.abs(rawHz - rate);
    if (diff < bestDiff) {
      bestDiff = diff;
      bestHz = rate;
    }
  }

  return bestHz;
}

/**
 * Read percentile p (0..1) from a pre-sorted array slice `buf[0 .. count - 1]`.
 */
export function percentileFromSorted(sortedBuf, count, p) {
  if (count <= 0) return 0;
  const idx = Math.min(count - 1, Math.max(0, Math.ceil(p * count) - 1));
  return sortedBuf[idx];
}

export class PerfStats {
  constructor(capacity = BUFFER_CAPACITY) {
    this.capacity = capacity;
    this.frameIntervals = new Float32Array(capacity);
    this.cpuTimes = new Float32Array(capacity);
    this.scratchSort = new Float32Array(capacity);

    this.writeIndex = 0;
    this.sampleCount = 0;
    this.totalSamples = 0;
    this.droppedFrames = 0;
    this.estimatedHz = 60;
    this.expectedIntervalMs = 1000 / 60;
  }

  /**
   * Record one frame's interval and CPU work time into preallocated ring buffers.
   */
  recordFrame(frameIntervalMs, cpuMs) {
    if (!Number.isFinite(frameIntervalMs) || frameIntervalMs <= 0) {
      return;
    }

    const clampedInterval =
      frameIntervalMs > MAX_FRAME_INTERVAL_MS ? MAX_FRAME_INTERVAL_MS : frameIntervalMs;
    const safeCpu = Number.isFinite(cpuMs) && cpuMs >= 0 ? cpuMs : 0;

    this.frameIntervals[this.writeIndex] = clampedInterval;
    this.cpuTimes[this.writeIndex] = safeCpu;
    this.writeIndex = (this.writeIndex + 1) % this.capacity;
    if (this.sampleCount < this.capacity) {
      this.sampleCount += 1;
    }
    this.totalSamples += 1;

    // Refresh estimated Hz from median periodically (or during warm-up) using scratch buffer.
    if (this.totalSamples <= DROP_WARMUP_SAMPLES || (this.totalSamples & 7) === 0) {
      this._refreshEstimatedHz();
    }

    if (
      this.totalSamples > DROP_WARMUP_SAMPLES &&
      clampedInterval > 1.5 * this.expectedIntervalMs
    ) {
      this.droppedFrames += 1;
    }
  }

  _refreshEstimatedHz() {
    const n = this.sampleCount;
    if (n === 0) return;

    for (let i = 0; i < n; i++) {
      this.scratchSort[i] = this.frameIntervals[i];
    }
    sortFloat32InPlace(this.scratchSort, n);
    const median = percentileFromSorted(this.scratchSort, n, 0.5);
    this.estimatedHz = snapRefreshRate(median);
    this.expectedIntervalMs = 1000 / this.estimatedHz;
  }

  /**
   * Write current summary metrics into a preallocated `out` object (zero allocations).
   */
  computeMetrics(
    out = {
      avgIntervalMs: 0,
      medianMs: 0,
      p95Ms: 0,
      p99Ms: 0,
      avgCpuMs: 0,
      estimatedHz: 60,
      expectedIntervalMs: 1000 / 60,
      droppedFrames: 0,
    },
  ) {
    const n = this.sampleCount;
    if (n === 0) {
      out.avgIntervalMs = 0;
      out.medianMs = 0;
      out.p95Ms = 0;
      out.p99Ms = 0;
      out.avgCpuMs = 0;
      out.estimatedHz = this.estimatedHz;
      out.expectedIntervalMs = this.expectedIntervalMs;
      out.droppedFrames = this.droppedFrames;
      return out;
    }

    let sumInterval = 0;
    let sumCpu = 0;
    for (let i = 0; i < n; i++) {
      const iv = this.frameIntervals[i];
      sumInterval += iv;
      sumCpu += this.cpuTimes[i];
      this.scratchSort[i] = iv;
    }

    sortFloat32InPlace(this.scratchSort, n);
    const median = percentileFromSorted(this.scratchSort, n, 0.5);

    this.estimatedHz = snapRefreshRate(median);
    this.expectedIntervalMs = 1000 / this.estimatedHz;

    out.avgIntervalMs = sumInterval / n;
    out.medianMs = median;
    out.p95Ms = percentileFromSorted(this.scratchSort, n, 0.95);
    out.p99Ms = percentileFromSorted(this.scratchSort, n, 0.99);
    out.avgCpuMs = sumCpu / n;
    out.estimatedHz = this.estimatedHz;
    out.expectedIntervalMs = this.expectedIntervalMs;
    out.droppedFrames = this.droppedFrames;
    return out;
  }
}

/**
 * Browser HUD overlay toggled with `H` or `?hud`. Updates DOM text at 4 Hz.
 */
export class PerfHud {
  constructor(stats) {
    this.stats = stats;
    this.visible = false;
    this._lastUpdateMs = -Infinity;
    this._metricsOut = {
      avgIntervalMs: 0,
      medianMs: 0,
      p95Ms: 0,
      p99Ms: 0,
      avgCpuMs: 0,
      estimatedHz: 60,
      expectedIntervalMs: 1000 / 60,
      droppedFrames: 0,
    };

    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      this.visible = params.has('hud') && !params.has('hud-off');
    }

    this._el = this._createElement();
    this._applyVisibility();

    this._onKeyDown = (event) => {
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      if (event.key === 'h' || event.key === 'H') {
        this.toggle();
      }
    };

    if (typeof window !== 'undefined') {
      window.addEventListener('keydown', this._onKeyDown);
    }
  }

  _createElement() {
    if (typeof document === 'undefined') return null;

    const el = document.createElement('pre');
    el.setAttribute('aria-live', 'off');
    el.style.position = 'fixed';
    el.style.top = '12px';
    el.style.left = '12px';
    el.style.margin = '0';
    el.style.padding = '8px 10px';
    el.style.background = 'rgba(17, 17, 17, 0.86)';
    el.style.border = '1px solid #2B2B2B';
    el.style.color = '#F2F2F2';
    el.style.fontFamily = "ui-monospace, 'SFMono-Regular', Menlo, monospace";
    el.style.fontSize = '12px';
    el.style.lineHeight = '1.4';
    el.style.pointerEvents = 'none';
    el.style.zIndex = '1000';
    document.body.appendChild(el);
    return el;
  }

  _applyVisibility() {
    if (!this._el) return;
    this._el.style.display = this.visible ? 'block' : 'none';
  }

  toggle() {
    this.visible = !this.visible;
    this._applyVisibility();
    if (this.visible) {
      this._lastUpdateMs = -Infinity;
    }
  }

  /**
   * Called each frame; only computes formatted text & writes DOM every 250 ms when visible.
   */
  render(
    nowMs,
    resolutionScale,
    dpr,
    canvasWidth,
    canvasHeight,
    phaseName,
    timelineTime,
    drawCalls = null,
    diagText = '',
  ) {
    if (!this.visible || !this._el) return;
    if (nowMs - this._lastUpdateMs < HUD_UPDATE_INTERVAL_MS) return;

    this._lastUpdateMs = nowMs;
    const m = this.stats.computeMetrics(this._metricsOut);
    const drawText = drawCalls !== null ? ` | draws ${drawCalls}` : '';
    const extraText = diagText ? ` | ${diagText}` : '';

    this._el.textContent =
      `DISPLAY  ~${m.estimatedHz} Hz (exp ${m.expectedIntervalMs.toFixed(2)} ms)\n` +
      `FRAME    avg ${m.avgIntervalMs.toFixed(2)} ms | p95 ${m.p95Ms.toFixed(2)} | p99 ${m.p99Ms.toFixed(2)}\n` +
      `CPU      avg ${m.avgCpuMs.toFixed(2)} ms | drops ${m.droppedFrames}\n` +
      `RENDER   scale ${resolutionScale.toFixed(2)} | dpr ${dpr.toFixed(2)} | ${canvasWidth}x${canvasHeight}${drawText}\n` +
      `TIMELINE ${phaseName} | t=${timelineTime.toFixed(2)}s${extraText}`;
  }

  destroy() {
    if (typeof window !== 'undefined') {
      window.removeEventListener('keydown', this._onKeyDown);
    }
    if (this._el && this._el.parentNode) {
      this._el.parentNode.removeChild(this._el);
    }
    this._el = null;
  }
}
