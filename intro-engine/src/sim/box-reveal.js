// Deterministic fixed-step simulation for the Part 2 Box-Break Reveal.
// Zero per-frame allocations, zero Math.random().

import { clamp, lerp, mulberry32 } from '../core/math.js';
import { BOX_REVEAL_CONFIG } from './box-reveal-config.js';

const DEG2RAD = Math.PI / 180;

export function revealPhaseAt(t, outPhase, cfg = BOX_REVEAL_CONFIG) {
  const rel = t - cfg.H;
  const phases = cfg.phases;
  if (rel <= 0) {
    const p = phases[0];
    outPhase.name = p.name;
    outPhase.start = cfg.H + p.start;
    outPhase.end = cfg.H + p.end;
    outPhase.progress = 0;
    outPhase.time = t;
    return outPhase;
  }
  for (let i = 0; i < phases.length; i++) {
    const p = phases[i];
    if (rel < p.end || i === phases.length - 1) {
      const dur = p.end - p.start;
      outPhase.name = p.name;
      outPhase.start = cfg.H + p.start;
      outPhase.end = cfg.H + p.end;
      outPhase.progress = dur > 0 ? clamp((rel - p.start) / dur, 0, 1) : 1;
      outPhase.time = t;
      return outPhase;
    }
  }
  return outPhase;
}

export function createBoxRevealState(cfg = BOX_REVEAL_CONFIG) {
  const flaps = [];
  for (let i = 0; i < cfg.panelBreak.flapCount; i++) {
    flaps.push({
      pos: new Float32Array(3),
      vel: new Float32Array(3),
      rot: new Float32Array(3),
      angVel: new Float32Array(3),
      curlRad: 0,
      asleep: false,
    });
  }
  const chips = [];
  for (let i = 0; i < cfg.chips.count; i++) {
    chips.push({
      pos: new Float32Array(3),
      vel: new Float32Array(3),
      rot: new Float32Array(3),
      angVel: new Float32Array(3),
      asleep: false,
    });
  }
  return {
    active: false,
    boxBroken: false,
    panelBroken: false,
    boxOffset: new Float32Array(3),
    boxTiltRot: new Float32Array(3),
    boxPos: new Float32Array(3),
    boxRot: new Float32Array(3),
    boxScale: new Float32Array([1, 1, 1]),
    flaps,
    panelPos: new Float32Array(3),
    panelVel: new Float32Array(3),
    panelRot: new Float32Array(3),
    panelAngVel: new Float32Array(3),
    panelAsleep: false,
    topBulge: 0,
    punctureRadius: 0,
    topGlowIntensity: 0,
    stress: 0,
    crackIntensity: 0,
    lightLeakIntensity: 0,
    edgeFlicker: 0,
    tapeStrain: 0,
    rimBoost: 0,
    vignetteTighten: 0,
    timeScale: 1,
    markVisible: false,
    markPos: new Float32Array(3),
    markRot: new Float32Array(3),
    markScale: new Float32Array([0.6, 0.6, 0.6]),
    chips,
    thumpDustFired: new Uint8Array(cfg.thumps.length),
    panelLandDustFired: false,
    pendingEvents: [],
    handoffFired: false,
    simTime: 0,
    thumpPeaks: new Float32Array(cfg.thumps.length),
  };
}

export function resetBoxRevealState(state, basePos, baseRot, cfg = BOX_REVEAL_CONFIG) {
  state.active = false;
  state.boxBroken = false;
  state.panelBroken = false;
  state.boxOffset[0] = 0;
  state.boxOffset[1] = 0;
  state.boxOffset[2] = 0;
  state.boxTiltRot[0] = 0;
  state.boxTiltRot[1] = 0;
  state.boxTiltRot[2] = 0;
  state.boxPos[0] = basePos[0];
  state.boxPos[1] = basePos[1];
  state.boxPos[2] = basePos[2];
  state.boxRot[0] = baseRot[0];
  state.boxRot[1] = baseRot[1];
  state.boxRot[2] = baseRot[2];
  state.boxScale[0] = 1;
  state.boxScale[1] = 1;
  state.boxScale[2] = 1;

  const topY = basePos[1] + cfg.boxDimensions.height * 0.5;
  for (let i = 0; i < state.flaps.length; i++) {
    const f = state.flaps[i];
    f.pos[0] = basePos[0];
    f.pos[1] = topY;
    f.pos[2] = basePos[2];
    f.vel[0] = 0;
    f.vel[1] = 0;
    f.vel[2] = 0;
    f.rot[0] = 0;
    f.rot[1] = 0;
    f.rot[2] = 0;
    f.angVel[0] = 0;
    f.angVel[1] = 0;
    f.angVel[2] = 0;
    f.curlRad = 0;
    f.asleep = false;
  }
  state.panelPos[0] = basePos[0];
  state.panelPos[1] = topY;
  state.panelPos[2] = basePos[2];
  state.panelVel[0] = 0;
  state.panelVel[1] = 0;
  state.panelVel[2] = 0;
  state.panelRot[0] = 0;
  state.panelRot[1] = 0;
  state.panelRot[2] = 0;
  state.panelAngVel[0] = 0;
  state.panelAngVel[1] = 0;
  state.panelAngVel[2] = 0;
  state.panelAsleep = false;
  state.topBulge = 0;
  state.punctureRadius = 0;
  state.topGlowIntensity = 0;
  state.stress = 0;
  state.crackIntensity = 0;
  state.lightLeakIntensity = 0;
  state.edgeFlicker = 0;
  state.tapeStrain = 0;
  state.rimBoost = 0;
  state.vignetteTighten = 0;
  state.timeScale = 1;

  state.markVisible = false;
  state.markPos[0] = basePos[0];
  state.markPos[1] = cfg.emerge.markSize * 0.5;
  state.markPos[2] = basePos[2];
  state.markRot[0] = 0;
  state.markRot[1] = 0;
  state.markRot[2] = 0;
  state.markScale[0] = 0.6;
  state.markScale[1] = 0.6;
  state.markScale[2] = 0.6;

  for (let i = 0; i < state.chips.length; i++) {
    const c = state.chips[i];
    c.pos[0] = state.panelPos[0];
    c.pos[1] = state.panelPos[1];
    c.pos[2] = state.panelPos[2];
    c.vel[0] = 0;
    c.vel[1] = 0;
    c.vel[2] = 0;
    c.rot[0] = 0;
    c.rot[1] = 0;
    c.rot[2] = 0;
    c.angVel[0] = 0;
    c.angVel[1] = 0;
    c.angVel[2] = 0;
    c.asleep = false;
  }

  state.thumpDustFired.fill(0);
  state.panelLandDustFired = false;
  state.pendingEvents.length = 0;
  state.handoffFired = false;
  state.simTime = 0;
  state.thumpPeaks.fill(0);
}

function initChips(state, basePos, cfg) {
  const rng = mulberry32(0x43484950);
  const topY = basePos[1] + cfg.boxDimensions.height * 0.5;
  for (let i = 0; i < state.chips.length; i++) {
    const c = state.chips[i];
    c.pos[0] = basePos[0] + (rng() - 0.5) * 0.12;
    c.pos[1] = topY + 0.02;
    c.pos[2] = basePos[2] + (rng() - 0.5) * 0.12;
    const spd = lerp(cfg.chips.minSpeed, cfg.chips.maxSpeed, rng());
    const ang = rng() * Math.PI * 2;
    c.vel[0] = Math.cos(ang) * spd * 0.7;
    c.vel[1] = 1.6 + rng() * 1.2;
    c.vel[2] = Math.sin(ang) * spd * 0.7;
    c.angVel[0] = (rng() - 0.5) * 8;
    c.angVel[1] = (rng() - 0.5) * 8;
    c.angVel[2] = (rng() - 0.5) * 8;
    c.asleep = false;
  }
}

function stepBody(pos, vel, rot, angVel, dt, g, restitution, friction, angDampRate, halfH, sleepLin, sleepAng) {
  const damp = Math.exp(-angDampRate * dt);
  vel[1] -= g * dt;
  pos[0] += vel[0] * dt;
  pos[1] += vel[1] * dt;
  pos[2] += vel[2] * dt;
  rot[0] += angVel[0] * dt;
  rot[1] += angVel[1] * dt;
  rot[2] += angVel[2] * dt;
  angVel[0] *= damp;
  angVel[1] *= damp;
  angVel[2] *= damp;

  if (pos[1] < halfH) {
    pos[1] = halfH;
    if (vel[1] < -0.18) {
      vel[1] = -vel[1] * restitution;
    } else {
      vel[1] = 0;
    }
    vel[0] *= friction;
    vel[2] *= friction;
    angVel[0] *= 0.65;
    angVel[2] *= 0.65;

    if (Math.hypot(vel[0], vel[1], vel[2]) < sleepLin && Math.hypot(angVel[0], angVel[1], angVel[2]) < sleepAng) {
      vel[0] = 0;
      vel[1] = 0;
      vel[2] = 0;
      angVel[0] = 0;
      angVel[1] = 0;
      angVel[2] = 0;
      return true;
    }
  }
  return false;
}

export function stepBoxReveal(state, t, dt, basePos, baseRot, cfg = BOX_REVEAL_CONFIG, reducedMotion = false) {
  const rel = t - cfg.H;
  if (rel < 0) {
    state.active = false;
    return state;
  }
  state.active = true;

  // Base pose is strictly constant
  state.boxOffset[0] = 0;
  state.boxOffset[1] = 0;
  state.boxOffset[2] = 0;
  state.boxTiltRot[0] = 0;
  state.boxTiltRot[1] = 0;
  state.boxTiltRot[2] = 0;
  state.boxScale[0] = 1;
  state.boxScale[1] = 1;
  state.boxScale[2] = 1;

  if (reducedMotion) {
    state.panelBroken = true;
    state.panelPos[0] = basePos[0] + cfg.boxDimensions.width * 0.5 + 0.35;
    state.panelPos[1] = 0.04;
    state.panelPos[2] = basePos[2];
    state.panelAsleep = true;
    state.crackIntensity = 1;
    state.lightLeakIntensity = 0;
    for (let i = 0; i < state.chips.length; i++) {
      state.chips[i].pos[1] = 0.02;
      state.chips[i].asleep = true;
    }
    state.boxPos[0] = basePos[0];
    state.boxPos[1] = basePos[1];
    state.boxPos[2] = basePos[2];
    state.boxRot[0] = baseRot[0];
    state.boxRot[1] = baseRot[1];
    state.boxRot[2] = baseRot[2];
    return state;
  }

  // Hit-stop (3 frames @ 60 Hz = 0.05 s) + 0.1 s white edge flicker
  if (rel >= cfg.hitStop.start && rel < cfg.hitStop.start + cfg.hitStop.freezeDuration) {
    state.timeScale = 0;
  } else {
    state.timeScale = 1;
  }
  state.edgeFlicker =
    rel >= cfg.hitStop.start && rel < cfg.hitStop.start + cfg.hitStop.flickerDuration ? 1 : 0;

  const simDt = dt * state.timeScale;
  state.simTime += simDt;

  const boxH = cfg.boxDimensions.height;
  const boxW = cfg.boxDimensions.width;

  // Evaluate discrete thumps + settle wobble
  for (let i = 0; i < cfg.thumps.length; i++) {
    const th = cfg.thumps[i];
    const thEnd = th.time + th.duration;
    if (rel >= th.time && rel < thEnd) {
      const u = (rel - th.time) / th.duration;
      const hopM = Math.sin(u * Math.PI) * th.hop * boxH;
      state.boxOffset[1] += hopM;
      state.boxOffset[0] -= Math.sin(u * Math.PI) * th.shove * boxW;
      state.boxTiltRot[2] += Math.sin(u * Math.PI) * th.tilt * DEG2RAD;
      if (hopM > state.thumpPeaks[i]) state.thumpPeaks[i] = hopM;

      const s = u < 0.75 ? -cfg.squashStretch.stretchUp * Math.sin((u / 0.75) * Math.PI) : cfg.squashStretch.squashLand * Math.sin(((u - 0.75) / 0.25) * Math.PI);
      state.boxScale[1] = 1 - s;
      state.boxScale[0] = 1 + s * 0.5;
      state.boxScale[2] = 1 + s * 0.5;
    } else if (cfg.settleWobble && rel >= thEnd && rel < thEnd + cfg.wobble.window) {
      const wt = rel - thEnd;
      const A = cfg.wobble.ampFactor * th.hop * boxH;
      const wob = A * Math.exp(-wt / cfg.wobble.tau) * Math.sin(2 * Math.PI * cfg.wobble.f * wt);
      state.boxOffset[1] += Math.max(0, wob);
      if (!state.thumpDustFired[i]) {
        state.thumpDustFired[i] = 1;
        state.pendingEvents.push({ type: 'dust', count: 5, x: basePos[0], y: 0.05, z: basePos[2] });
      }
    }
  }

  // Stress, cracks, light leak, rim/vignette emphasis
  if (rel < 1.8) {
    state.crackIntensity = 0;
    state.lightLeakIntensity = 0;
    state.tapeStrain = 0;
  } else if (rel < 2.8) {
    const u = (rel - 1.8) / 1.0;
    state.crackIntensity = lerp(0, cfg.stress.crackShake2End, u);
    state.lightLeakIntensity = lerp(0, cfg.stress.leakShake2End, u);
    state.tapeStrain = lerp(0, cfg.stress.strainMax, u);
  } else if (rel < 3.4) {
    const u = (rel - 2.8) / 0.6;
    state.crackIntensity = lerp(cfg.stress.crackShake2End, cfg.stress.crackPause2End, u);
    state.lightLeakIntensity = lerp(cfg.stress.leakShake2End, cfg.stress.leakPause2End, u);
    state.rimBoost = lerp(0, cfg.stress.rimBoostPause2, u);
    state.vignetteTighten = lerp(0, cfg.stress.vignetteTightenPause2, u);
  } else if (rel < 3.65) {
    // windUp: squash 4%, lean 1.5 deg left
    const u = (rel - 3.4) / cfg.windUp.duration;
    const env = Math.sin(u * Math.PI * 0.5);
    state.boxScale[1] = 1 - cfg.windUp.squash * env;
    state.boxScale[0] = 1 + cfg.windUp.squash * 0.5 * env;
    state.boxScale[2] = 1 + cfg.windUp.squash * 0.5 * env;
    state.boxTiltRot[2] += cfg.windUp.leanDeg * DEG2RAD * env;
    state.crackIntensity = 1.0;
    state.lightLeakIntensity = 1.0;
  } else {
    state.crackIntensity = 1.0;
    state.lightLeakIntensity = 1.0;
    if (rel < cfg.panelBreak.releaseTime) {
      // Point-puncture: (a) strain center bulge (0.15s), (b) center rupture growing outward (0.12s)
      const bU = clamp((rel - cfg.buckle.start) / cfg.buckle.duration, 0, 1);
      state.stress = bU * cfg.stress.breakThreshold;
      state.topBulge = Math.sin(bU * Math.PI * 0.5) * cfg.buckle.topBulgeHeight;
      state.punctureRadius = bU > 0.45 ? clamp((bU - 0.45) / 0.55, 0, 1) : 0;
    } else {
      state.stress = cfg.stress.breakThreshold;
      state.topBulge = 0;
      state.punctureRadius = 1;
      state.topGlowIntensity = cfg.panelBreak.topGlowIntensity;
      if (!state.panelBroken) {
        state.panelBroken = true;
        const rng = mulberry32(0x544F5046);
        const topY = basePos[1] + boxH * 0.5;
        for (let i = 0; i < state.flaps.length; i++) {
          const f = state.flaps[i];
          const angle = (i / state.flaps.length) * Math.PI * 2 + (rng() - 0.5) * 0.4;
          f.pos[0] = basePos[0] + Math.cos(angle) * 0.14;
          f.pos[1] = topY;
          f.pos[2] = basePos[2] + Math.sin(angle) * 0.14;
          const outSpd = cfg.panelBreak.outwardVel * (0.8 + rng() * 0.45);
          f.vel[0] = Math.cos(angle) * outSpd;
          f.vel[1] = cfg.panelBreak.upwardVel * (0.85 + rng() * 0.35);
          f.vel[2] = Math.sin(angle) * outSpd;
          f.angVel[0] = (rng() - 0.5) * 2 * cfg.panelBreak.angVel;
          f.angVel[1] = (rng() - 0.5) * cfg.panelBreak.angVel;
          f.angVel[2] = (rng() - 0.5) * 2 * cfg.panelBreak.angVel;
          f.curlRad = 0;
          f.asleep = false;
        }
        initChips(state, basePos, cfg);
      }
      if (simDt > 0) {
        const airDamp = Math.exp(-cfg.panelBreak.airDamping * simDt);
        const maxCurlRad = cfg.panelBreak.maxCurlDeg * DEG2RAD;
        let allFlapsAsleep = true;
        for (let i = 0; i < state.flaps.length; i++) {
          const f = state.flaps[i];
          if (!f.asleep) {
            f.vel[0] *= airDamp;
            f.vel[2] *= airDamp;
            f.curlRad = Math.min(maxCurlRad, f.curlRad + maxCurlRad * simDt * 2.5);
            const prevY = f.pos[1];
            f.asleep = stepBody(
              f.pos,
              f.vel,
              f.rot,
              f.angVel,
              simDt,
              cfg.panelBreak.gravity,
              cfg.panelBreak.restitution,
              cfg.panelBreak.friction,
              cfg.panelBreak.angularDamping,
              0.03,
              0.06,
              0.12,
            );
            if (!state.panelLandDustFired && prevY > 0.04 && f.pos[1] <= 0.04) {
              state.panelLandDustFired = true;
              state.pendingEvents.push({
                type: 'dust',
                count: cfg.panelBreak.dustCount,
                x: f.pos[0],
                y: 0.05,
                z: f.pos[2],
              });
            }
          }
          if (!f.asleep) allFlapsAsleep = false;
        }
        state.panelAsleep = allFlapsAsleep;
        for (let i = 0; i < state.chips.length; i++) {
          const c = state.chips[i];
          if (!c.asleep) {
            c.asleep = stepBody(
              c.pos,
              c.vel,
              c.rot,
              c.angVel,
              simDt,
              cfg.panelBreak.gravity,
              cfg.chips.restitution,
              cfg.chips.friction,
              2.2,
              0.02,
              0.06,
              0.15,
            );
          }
        }
      }
    }

    if (cfg.contentsEmerge && rel >= 4.4) {
      state.markVisible = true;
      const eU = clamp((rel - 4.4) / 1.6, 0, 1);
      const ease = eU * eU * (3 - 2 * eU);
      state.markPos[0] = basePos[0] + ease * cfg.emerge.markSize * cfg.emerge.maxSlideFraction;
      state.markPos[1] = cfg.emerge.markSize * 0.5;
      state.markPos[2] = basePos[2];
    }
  }

  state.boxPos[0] = basePos[0] + state.boxOffset[0];
  state.boxPos[1] = basePos[1] + state.boxOffset[1];
  state.boxPos[2] = basePos[2] + state.boxOffset[2];
  state.boxRot[0] = baseRot[0] + state.boxTiltRot[0];
  state.boxRot[1] = baseRot[1] + state.boxTiltRot[1];
  state.boxRot[2] = baseRot[2] + state.boxTiltRot[2];

  return state;
}
