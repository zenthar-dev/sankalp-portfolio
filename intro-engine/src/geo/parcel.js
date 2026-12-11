// Cardboard parcel geometry with beveled edges, tape cross, and blank label UV mapping.

import { mapGeometryAtlasUv, mergeGeometries, transformGeometry } from './mesh-builder.js';
import { createBeveledBox, createBox } from './primitives.js';
import { TRUCK_SPEC } from './truck-spec.js';
import { mat4, quat, vec3 } from '../core/math.js';

/**
 * Create a single centered parcel mesh (default 1.08 x 0.84 x 0.96 m) mapped to the PARCEL atlas slot.
 */
export function createParcelGeometry(size = TRUCK_SPEC.cargo.parcelSize) {
  const [sx, sy, sz] = size;
  const geom = createBeveledBox(sx, sy, sz, 0.03);
  return mapGeometryAtlasUv(geom, 'PARCEL');
}

/**
 * Create 3 thin INK rope strap loops hugging the 6 strapped base parcels flush on every surface
 * (no floating spans above empty air or above the detachable hero parcel).
 */
export function createStrapsGeometry(cargoSpec = TRUCK_SPEC.cargo) {
  const [_px, py, pz] = cargoSpec.parcelSize;
  const w = cargoSpec.strapWidth;
  const t = 0.014; // strap ribbon thickness
  const h = t * 0.5;
  const bottomZCenter = Math.abs(cargoSpec.basePositions[0][2]);
  const midHalfZ = pz * 0.5;
  const bottomOuterZ = bottomZCenter + pz * 0.5;
  const shelfSpanZ = bottomOuterZ - midHalfZ;

  const floorY = TRUCK_SPEC.bed.floorY;
  const lowTopY = floorY + py;
  const midTopY = floorY + py * 2;
  const loops = [];

  const placeStrip = (sx, sy, sz, tx, ty, tz) => {
    const m = mat4.create();
    mat4.fromQuatTranslationScale(m, quat.create(), vec3.create(tx, ty, tz), vec3.create(1, 1, 1));
    const g = transformGeometry(createBox(sx, sy, sz), m);
    return mapGeometryAtlasUv(g, 'SOLID_DARK');
  };

  for (let i = 0; i < cargoSpec.strapLoopsX.length; i++) {
    const x = cargoSpec.strapLoopsX[i];
    // Top strap resting flush on middle-tier top face (+Y)
    loops.push(placeStrip(w, t, pz + t * 2, x, midTopY + h, 0));
    // Vertical drops flush against middle-tier +/-Z walls
    loops.push(placeStrip(w, py, t, x, lowTopY + py * 0.5, midHalfZ + h));
    loops.push(placeStrip(w, py, t, x, lowTopY + py * 0.5, -(midHalfZ + h)));
    // Horizontal shelves flush along outer top face of bottom tier
    loops.push(
      placeStrip(w, t, shelfSpanZ + t, x, lowTopY + h, (midHalfZ + bottomOuterZ) * 0.5 + h),
    );
    loops.push(
      placeStrip(w, t, shelfSpanZ + t, x, lowTopY + h, -((midHalfZ + bottomOuterZ) * 0.5 + h)),
    );
    // Vertical drops flush down outer bottom-tier +/-Z faces to the cargo floor
    loops.push(placeStrip(w, py, t, x, floorY + py * 0.5, bottomOuterZ + h));
    loops.push(placeStrip(w, py, t, x, floorY + py * 0.5, -(bottomOuterZ + h)));
  }

  return mergeGeometries(loops);
}
