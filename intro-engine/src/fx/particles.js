// Preallocated pooled billboard effects: wheel takeoff/touchdown dust puffs,
// gentle exhaust puffs during approach, and soft headlight glow billboards.
// Zero Math.random, zero per-frame allocations.

import { mulberry32 } from '../core/math.js';
import { TRUCK_SPEC } from '../geo/truck-spec.js';
import { TRUCK_CONFIG } from '../sim/truck-config.js';

const QUAD_CORNERS = new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]);

export function createBillboardBuffer(gl, maxCount) {
  const vao = gl.createVertexArray();
  const quadVbo = gl.createBuffer();
  const instVbo = gl.createBuffer();
  const data = new Float32Array(maxCount * 5); // x, y, z, radius, alpha

  gl.bindVertexArray(vao);

  gl.bindBuffer(gl.ARRAY_BUFFER, quadVbo);
  gl.bufferData(gl.ARRAY_BUFFER, QUAD_CORNERS, gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

  gl.bindBuffer(gl.ARRAY_BUFFER, instVbo);
  gl.bufferData(gl.ARRAY_BUFFER, data.byteLength, gl.DYNAMIC_DRAW);
  gl.enableVertexAttribArray(1);
  gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 20, 0);
  gl.vertexAttribDivisor(1, 1);

  gl.enableVertexAttribArray(2);
  gl.vertexAttribPointer(2, 1, gl.FLOAT, false, 20, 16);
  gl.vertexAttribDivisor(2, 1);

  gl.bindVertexArray(null);
  gl.bindBuffer(gl.ARRAY_BUFFER, null);

  return { vao, quadVbo, instVbo, data, maxCount, activeCount: 0 };
}

export function uploadBillboardBuffer(gl, buf, count) {
  buf.activeCount = Math.min(count, buf.maxCount);
  if (buf.activeCount <= 0) return;
  gl.bindBuffer(gl.ARRAY_BUFFER, buf.instVbo);
  gl.bufferSubData(gl.ARRAY_BUFFER, 0, buf.data.subarray(0, buf.activeCount * 5));
  gl.bindBuffer(gl.ARRAY_BUFFER, null);
}

export function deleteBillboardBuffer(gl, buf) {
  if (!gl || !buf) return;
  if (buf.vao) gl.deleteVertexArray(buf.vao);
  if (buf.quadVbo) gl.deleteBuffer(buf.quadVbo);
  if (buf.instVbo) gl.deleteBuffer(buf.instVbo);
}

export function createParticlePool(config = TRUCK_CONFIG) {
  const max = config.dust.maxParticles;
  return {
    max,
    cursor: 0,
    exhaustTimer: 0,
    lastParcelBounces: 0,
    prng: mulberry32(config.dust.seed),
    active: new Uint8Array(max),
    x: new Float32Array(max),
    y: new Float32Array(max),
    z: new Float32Array(max),
    vx: new Float32Array(max),
    vy: new Float32Array(max),
    vz: new Float32Array(max),
    age: new Float32Array(max),
    life: new Float32Array(max),
    startSize: new Float32Array(max),
    endSize: new Float32Array(max),
    maxAlpha: new Float32Array(max),
  };
}

export function resetParticlePool(pool, config = TRUCK_CONFIG) {
  pool.cursor = 0;
  pool.exhaustTimer = 0;
  pool.lastParcelBounces = 0;
  pool.prng = mulberry32(config.dust.seed);
  pool.active.fill(0);
}

function spawnParticle(pool, x, y, z, vx, vy, vz, life, startSize, endSize, maxAlpha) {
  const i = pool.cursor;
  pool.cursor = (pool.cursor + 1) % pool.max;
  pool.active[i] = 1;
  pool.x[i] = x;
  pool.y[i] = y;
  pool.z[i] = z;
  pool.vx[i] = vx;
  pool.vy[i] = vy;
  pool.vz[i] = vz;
  pool.age[i] = 0;
  pool.life[i] = life;
  pool.startSize[i] = startSize;
  pool.endSize[i] = endSize;
  pool.maxAlpha[i] = maxAlpha;
}

export function spawnWheelDust(pool, worldX, groundY, isRear, isLanding, config = TRUCK_CONFIG) {
  const count = config.dust.wheelPuffCount;
  const r = pool.prng;
  const zOffsets = isRear ? [-1.05, 1.05] : [-1.05, 1.05];
  for (let side = 0; side < 2; side++) {
    const baseZ = zOffsets[side];
    const perSide = count >> 1;
    for (let k = 0; k < perSide; k++) {
      const px = worldX - 0.15 + (r() - 0.5) * 0.45;
      const py = groundY + 0.08 + r() * 0.12;
      const pz = baseZ + (r() - 0.5) * 0.25;
      const vx = -1.8 - r() * 2.4 + (isLanding ? (r() - 0.5) * 2.2 : 0);
      const vy = 0.65 + r() * (isLanding ? 1.5 : 0.9);
      const vz = (baseZ > 0 ? 1 : -1) * (0.35 + r() * 0.9);
      const life = 0.72 + r() * 0.45;
      const s0 = isLanding ? 0.22 : 0.18;
      const s1 = isLanding ? 0.88 + r() * 0.34 : 0.68 + r() * 0.24;
      spawnParticle(pool, px, py, pz, vx, vy, vz, life, s0, s1, isLanding ? 0.52 : 0.42);
    }
  }
}

/**
 * Spawn a compact ring of grayscale dust puffs on hero parcel ground impact/bounces.
 */
export function spawnParcelDust(pool, parcelPos, bounceNumber = 1) {
  const r = pool.prng;
  const count = bounceNumber === 1 ? 8 : 4;
  const scale = bounceNumber === 1 ? 1.0 : 0.65;
  for (let k = 0; k < count; k++) {
    const angle = (k / count) * Math.PI * 2 + (r() - 0.5) * 0.4;
    const rad = 0.28 + r() * 0.24;
    const speed = (1.2 + r() * 1.4) * scale;
    const px = parcelPos[0] + Math.cos(angle) * rad;
    const py = 0.12 + r() * 0.1;
    const pz = parcelPos[2] + Math.sin(angle) * rad;
    const vx = Math.cos(angle) * speed;
    const vy = (0.65 + r() * 0.8) * scale;
    const vz = Math.sin(angle) * speed;
    const life = (0.72 + r() * 0.32) * (bounceNumber === 1 ? 1.0 : 0.8);
    spawnParticle(pool, px, py, pz, vx, vy, vz, life, 0.18 * scale, (0.62 + r() * 0.18) * scale, 0.54 * scale);
  }
}

/**
 * Spawn small low-alpha seam dust puffs at lifted bottom edges during Beat 2/3 shakes.
 */
export function spawnSeamDust(pool, parcelPos, sideX = 1, sideZ = 1, count = 4, scale = 0.65) {
  const r = pool.prng;
  const seamX = parcelPos[0] + sideX * 0.48;
  const seamZ = parcelPos[2] + sideZ * 0.42;

  for (let i = 0; i < count; i++) {
    const spread = (r() - 0.5) * 0.9;
    const dirX = sideX * (0.7 + r() * 0.8) + spread * 0.4;
    const dirZ = sideZ * (0.6 + r() * 0.8) - spread * 0.4;
    const life = (0.55 + r() * 0.3) * (0.8 + 0.2 * scale);

    spawnParticle(
      pool,
      seamX + (r() - 0.5) * 0.24,
      0.06 + r() * 0.06,
      seamZ + (r() - 0.5) * 0.24,
      dirX * scale,
      (0.38 + r() * 0.45) * scale,
      dirZ * scale,
      life,
      0.12 * scale,
      (0.42 + r() * 0.16) * scale,
      0.38 * scale,
    );
  }
}

export function stepParticlePool(pool, dt, vehicleState, config = TRUCK_CONFIG, parcelState = null) {
  // Spawn hero parcel impact/bounce dust puffs
  if (parcelState && parcelState.bounceCount > pool.lastParcelBounces) {
    pool.lastParcelBounces = parcelState.bounceCount;
    spawnParcelDust(pool, parcelState.pos, parcelState.bounceCount);
  }
  // Spawn wheel dust bursts on takeoff & touchdown
  if (vehicleState.frontAxle.justTookOff || vehicleState.frontAxle.justLanded) {
    spawnWheelDust(
      pool,
      vehicleState.centerX + TRUCK_SPEC.axles.frontX,
      vehicleState.frontAxle.y - TRUCK_SPEC.axles.wheelRadius,
      false,
      vehicleState.frontAxle.justLanded,
      config,
    );
  }
  if (vehicleState.rearAxle.justTookOff || vehicleState.rearAxle.justLanded) {
    spawnWheelDust(
      pool,
      vehicleState.centerX + TRUCK_SPEC.axles.rearX,
      vehicleState.rearAxle.y - TRUCK_SPEC.axles.wheelRadius,
      true,
      vehicleState.rearAxle.justLanded,
      config,
    );
  }

  // Gentle exhaust puffs during approach up to bump
  if (vehicleState.time >= 1.9 && vehicleState.time <= config.dust.exhaustEndTime) {
    pool.exhaustTimer += dt;
    if (pool.exhaustTimer >= config.dust.exhaustInterval) {
      pool.exhaustTimer -= config.dust.exhaustInterval;
      const r = pool.prng;
      const exh = TRUCK_SPEC.cab.exhaust;
      const exX = vehicleState.centerX + exh.x - 0.08;
      const exY = exh.yMax + vehicleState.bodyHeave + vehicleState.cabHeave + 0.05;
      const exZ = exh.z - 0.1;
      spawnParticle(
        pool,
        exX,
        exY,
        exZ,
        -2.4 - r() * 1.1,
        1.1 + r() * 0.7,
        (r() - 0.5) * 0.35,
        0.55 + r() * 0.25,
        0.09,
        0.34 + r() * 0.14,
        0.26,
      );
    }
  }

  // Integrate active particles with drag + gentle rise
  const drag = Math.exp(-3.2 * dt);
  for (let i = 0; i < pool.max; i++) {
    if (!pool.active[i]) continue;
    const nextAge = pool.age[i] + dt;
    if (nextAge >= pool.life[i]) {
      pool.active[i] = 0;
      continue;
    }
    pool.age[i] = nextAge;
    pool.vx[i] *= drag;
    pool.vy[i] = pool.vy[i] * drag + 0.35 * dt;
    pool.vz[i] *= drag;
    pool.x[i] += pool.vx[i] * dt;
    pool.y[i] += pool.vy[i] * dt;
    pool.z[i] += pool.vz[i] * dt;
  }
}

export function packParticleBillboards(pool, outBuf) {
  let count = 0;
  const data = outBuf.data;
  for (let i = 0; i < pool.max; i++) {
    if (!pool.active[i]) continue;
    const t = pool.age[i] / pool.life[i];
    const size = pool.startSize[i] + (pool.endSize[i] - pool.startSize[i]) * t;
    const fade = (1 - t) * (1 - t);
    const alpha = pool.maxAlpha[i] * fade;
    const base = count * 5;
    data[base] = pool.x[i];
    data[base + 1] = pool.y[i];
    data[base + 2] = pool.z[i];
    data[base + 3] = size;
    data[base + 4] = alpha;
    count += 1;
  }
  outBuf.activeCount = count;
  return count;
}

export function packHeadlightGlowBillboards(headlightWorldPos, intensity, outBuf) {
  const alpha = 0.62 * Math.min(1, Math.max(0, intensity));
  if (alpha <= 0.01) {
    outBuf.activeCount = 0;
    return 0;
  }
  const data = outBuf.data;
  // Keep headlight glows rigidly anchored to the 2 headlight lenses only (zero stray forward blobs)
  for (let i = 0; i < 2; i++) {
    const src = i * 3;
    const dst = i * 5;
    data[dst] = headlightWorldPos[src];
    data[dst + 1] = headlightWorldPos[src + 1];
    data[dst + 2] = headlightWorldPos[src + 2];
    data[dst + 3] = 0.44;
    data[dst + 4] = alpha;
  }

  outBuf.activeCount = 2;
  return 2;
}
