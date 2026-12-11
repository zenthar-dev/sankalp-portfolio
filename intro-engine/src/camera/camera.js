// Perspective camera with preallocated matrices and portrait framing support (Section 8.8).

import { mat4, vec3 } from '../core/math.js';

const DEG_TO_RAD = Math.PI / 180;
const RAD_TO_DEG = 180 / Math.PI;

/**
 * Compute vertical FOV (degrees) widened in portrait aspect ratios so at least
 * `minHorizontalWidthM` of world width remains visible at `focusDistanceM`.
 */
export function adaptFovForAspect(
  baseVerticalFovDeg,
  aspect,
  minHorizontalWidthM = 16,
  focusDistanceM = 9,
) {
  if (aspect >= 1 || aspect <= 1e-6 || focusDistanceM <= 1e-6) {
    return baseVerticalFovDeg;
  }

  const baseRad = baseVerticalFovDeg * DEG_TO_RAD;
  const currentHalfW = Math.tan(baseRad * 0.5) * focusDistanceM * aspect;
  const desiredHalfW = minHorizontalWidthM * 0.5;

  if (currentHalfW >= desiredHalfW) {
    return baseVerticalFovDeg;
  }

  const neededHalfTanY = desiredHalfW / (focusDistanceM * aspect);
  const adaptedDeg = 2 * Math.atan(neededHalfTanY) * RAD_TO_DEG;
  // ASSUMPTION: clamp widened portrait FOV to 78 deg so perspective stays natural.
  return adaptedDeg > 78 ? 78 : adaptedDeg;
}

export class Camera {
  constructor(options = {}) {
    this.position = vec3.create(0, 1.0, 4.2);
    this.target = vec3.create(0, 0, 0);
    this.up = vec3.create(0, 1, 0);

    this.fovDeg = options.fovDeg ?? 38;
    this.near = options.near ?? 0.1;
    this.far = options.far ?? 100;
    this.aspect = options.aspect ?? 16 / 9;

    this.view = mat4.create();
    this.proj = mat4.create();
    this.viewProj = mat4.create();

    this.updateMatrices();
  }

  setPose(px, py, pz, tx, ty, tz) {
    vec3.set(this.position, px, py, pz);
    vec3.set(this.target, tx, ty, tz);
  }

  updateMatrices(aspect = this.aspect, effectiveFovDeg = this.fovDeg) {
    this.aspect = aspect > 1e-6 ? aspect : 1;
    mat4.lookAt(this.view, this.position, this.target, this.up);
    mat4.perspective(
      this.proj,
      effectiveFovDeg * DEG_TO_RAD,
      this.aspect,
      this.near,
      this.far,
    );
    mat4.multiply(this.viewProj, this.proj, this.view);
  }
}
