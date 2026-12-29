/**
 * Plain JavaScript controller for the two-layer Sakura Shrine background video.
 *
 * Responsibilities:
 * - Pick the initial stage from the visitor's local clock and seek to its anchor.
 * - Loop playback strictly inside the active stage's part(s), including Morning's wrap.
 * - Check the local clock once per second and crossfade between the two <video> elements.
 * - Pause both videos when the tab is hidden; resume the active video when visible again.
 * - Respect prefers-reduced-motion: show the poster or stage anchor frame with no playback.
 */

import {
  CYCLE_DURATION_S,
  getPartIndexForTime,
  getStageFromClock,
} from './sakura-shrine-stages.js';

const CLOCK_INTERVAL_MS = 1000;
const CROSSFADE_DURATION_MS = 1800;
const END_EPSILON_S = 0.04;
const SEEK_MATCH_EPSILON_S = 0.02;
const REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)';

function safePlay(video) {
  video.muted = true;
  video.playsInline = true;
  const playPromise = video.play();
  if (playPromise && typeof playPromise.catch === 'function') {
    playPromise.catch(() => {
      // Autoplay or quick pause interruption — safe to ignore silently.
    });
  }
}

export function createSakuraShrineController(videoA, videoB, options = {}) {
  if (!videoA || !videoB) {
    return { destroy() {} };
  }

  const activeClass = options.activeClass || 'is-active';
  const getNow = typeof options.getNow === 'function' ? options.getNow : () => new Date();
  const videos = [videoA, videoB];
  const pendingCleanups = [null, null];

  const motionQuery =
    typeof window !== 'undefined' && typeof window.matchMedia === 'function'
      ? window.matchMedia(REDUCED_MOTION_QUERY)
      : null;

  let activeIdx = 0;
  let currentStage = getStageFromClock(getNow());
  let partIndex = getPartIndexForTime(currentStage, currentStage.anchor);
  let reducedMotion = motionQuery ? motionQuery.matches : false;
  let tabHidden = typeof document !== 'undefined' ? document.hidden : false;
  let destroyed = false;
  let transitionToken = 0;

  let clockTimer = 0;
  let pauseStandbyTimer = 0;
  let vfcHandle = 0;
  let vfcVideo = null;
  let monitoredVideo = null;

  function setActiveClasses(nextActiveIdx) {
    videos[nextActiveIdx].classList.add(activeClass);
    videos[1 - nextActiveIdx].classList.remove(activeClass);
  }

  function clearPendingFor(idx) {
    if (pendingCleanups[idx]) {
      pendingCleanups[idx]();
      pendingCleanups[idx] = null;
    }
  }

  function clearPauseStandbyTimer() {
    if (pauseStandbyTimer) {
      window.clearTimeout(pauseStandbyTimer);
      pauseStandbyTimer = 0;
    }
  }

  function stopClockTimer() {
    if (clockTimer) {
      window.clearInterval(clockTimer);
      clockTimer = 0;
    }
  }

  function cancelFrameMonitor() {
    if (vfcHandle && vfcVideo && typeof vfcVideo.cancelVideoFrameCallback === 'function') {
      vfcVideo.cancelVideoFrameCallback(vfcHandle);
    }
    vfcHandle = 0;
    vfcVideo = null;
  }

  function detachBoundaryListeners() {
    cancelFrameMonitor();
    if (monitoredVideo) {
      monitoredVideo.removeEventListener('timeupdate', handleBoundaryCheck);
      monitoredVideo.removeEventListener('ended', handleVideoEnded);
      monitoredVideo = null;
    }
  }

  function scheduleFrameMonitor(video) {
    cancelFrameMonitor();
    if (
      destroyed ||
      reducedMotion ||
      tabHidden ||
      video !== videos[activeIdx] ||
      typeof video.requestVideoFrameCallback !== 'function'
    ) {
      return;
    }
    vfcVideo = video;
    vfcHandle = video.requestVideoFrameCallback(() => {
      vfcHandle = 0;
      vfcVideo = null;
      if (destroyed || reducedMotion || tabHidden || video !== videos[activeIdx]) {
        return;
      }
      handleBoundaryCheck();
      scheduleFrameMonitor(video);
    });
  }

  function attachBoundaryListeners(video) {
    detachBoundaryListeners();
    if (destroyed) return;
    monitoredVideo = video;
    video.addEventListener('timeupdate', handleBoundaryCheck);
    video.addEventListener('ended', handleVideoEnded);
    scheduleFrameMonitor(video);
  }

  /**
   * Seek a video element safely, waiting for metadata (and optionally a decoded frame).
   * Any prior pending seek on the same video index is cleanly cancelled.
   */
  function prepareSeek(idx, targetTime, waitForFrame, onReady) {
    clearPendingFor(idx);
    const video = videos[idx];
    let done = false;
    let metadataListener = null;
    let seekedListener = null;
    let dataListener = null;

    const cleanup = () => {
      if (metadataListener) {
        video.removeEventListener('loadedmetadata', metadataListener);
        metadataListener = null;
      }
      if (seekedListener) {
        video.removeEventListener('seeked', seekedListener);
        seekedListener = null;
      }
      if (dataListener) {
        video.removeEventListener('loadeddata', dataListener);
        video.removeEventListener('canplay', dataListener);
        dataListener = null;
      }
    };

    pendingCleanups[idx] = cleanup;

    const finish = () => {
      if (done || destroyed) return;
      done = true;
      cleanup();
      pendingCleanups[idx] = null;
      onReady();
    };

    const waitFrameThenFinish = () => {
      if (!waitForFrame || video.readyState >= 2) {
        finish();
        return;
      }
      dataListener = () => {
        if (video.readyState >= 2) {
          finish();
        }
      };
      video.addEventListener('loadeddata', dataListener);
      video.addEventListener('canplay', dataListener);
    };

    const performSeek = () => {
      if (done || destroyed) return;
      const duration =
        Number.isFinite(video.duration) && video.duration > 0 ? video.duration : CYCLE_DURATION_S;
      const maxSeek = Math.max(0, duration - 0.01);
      const clamped = Math.max(0, Math.min(maxSeek, targetTime));

      if (!video.seeking && Math.abs(video.currentTime - clamped) <= SEEK_MATCH_EPSILON_S) {
        waitFrameThenFinish();
        return;
      }

      seekedListener = () => {
        waitFrameThenFinish();
      };
      video.addEventListener('seeked', seekedListener, { once: true });

      try {
        video.currentTime = clamped;
      } catch {
        // Ignore seek errors on detached or unready media elements.
        finish();
      }
    };

    if (video.readyState >= 1) {
      performSeek();
    } else {
      metadataListener = () => {
        performSeek();
      };
      video.addEventListener('loadedmetadata', metadataListener, { once: true });
    }
  }

  function advanceToNextPart(video) {
    const parts = currentStage.parts;
    partIndex = (partIndex + 1) % parts.length;
    const nextStart = parts[partIndex].start;
    const duration =
      Number.isFinite(video.duration) && video.duration > 0 ? video.duration : CYCLE_DURATION_S;
    const clampedStart = Math.max(0, Math.min(Math.max(0, duration - 0.01), nextStart));

    try {
      video.currentTime = clampedStart;
    } catch {
      return;
    }

    if (!reducedMotion && !tabHidden && video.paused) {
      safePlay(video);
    }
  }

  function handleBoundaryCheck() {
    if (destroyed || reducedMotion || tabHidden) return;
    const video = videos[activeIdx];
    const part = currentStage.parts[partIndex];
    if (!part || video.seeking) return;

    const duration =
      Number.isFinite(video.duration) && video.duration > 0 ? video.duration : CYCLE_DURATION_S;
    const effectiveEnd = Math.min(part.end, duration);

    if (video.currentTime >= effectiveEnd - END_EPSILON_S || video.currentTime < part.start - 0.25) {
      advanceToNextPart(video);
    }
  }

  function handleVideoEnded() {
    if (destroyed || reducedMotion || tabHidden) return;
    advanceToNextPart(videos[activeIdx]);
  }

  function crossfadeTo(nextStage) {
    if (destroyed || reducedMotion || nextStage.id === currentStage.id) return;

    transitionToken += 1;
    const token = transitionToken;
    const oldIdx = activeIdx;
    const nextIdx = 1 - activeIdx;
    const nextVideo = videos[nextIdx];
    const oldVideo = videos[oldIdx];

    clearPauseStandbyTimer();

    prepareSeek(nextIdx, nextStage.anchor, true, () => {
      if (destroyed || reducedMotion || token !== transitionToken) return;

      if (!tabHidden) {
        safePlay(nextVideo);
      }

      activeIdx = nextIdx;
      currentStage = nextStage;
      partIndex = getPartIndexForTime(nextStage, nextStage.anchor);
      setActiveClasses(nextIdx);
      attachBoundaryListeners(nextVideo);

      // Pause the outgoing video once the 1.8 s opacity fade completes.
      pauseStandbyTimer = window.setTimeout(() => {
        pauseStandbyTimer = 0;
        if (destroyed || activeIdx === oldIdx) return;
        oldVideo.pause();
      }, CROSSFADE_DURATION_MS);
    });
  }

  function checkClock() {
    if (destroyed || reducedMotion) return;
    const nextStage = getStageFromClock(getNow());
    if (nextStage.id !== currentStage.id) {
      crossfadeTo(nextStage);
    }
  }

  function startClockTimer() {
    stopClockTimer();
    if (destroyed || reducedMotion) return;
    clockTimer = window.setInterval(checkClock, CLOCK_INTERVAL_MS);
  }

  function handleVisibilityChange() {
    if (destroyed) return;
    tabHidden = document.hidden;

    if (tabHidden) {
      clearPauseStandbyTimer();
      cancelFrameMonitor();
      videos[0].pause();
      videos[1].pause();
      return;
    }

    if (reducedMotion) return;

    const activeVideo = videos[activeIdx];
    const stageNow = getStageFromClock(getNow());
    if (stageNow.id !== currentStage.id) {
      crossfadeTo(stageNow);
      return;
    }

    safePlay(activeVideo);
    scheduleFrameMonitor(activeVideo);
  }

  function handleReducedMotionChange(event) {
    if (destroyed) return;
    reducedMotion = event.matches;

    if (reducedMotion) {
      transitionToken += 1;
      clearPendingFor(0);
      clearPendingFor(1);
      clearPauseStandbyTimer();
      stopClockTimer();
      detachBoundaryListeners();
      videos[0].pause();
      videos[1].pause();
      setActiveClasses(activeIdx);

      const stageNow = getStageFromClock(getNow());
      currentStage = stageNow;
      partIndex = getPartIndexForTime(stageNow, stageNow.anchor);
      prepareSeek(activeIdx, stageNow.anchor, true, () => {});
      return;
    }

    const stageNow = getStageFromClock(getNow());
    currentStage = stageNow;
    partIndex = getPartIndexForTime(stageNow, stageNow.anchor);
    const activeVideo = videos[activeIdx];
    prepareSeek(activeIdx, stageNow.anchor, true, () => {
      if (destroyed || reducedMotion) return;
      attachBoundaryListeners(activeVideo);
      if (!tabHidden) {
        safePlay(activeVideo);
      }
      startClockTimer();
    });
  }

  // Initial setup: mark videoA active, ensure both are muted & inline, park at local stage anchor.
  videos.forEach((video) => {
    video.muted = true;
    video.playsInline = true;
    video.loop = false;
  });
  setActiveClasses(activeIdx);
  videos[1 - activeIdx].pause();

  prepareSeek(activeIdx, currentStage.anchor, true, () => {
    if (destroyed) return;
    if (reducedMotion) {
      videos[activeIdx].pause();
      return;
    }
    attachBoundaryListeners(videos[activeIdx]);
    if (!tabHidden) {
      safePlay(videos[activeIdx]);
    }
    startClockTimer();
  });

  if (typeof document !== 'undefined') {
    document.addEventListener('visibilitychange', handleVisibilityChange);
  }
  if (motionQuery) {
    if (motionQuery.addEventListener) {
      motionQuery.addEventListener('change', handleReducedMotionChange);
    } else if (motionQuery.addListener) {
      motionQuery.addListener(handleReducedMotionChange);
    }
  }

  return {
    destroy() {
      if (destroyed) return;
      destroyed = true;
      transitionToken += 1;
      clearPendingFor(0);
      clearPendingFor(1);
      clearPauseStandbyTimer();
      stopClockTimer();
      detachBoundaryListeners();
      videos[0].pause();
      videos[1].pause();
      if (typeof document !== 'undefined') {
        document.removeEventListener('visibilitychange', handleVisibilityChange);
      }
      if (motionQuery) {
        if (motionQuery.removeEventListener) {
          motionQuery.removeEventListener('change', handleReducedMotionChange);
        } else if (motionQuery.removeListener) {
          motionQuery.removeListener(handleReducedMotionChange);
        }
      }
    },
  };
}
