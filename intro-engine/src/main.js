// Rebuilt intro-engine entry point (Rebuild Spec Sections 1-10).
// Pure #000000 background, WebGL2 cel+outline+instanced renderer, fixed 240 Hz
// suspension/parcel simulation, procedural Z1-Z8 truck-art atlas, and debug URL suite.

import { Camera } from './camera/camera.js';
import { createDirectorState, getActiveShotName, updateDirectorCamera } from './camera/director.js';
import { Clock, SIM_STEP } from './core/clock.js';
import { mat4, smoothstep } from './core/math.js';
import {
  attachDebugControls,
  evaluateSubjectCoverage,
  parseDebugParams,
  renderArtSheetOverlay,
  shouldDrawGroup,
} from './debug.js';
import {
  createBillboardBuffer,
  createParticlePool,
  deleteBillboardBuffer,
  packHeadlightGlowBillboards,
  packParticleBillboards,
  resetParticlePool,
  spawnSeamDust,
  stepParticlePool,
  uploadBillboardBuffer,
} from './fx/particles.js';
import { ParcelShakeAudio } from './fx/parcel-shake-audio.js';
import { createRoadGeometry } from './geo/road.js';
import { createTruck, disposeTruck, uploadTruckInstanceBuffers } from './geo/truck.js';
import { generateTruckArt } from './geo/truck-art.js';
import { createMeshBuffers, deleteMeshBuffers } from './gl/buffers.js';
import { createGLContext } from './gl/context.js';
import { createTextureFromCanvas, deleteTexture } from './gl/texture.js';
import { PerfHud, PerfStats } from './perf/hud.js';
import { ResolutionScaler } from './perf/scaler.js';
import { PALETTE_RGB } from './render/palette.js';
import { Renderer } from './render/renderer.js';
import {
  createParcelPoseBuffer,
  createParcelState,
  resetParcelState,
  sampleParcelPose,
  stepParcel,
  writeParcelMatrix,
} from './sim/parcel-physics.js';
import {
  createParcelShakeState,
  evaluateParcelShake,
  postShakePhaseAt,
  resetParcelShakeState,
} from './sim/parcel-shake.js';
import { PARCEL_SHAKE_CONFIG, TRUCK_CONFIG } from './sim/truck-config.js';
import {
  createTruckRenderTransforms,
  createVehiclePoseBuffer,
  createVehicleState,
  resetVehicleState,
  sampleVehiclePose,
  stepVehicle,
  writeTruckTransforms,
} from './sim/vehicle.js';
import { phaseAt, TIMELINE } from './timeline/timeline.js';

let activeResources = null;

function renderUnavailableFallback() {
  if (!document || !document.body) return;
  const msg = document.createElement('p');
  msg.textContent = 'WebGL2 is unavailable on this device.';
  msg.style.cssText =
    'margin:0;position:fixed;inset:0;display:grid;place-items:center;' +
    'background:#000000;color:#F2F2F2;font-family:system-ui,sans-serif;font-size:14px;';
  document.body.appendChild(msg);
}

function initGL(state) {
  const { gl } = state;
  const art = generateTruckArt();
  const atlasTexture = createTextureFromCanvas(gl, art.atlasCanvas);
  const roadMesh = createMeshBuffers(gl, createRoadGeometry(140, 16), null, true);
  const truck = createTruck(gl, atlasTexture);
  const dustBuf = createBillboardBuffer(gl, TRUCK_CONFIG.dust.maxParticles);
  const glowBuf = createBillboardBuffer(gl, 2);

  const renderer = new Renderer();
  renderer.init(gl, truck.meshes.cab, truck.meshes.wheels, roadMesh, dustBuf.vao);

  const glErr = gl.getError();
  if (glErr !== gl.NO_ERROR) {
    console.error('WebGL2 init error code:', glErr);
  }

  return { art, atlasTexture, roadMesh, truck, dustBuf, glowBuf, renderer };
}

function disposeGL(state, res) {
  if (!state || !res) return;
  const { gl } = state;
  deleteMeshBuffers(gl, res.roadMesh);
  disposeTruck(gl, res.truck);
  deleteTexture(gl, res.atlasTexture);
  deleteBillboardBuffer(gl, res.dustBuf);
  deleteBillboardBuffer(gl, res.glowBuf);
  res.renderer.dispose(gl);
}

function handleContextLost() {
  activeResources = null;
}

function handleContextRestored(state) {
  activeResources = initGL(state);
}

function startHarness(state, debugState) {
  activeResources = initGL(state);

  if (debugState.showArtSheet) {
    renderArtSheetOverlay(activeResources.art);
  }

  const clock = new Clock();
  const stats = new PerfStats();
  const scaler = new ResolutionScaler();
  const hud = new PerfHud(stats);

  const camera = new Camera({ fovDeg: 39, near: 0.1, far: 160 });
  const directorState = createDirectorState();

  const vehicleState = createVehicleState(TRUCK_CONFIG);
  const vehiclePose = createVehiclePoseBuffer();
  const staticPose = createVehiclePoseBuffer();
  staticPose.centerX = 0;

  const parcelState = createParcelState(TRUCK_CONFIG);
  const parcelPose = createParcelPoseBuffer();
  const parcelShakeState = createParcelShakeState();
  const parcelShakePoseTmp = createParcelPoseBuffer();
  const shakeAudio = new ParcelShakeAudio();
  const soundRequested =
    typeof window !== 'undefined' && new URLSearchParams(window.location.search).has('sound');
  if (soundRequested && typeof window !== 'undefined') {
    const unlockOnce = () => {
      shakeAudio.unlock(true);
      window.removeEventListener('pointerdown', unlockOnce);
      window.removeEventListener('keydown', unlockOnce);
    };
    window.addEventListener('pointerdown', unlockOnce, { once: true });
    window.addEventListener('keydown', unlockOnce, { once: true });
  }
  const totalDuration = TIMELINE.duration + (PARCEL_SHAKE_CONFIG.enabled ? PARCEL_SHAKE_CONFIG.extraDuration : 0);
  const particlePool = createParticlePool(TRUCK_CONFIG);
  const truckTransforms = createTruckRenderTransforms();

  const roadModelMat = mat4.create();
  const roadDrawParams = {
    headlightX: 0,
    headlightIntensity: 0,
    centerSpotIntensity: 0,
    frontWheelX: 0,
    frontWheelLift: 0,
    frontTrackHalfZ: 1.0,
    rearWheelX: 0,
    rearWheelLift: 0,
    rearTrackHalfZ: 0.92,
    truckCenterX: 0,
    parcelX: 0,
    parcelZ: 0,
    parcelHeight: 5,
    truckShadowActive: 1,
  };
  const phaseOut = { name: '', start: 0, end: 0, progress: 0, time: 0 };

  let reducedMotion = false;
  if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
    reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  }

  let turntableElapsed = 0;
  let lastFrameMs = null;
  let rafId = 0;
  let isPaused = document.hidden;
  let checkedFirstTruckDrawErr = false;
  let lastGlError = 0;
  let lastTruckX = vehicleState.centerX;
  let lastShotName = 'A';
  let maxDeadSec = 0;
  let curDeadSec = 0;

  function resetAllSim() {
    resetVehicleState(vehicleState, TRUCK_CONFIG);
    sampleVehiclePose(vehicleState, 1, vehiclePose);
    resetParcelState(parcelState, vehiclePose);
    resetParcelShakeState(parcelShakeState);
    resetParticlePool(particlePool, TRUCK_CONFIG);
    maxDeadSec = 0;
    curDeadSec = 0;
  }

  function drainShakeEvents(pos, allowAudio) {
    for (let i = 0; i < parcelShakeState.pendingEvents.length; i++) {
      const ev = parcelShakeState.pendingEvents[i];
      if (ev.type === 'seamDust') {
        spawnSeamDust(particlePool, pos, ev.sideX, ev.sideZ, ev.count, ev.scale);
      } else if (allowAudio) {
        shakeAudio.handleEvent(ev);
      }
    }
    parcelShakeState.pendingEvents.length = 0;
  }

  function stepFixed(dt) {
    if (vehicleState.time + dt >= totalDuration) {
      resetAllSim();
      return;
    }
    stepVehicle(vehicleState, dt, TRUCK_CONFIG);
    stepParcel(parcelState, dt, vehicleState.currSnap, TIMELINE, TRUCK_CONFIG);
    if (
      evaluateParcelShake(
        parcelState.time,
        parcelState.sleeping,
        parcelState.pos,
        parcelState.rot,
        parcelShakeState,
        parcelShakePoseTmp,
        PARCEL_SHAKE_CONFIG,
      )
    ) {
      drainShakeEvents(parcelShakePoseTmp.pos, true);
    }
    stepParticlePool(particlePool, dt, vehicleState, TRUCK_CONFIG, parcelState);
  }

  function seekTimelineExact(targetSec) {
    resetAllSim();
    const wrapped = targetSec % totalDuration;
    const steps = Math.max(0, Math.round(wrapped / SIM_STEP));
    for (let i = 0; i < steps; i++) {
      stepVehicle(vehicleState, SIM_STEP, TRUCK_CONFIG);
      stepParcel(parcelState, SIM_STEP, vehicleState.currSnap, TIMELINE, TRUCK_CONFIG);
      if (
        evaluateParcelShake(
          parcelState.time,
          parcelState.sleeping,
          parcelState.pos,
          parcelState.rot,
          parcelShakeState,
          parcelShakePoseTmp,
          PARCEL_SHAKE_CONFIG,
        )
      ) {
        drainShakeEvents(parcelShakePoseTmp.pos, false);
      }
      stepParticlePool(particlePool, SIM_STEP, vehicleState, TRUCK_CONFIG, parcelState);
    }
  }

  if (debugState.frozenTime !== null && !debugState.turntable) {
    seekTimelineExact(debugState.frozenTime);
  }

  const detachControls = attachDebugControls(state.canvas, debugState, directorState, {
    onTimeStep: (newT) => {
      if (!debugState.turntable) {
        seekTimelineExact(newT);
      }
    },
  });

  function renderFrame(alpha, dtMs) {
    if (state.isLost || !activeResources) return;
    const { gl } = state;
    const { roadMesh, truck, dustBuf, glowBuf, renderer } = activeResources;
    renderer.wireframe = debugState.wireframe;

    let t;
    let activeVehiclePose;

    if (debugState.turntable) {
      if (debugState.frozenTime === null) {
        turntableElapsed += Math.min(dtMs, 50) * 0.001;
      } else {
        turntableElapsed = debugState.frozenTime;
      }
      t = 3.2;
      phaseOut.name = 'turntable';
      phaseOut.time = turntableElapsed;
      activeVehiclePose = staticPose;
      resetParcelState(parcelState, staticPose);
      sampleParcelPose(parcelState, 1, parcelPose);
    } else if (debugState.frozenTime !== null) {
      sampleVehiclePose(vehicleState, 1, vehiclePose);
      sampleParcelPose(parcelState, 1, parcelPose);
      t = vehiclePose.time;
      if (t > TIMELINE.duration) {
        postShakePhaseAt(t, phaseOut, PARCEL_SHAKE_CONFIG);
      } else {
        phaseAt(t, TIMELINE, phaseOut);
      }
      activeVehiclePose = vehiclePose;
    } else {
      sampleVehiclePose(vehicleState, alpha, vehiclePose);
      sampleParcelPose(parcelState, alpha, parcelPose);
      t = vehiclePose.time;
      if (t > TIMELINE.duration) {
        postShakePhaseAt(t, phaseOut, PARCEL_SHAKE_CONFIG);
      } else {
        phaseAt(t, TIMELINE, phaseOut);
      }
      activeVehiclePose = vehiclePose;
    }

    if (!debugState.turntable && t >= TIMELINE.duration) {
      evaluateParcelShake(
        t,
        parcelState.sleeping,
        parcelPose.pos,
        parcelPose.rot,
        parcelShakeState,
        parcelPose,
        PARCEL_SHAKE_CONFIG,
      );
      drainShakeEvents(parcelPose.pos, debugState.frozenTime === null);
    }

    const aspect = state.width / (state.height > 0 ? state.height : 1);
    updateDirectorCamera(camera, aspect, t, directorState, {
      camOverride: debugState.cam,
      turntableMode: debugState.turntable,
      turntableElapsed,
      reducedMotion,
    });

    writeTruckTransforms(activeVehiclePose, truck, truckTransforms);
    writeParcelMatrix(parcelPose, truckTransforms.heroMat);
    uploadTruckInstanceBuffers(gl, truck);

    const isStaticStudio = Boolean(debugState.turntable || debugState.parts);
    const headlightIntensity = isStaticStudio
      ? 1.0
      : smoothstep(TIMELINE.events.headlightGlow, TIMELINE.phases[1].start, t);
    const centerSpotIntensity =
      isStaticStudio || debugState.cam === 'C' || debugState.cam === 'L'
        ? 1.0
        : smoothstep(3.45, 3.85, t);
    const headlightWorldX = activeVehiclePose.centerX + 3.75;
    lastTruckX = activeVehiclePose.centerX;
    lastShotName = debugState.cam ? debugState.cam : getActiveShotName(t);

    if (!debugState.turntable && t >= TIMELINE.events.parcelRelease && dtMs > 0 && dtMs < 100) {
      const covered = evaluateSubjectCoverage(camera.viewProj, parcelPose.pos, activeVehiclePose.centerX);
      if (covered) {
        curDeadSec = 0;
      } else {
        curDeadSec += dtMs * 0.001;
        if (curDeadSec > maxDeadSec) maxDeadSec = curDeadSec;
      }
    }

    renderer.beginFrame(state);

    if (shouldDrawGroup('road', debugState) && !debugState.turntable) {
      const roadParams = roadDrawParams;
      roadParams.headlightX = headlightWorldX;
      roadParams.headlightIntensity = t < 5.0 ? headlightIntensity : 0.0;
      roadParams.centerSpotIntensity = centerSpotIntensity;
      roadParams.frontWheelX = truckTransforms.frontAxleWorldX;
      roadParams.frontWheelLift = truckTransforms.frontWheelLift;
      roadParams.frontTrackHalfZ = 1.0;
      roadParams.rearWheelX = truckTransforms.rearAxleWorldX;
      roadParams.rearWheelLift = truckTransforms.rearWheelLift;
      roadParams.rearTrackHalfZ = 0.92;
      roadParams.truckCenterX = activeVehiclePose.centerX;
      roadParams.parcelX = parcelPose.pos[0];
      roadParams.parcelZ = parcelPose.pos[2];
      roadParams.parcelHeight = Math.max(0, parcelPose.pos[1] - TRUCK_CONFIG.parcel.halfHeight);
      roadParams.truckShadowActive = t < 5.0 && headlightIntensity > 0 ? 1.0 : 0.0;
      renderer.drawRoad(state, roadMesh, roadModelMat, camera, roadParams);
    }

    if (headlightIntensity > 0) {
      const tex = shouldDrawGroup('art', debugState) ? truck.atlasTexture : null;
      const m = truck.meshes;

      if (shouldDrawGroup('chassis', debugState)) {
        renderer.drawMesh(state, m.chassis, truckTransforms.bodyMat, camera, PALETTE_RGB.DARK, 0, tex);
        renderer.drawInstancedMesh(state, m.leafSprings, 4, camera, PALETTE_RGB.LIGHT, 0, tex);
      }
      if (shouldDrawGroup('wheels', debugState)) {
        renderer.drawInstancedMesh(state, m.wheels, 6, camera, PALETTE_RGB.DARK, 0, tex);
      }
      if (shouldDrawGroup('cab', debugState)) {
        renderer.drawMesh(state, m.cab, truckTransforms.cabMat, camera, PALETTE_RGB.WHITE, 0, tex);
        renderer.drawInstancedMesh(state, m.mirrors, 2, camera, PALETTE_RGB.LIGHT, 0, tex);
        renderer.drawMesh(state, m.charm, truckTransforms.charmMat, camera, PALETTE_RGB.LIGHT, 0, tex);
      }
      if (shouldDrawGroup('bed', debugState)) {
        renderer.drawMesh(state, m.bed, truckTransforms.bodyMat, camera, PALETTE_RGB.WHITE, 0, tex);
        renderer.drawInstancedMesh(state, m.mudflaps, 4, camera, PALETTE_RGB.DARK, 0, tex);
        renderer.drawInstancedMesh(state, m.chains, 12, camera, PALETTE_RGB.LIGHT, 0, tex);
      }
      if (shouldDrawGroup('cargo', debugState)) {
        renderer.drawInstancedMesh(state, m.parcelsBase, 6, camera, PALETTE_RGB.LIGHT, 0, tex);
        renderer.drawMesh(state, m.straps, truckTransforms.strapsMat, camera, PALETTE_RGB.INK, 0, null);
        renderer.drawMesh(state, m.parcelHero, truckTransforms.heroMat, camera, PALETTE_RGB.LIGHT, 0, tex);
      }

      if (!debugState.wireframe && shouldDrawGroup('particles', debugState) && !debugState.turntable) {
        const glowIntensity = t < 4.9 ? headlightIntensity : 0.0;
        const glowCount = packHeadlightGlowBillboards(
          truckTransforms.headlightWorldPos,
          glowIntensity,
          glowBuf,
        );
        if (glowCount > 0) {
          uploadBillboardBuffer(gl, glowBuf, glowCount);
          renderer.drawBillboards(state, glowBuf.vao, glowCount, camera, PALETTE_RGB.WHITE);
        }

        const dustCount = packParticleBillboards(particlePool, dustBuf);
        if (dustCount > 0) {
          uploadBillboardBuffer(gl, dustBuf, dustCount);
          renderer.drawBillboards(state, dustBuf.vao, dustCount, camera, PALETTE_RGB.LIGHT);
        }
      }

      if (!checkedFirstTruckDrawErr) {
        checkedFirstTruckDrawErr = true;
        lastGlError = gl.getError();
        if (lastGlError !== gl.NO_ERROR) {
          console.error('WebGL2 draw error on first truck frame:', lastGlError);
        }
      }
    }
  }

  function tick(nowMs) {
    if (isPaused) {
      rafId = 0;
      return;
    }

    const cpuStart = performance.now();
    let rawIntervalMs = 0;
    if (lastFrameMs !== null) {
      rawIntervalMs = nowMs - lastFrameMs;
    }
    lastFrameMs = nowMs;

    let alpha = 1;
    if (debugState.frozenTime === null && !debugState.turntable) {
      alpha = clock.advance(nowMs, stepFixed);
    }

    renderFrame(alpha, rawIntervalMs);

    const cpuMs = performance.now() - cpuStart;

    if (rawIntervalMs > 0) {
      stats.recordFrame(rawIntervalMs, cpuMs);
      if (scaler.recordFrame(rawIntervalMs, stats.expectedIntervalMs)) {
        state.setResolutionScale(scaler.scale);
      }
    }

    const draws = activeResources ? activeResources.renderer.drawCalls : 0;
    const diagText = `shot ${lastShotName} | truckX ${lastTruckX.toFixed(1)}m | dead ${maxDeadSec.toFixed(2)}s | glErr ${lastGlError}`;
    hud.render(
      nowMs,
      scaler.scale,
      state.cappedDpr,
      state.width,
      state.height,
      phaseOut.name,
      phaseOut.time,
      draws,
      diagText,
    );

    rafId = requestAnimationFrame(tick);
  }

  const onVisibilityChange = () => {
    if (document.hidden) {
      isPaused = true;
      if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      }
      return;
    }

    isPaused = false;
    clock.resync();
    lastFrameMs = null;
    if (!rafId) {
      rafId = requestAnimationFrame(tick);
    }
  };

  document.addEventListener('visibilitychange', onVisibilityChange);

  window.addEventListener(
    'beforeunload',
    () => {
      document.removeEventListener('visibilitychange', onVisibilityChange);
      detachControls();
      if (rafId) cancelAnimationFrame(rafId);
      hud.destroy();
      disposeGL(state, activeResources);
      state.destroy();
    },
    { once: true },
  );

  if (!isPaused) {
    rafId = requestAnimationFrame(tick);
  }
}

const debugState = parseDebugParams(typeof window !== 'undefined' ? window.location.search : '');

if (debugState.showArtSheet) {
  const art = generateTruckArt();
  renderArtSheetOverlay(art);
} else {
  const canvas = document.getElementById('intro-canvas');
  const glState = createGLContext(canvas, {
    onContextLost: handleContextLost,
    onContextRestored: handleContextRestored,
  });

  if (!glState) {
    renderUnavailableFallback();
  } else {
    startHarness(glState, debugState);
  }
}
