// Full rigid 6-wheeler cab-over lorry builder (Sections 2, 3, 4, 5, 6).
// Exports pure geometry + Section 4 node hierarchy data (`buildTruckGeometryData`)
// for Node tests, and `createTruck` / `disposeTruck` for WebGL2 instanced rendering.

import { mat4, quat, vec3 } from '../core/math.js';
import {
  createInstancedMeshBuffers,
  createMeshBuffers,
  deleteMeshBuffers,
  uploadInstanceMatrices,
} from '../gl/buffers.js';
import { computeAveragedNormals } from '../render/outline.js';
import { PALETTE_RGB } from '../render/palette.js';
import { createParcelGeometry, createStrapsGeometry } from './parcel.js';
import {
  computeGeometryBounds,
  mapGeometryAtlasUv,
  mergeGeometries,
  transformGeometry,
} from './mesh-builder.js';
import { createBeveledBox, createBox, createCylinder } from './primitives.js';
import { TRUCK_SPEC } from './truck-spec.js';

function xformBox(w, h, d, tx, ty, tz, bevel = 0, rotAxis = null, rotRad = 0) {
  const geom = bevel > 0 ? createBeveledBox(w, h, d, bevel) : createBox(w, h, d);
  const q = quat.create();
  if (rotAxis && rotRad !== 0) {
    quat.fromAxisAngle(q, vec3.create(...rotAxis), rotRad);
  }
  const m = mat4.create();
  mat4.fromQuatTranslationScale(m, q, vec3.create(tx, ty, tz), vec3.create(1, 1, 1));
  return transformGeometry(geom, m);
}

function xformCylinder(rTop, rBot, h, segs, tx, ty, tz, rotAxis = null, rotRad = 0) {
  const geom = createCylinder(rTop, rBot, h, segs);
  const q = quat.create();
  if (rotAxis && rotRad !== 0) {
    quat.fromAxisAngle(q, vec3.create(...rotAxis), rotRad);
  }
  const m = mat4.create();
  mat4.fromQuatTranslationScale(m, q, vec3.create(tx, ty, tz), vec3.create(1, 1, 1));
  return transformGeometry(geom, m);
}

// Rake upper front (+X) vertices backward by tan(rakeDeg) above `pivotY`.
function rakeFrontAboveY(geom, pivotY, rakeDeg) {
  const tanRake = Math.tan((rakeDeg * Math.PI) / 180);
  const verts = geom.vertices;
  for (let i = 0; i < verts.length; i += 8) {
    const x = verts[i];
    const y = verts[i + 1];
    if (x > 2.6 && y > pivotY) {
      verts[i] = x - (y - pivotY) * tanRake;
    }
  }
  return geom;
}

function buildWheelGeometry() {
  const spec = TRUCK_SPEC.axles;
  const rotZMat = mat4.create();
  const qRotX = quat.create();
  quat.fromAxisAngle(qRotX, vec3.create(1, 0, 0), Math.PI * 0.5);
  mat4.fromQuatTranslationScale(rotZMat, qRotX, vec3.create(0, 0, 0), vec3.create(1, 1, 1));

  // Outer tire cylinder (mapped to TREAD on side barrel, SOLID_DARK on caps)
  const tireRaw = transformGeometry(
    createCylinder(spec.wheelRadius, spec.wheelRadius, spec.wheelWidth, 20),
    rotZMat,
  );
  mapGeometryAtlasUv(
    tireRaw,
    'TREAD',
    (nx, ny, nz) => Math.abs(nz) < 0.7,
    'SOLID_DARK',
  );

  // Dual-sided hubcap cylinder (mapped to Z8 on both +Z and -Z faces)
  const hubRaw = transformGeometry(
    createCylinder(spec.wheelRadius * 0.6, spec.wheelRadius * 0.6, spec.wheelWidth + 0.025, 18),
    rotZMat,
  );
  mapGeometryAtlasUv(hubRaw, 'Z8', (_nx, _ny, nz) => Math.abs(nz) > 0.7, 'SOLID_LIGHT');

  return mergeGeometries([tireRaw, hubRaw]);
}

function buildCabGeometry() {
  const s = TRUCK_SPEC.cab;
  const rakeRad = -(s.windshieldRakeDeg * Math.PI) / 180;
  const parts = [];

  // Cab shell: lower solid front (y 1.05..1.86) + raked upper shell (y 1.86..3.00)
  const cabWidth = s.width - 0.02;
  const lowerCab = mapGeometryAtlasUv(
    xformBox(s.xMax - s.xMin, 0.84, cabWidth, (s.xMin + s.xMax) * 0.5, 1.47, 0, s.bevel),
    'SOLID_WHITE',
  );
  const upperCab = mapGeometryAtlasUv(
    rakeFrontAboveY(
      xformBox(s.xMax - s.xMin, 1.18, cabWidth, (s.xMin + s.xMax) * 0.5, 2.41, 0, s.bevel),
      1.86,
      s.windshieldRakeDeg,
    ),
    'SOLID_WHITE',
  );
  parts.push(lowerCab, upperCab);

  // Raked front windshield (DARK glass + diagonal LIGHT glint + INK frame)
  const rakeShift = Math.tan((s.windshieldRakeDeg * Math.PI) / 180) * (s.windshieldYCenter - 1.86);
  const windshield = mapGeometryAtlasUv(
    xformBox(0.05, s.windshieldHeight, 2.1, s.xMax - rakeShift + 0.01, s.windshieldYCenter, 0, 0, [0, 0, 1], -rakeRad),
    'GLASS',
  );
  parts.push(windshield);

  // Side windows (+Z and -Z)
  for (const sign of [1, -1]) {
    parts.push(
      mapGeometryAtlasUv(
        xformBox(s.sideWindowLength, s.sideWindowHeight, 0.04, s.sideWindowX, s.sideWindowY, sign * (cabWidth * 0.5 + 0.01)),
        'GLASS',
      ),
    );
  }

  // Cab doors with Z3 truck art panels + handles + 2 step boards per side
  const doorW = s.door.xMax - s.door.xMin;
  const doorH = s.door.yMax - s.door.yMin;
  const doorX = (s.door.xMin + s.door.xMax) * 0.5;
  const doorY = (s.door.yMin + s.door.yMax) * 0.5;
  for (const sign of [1, -1]) {
    const door = mapGeometryAtlasUv(
      xformBox(doorW, doorH, 0.04, doorX, doorY, sign * (cabWidth * 0.5 + 0.01)),
      'Z3',
      (_nx, _ny, nz) => nz * sign > 0.7,
      'SOLID_DARK',
    );
    const handle = mapGeometryAtlasUv(
      xformBox(0.16, 0.045, 0.04, s.door.xMin + 0.24, 1.56, sign * (cabWidth * 0.5 + 0.03)),
      'SOLID_DARK',
    );
    const step1 = mapGeometryAtlasUv(
      xformBox(s.stepBoard.width, 0.05, s.stepBoard.depth, s.stepBoard.x, s.stepBoard.yLow, sign * 1.15),
      'SOLID_LIGHT',
    );
    const step2 = mapGeometryAtlasUv(
      xformBox(s.stepBoard.width, 0.05, s.stepBoard.depth, s.stepBoard.x, s.stepBoard.yHigh, sign * 1.15),
      'SOLID_LIGHT',
    );
    parts.push(door, handle, step1, step2);
  }

  // Big side mirrors on arms at z = ±1.45 (returned separately so they can swing/vibrate)
  // Single canonical right-side mirror (+Z side); left side (-Z) rotates pi around X so -X glass stays facing rear
  const mirrorArm = mapGeometryAtlasUv(
    xformBox(0.06, 0.06, 0.24, 0, 0, -0.14),
    'SOLID_DARK',
  );
  const mirrorHousing = mapGeometryAtlasUv(
    xformBox(s.mirror.size[0], s.mirror.size[1], s.mirror.size[2], 0, 0, 0, 0.02),
    'SOLID_LIGHT',
    (nx) => nx < -0.5,
    'SOLID_DARK',
  );
  const mirrorGeom = mergeGeometries([mirrorArm, mirrorHousing]);

  // Sun-visor ledge with Z6 scalloped edge + 3 small round roof lamps
  const visorX = s.xMax - 0.14;
  const visor = mapGeometryAtlasUv(
    xformBox(s.visor.depth, s.visor.thickness, cabWidth, visorX, s.visor.y, 0, 0.02),
    'Z6',
    (nx) => nx > 0.7,
    'SOLID_WHITE',
  );
  parts.push(visor);

  for (const lampZ of [-0.55, 0.0, 0.55]) {
    parts.push(
      mapGeometryAtlasUv(
        xformCylinder(
          s.visor.roofLampRadius,
          s.visor.roofLampRadius,
          0.08,
          10,
          visorX + 0.03,
          s.visor.y + 0.07,
          lampZ,
          [0, 0, 1],
          Math.PI * 0.5,
        ),
        'SOLID_WHITE',
      ),
    );
  }

  // Generic recessed dark grille + 5 horizontal slats (no emblem!)
  parts.push(
    mapGeometryAtlasUv(
      xformBox(0.06, s.grille.height, s.grille.width, s.grille.x - 0.02, s.grille.y, 0),
      'SOLID_DARK',
    ),
  );
  for (let i = 0; i < s.grille.slats; i++) {
    const t = (i / (s.grille.slats - 1)) * 2 - 1;
    parts.push(
      mapGeometryAtlasUv(
        xformBox(0.04, 0.035, s.grille.width - 0.08, s.grille.x + 0.01, s.grille.y + t * 0.2, 0),
        'SOLID_LIGHT',
      ),
    );
  }

  // Heavy front bumper (x 3.7..4.0, y 0.55..0.90) with Z4 chevrons/checker band
  const bumper = mapGeometryAtlasUv(
    xformBox(
      s.bumperFront.xMax - s.bumperFront.xMin,
      s.bumperFront.yMax - s.bumperFront.yMin,
      s.bumperFront.width,
      (s.bumperFront.xMin + s.bumperFront.xMax) * 0.5,
      (s.bumperFront.yMin + s.bumperFront.yMax) * 0.5,
      0,
      0.05,
    ),
    'Z4',
    (nx) => nx > 0.7,
    'SOLID_LIGHT',
  );
  parts.push(bumper);

  // Two large round headlights (r = 0.27) at bumper/lower-cab corners: DARK/INK ring + WHITE face
  for (const sign of [1, -1]) {
    const ring = mapGeometryAtlasUv(
      xformCylinder(
        s.headlights.radius,
        s.headlights.radius,
        0.1,
        16,
        s.headlights.x,
        s.headlights.y,
        sign * s.headlights.z,
        [0, 0, 1],
        Math.PI * 0.5,
      ),
      'SOLID_DARK',
    );
    const lens = mapGeometryAtlasUv(
      xformCylinder(
        s.headlights.radius * 0.78,
        s.headlights.radius * 0.78,
        0.12,
        16,
        s.headlights.x + 0.015,
        s.headlights.y,
        sign * s.headlights.z,
        [0, 0, 1],
        Math.PI * 0.5,
      ),
      'SOLID_WHITE',
    );
    parts.push(ring, lens);
  }

  // Vertical exhaust stack behind cab on right side (+Z, tucked flush to body edge for 2.45 m body width)
  const exh = s.exhaust;
  const stackH = exh.yMax - exh.yMin;
  parts.push(
    mapGeometryAtlasUv(
      xformCylinder(exh.radius, exh.radius, stackH, 12, exh.x, (exh.yMin + exh.yMax) * 0.5, exh.z - 0.1, [0, 0, 0], 0),
      'SOLID_LIGHT',
    ),
    mapGeometryAtlasUv(
      xformBox(0.14, 0.14, 0.26, exh.x, exh.yMin + 0.08, exh.z - 0.2),
      'SOLID_DARK',
    ),
  );

  return {
    cabGeom: mergeGeometries(parts),
    mirrorGeom,
  };
}

function buildCharmGeometry() {
  const c = TRUCK_SPEC.cab.charm;
  // Local origin at pivot point (x = 3.38, y = 2.68, z = 0)
  const string = mapGeometryAtlasUv(
    xformBox(0.015, c.stringLength, 0.015, 0, -c.stringLength * 0.5, 0),
    'SOLID_DARK',
  );
  const ring = mapGeometryAtlasUv(
    xformCylinder(c.ringRadius, c.ringRadius, 0.03, 12, 0, -c.stringLength - c.ringRadius * 0.6, 0, [0, 0, 1], Math.PI * 0.5),
    'SOLID_WHITE',
  );
  const tassel = mapGeometryAtlasUv(
    xformCylinder(0.015, 0.045, c.tasselHeight, 8, 0, -c.stringLength - c.ringRadius * 1.4 - c.tasselHeight * 0.5, 0),
    'SOLID_LIGHT',
  );
  return mergeGeometries([string, ring, tassel]);
}

function buildChassisGeometry() {
  const c = TRUCK_SPEC.chassis;
  const a = TRUCK_SPEC.axles;
  const parts = [];

  // Two longitudinal frame rails (x -3.9..+3.6, y 0.75..1.00)
  const railLen = c.railXMax - c.railXMin;
  const railX = (c.railXMin + c.railXMax) * 0.5;
  const railY = (c.railYMin + c.railYMax) * 0.5;
  const railH = c.railYMax - c.railYMin;

  for (const sign of [1, -1]) {
    parts.push(
      mapGeometryAtlasUv(
        xformBox(railLen, railH, c.railWidthZ, railX, railY, sign * c.railHalfZ, 0.02),
        'SOLID_DARK',
      ),
    );
  }

  // Cross-members
  for (let i = 0; i < c.crossMembersX.length; i++) {
    parts.push(
      mapGeometryAtlasUv(
        xformBox(0.14, railH * 0.85, c.railHalfZ * 2, c.crossMembersX[i], railY, 0),
        'SOLID_DARK',
      ),
    );
  }

  // Fuel tank (right / +Z side, x = 0.3)
  parts.push(
    mapGeometryAtlasUv(
      xformCylinder(c.fuelTank.radius, c.fuelTank.radius, c.fuelTank.length, 14, c.fuelTank.x, c.fuelTank.y, c.fuelTank.z, [0, 0, 1], Math.PI * 0.5),
      'SOLID_LIGHT',
    ),
  );

  // Battery box (left / -Z side, x = 0.9)
  parts.push(
    mapGeometryAtlasUv(
      xformBox(c.batteryBox.size[0], c.batteryBox.size[1], c.batteryBox.size[2], c.batteryBox.x, c.batteryBox.y, c.batteryBox.z, 0.03),
      'SOLID_DARK',
    ),
  );

  // Spare wheel hung tilted under the rear bed (x = -3.0)
  parts.push(
    mapGeometryAtlasUv(
      xformCylinder(
        a.wheelRadius * 0.95,
        a.wheelRadius * 0.95,
        a.wheelWidth,
        14,
        c.spareWheel.x,
        c.spareWheel.y,
        c.spareWheel.z,
        [0, 0, 1],
        c.spareWheel.tiltRad,
      ),
      'SOLID_DARK',
    ),
  );

  // Front wheel arches / mudguards over front axle (x = +2.3)
  for (const sign of [1, -1]) {
    parts.push(
      mapGeometryAtlasUv(
        xformBox(1.18, 0.08, 0.38, a.frontX, 1.1, sign * a.frontTrackHalfZ, 0.02),
        'SOLID_DARK',
      ),
      mapGeometryAtlasUv(
        xformBox(0.28, 0.08, 0.38, a.frontX + 0.62, 0.96, sign * a.frontTrackHalfZ, 0, [0, 0, 1], -0.65),
        'SOLID_DARK',
      ),
      mapGeometryAtlasUv(
        xformBox(0.28, 0.08, 0.38, a.frontX - 0.62, 0.96, sign * a.frontTrackHalfZ, 0, [0, 0, 1], 0.65),
        'SOLID_DARK',
      ),
    );
  }

  return mergeGeometries(parts);
}

function buildLeafSpringGeometry() {
  const c = TRUCK_SPEC.chassis;
  // Curved multi-leaf stack centered at local (0, 0, 0)
  const p0 = mapGeometryAtlasUv(xformBox(c.leafSpringLength, 0.03, c.leafSpringWidth, 0, 0.03, 0), 'SOLID_LIGHT');
  const p1 = mapGeometryAtlasUv(xformBox(c.leafSpringLength * 0.72, 0.03, c.leafSpringWidth, 0, 0, 0), 'SOLID_DARK');
  const p2 = mapGeometryAtlasUv(xformBox(c.leafSpringLength * 0.44, 0.03, c.leafSpringWidth, 0, -0.03, 0), 'SOLID_LIGHT');
  return mergeGeometries([p0, p1, p2]);
}

function buildBedGeometry() {
  const b = TRUCK_SPEC.bed;
  const parts = [];
  const bedCenterX = (b.xMin + b.xMax) * 0.5;

  // Bed floor (y 1.20..1.30)
  parts.push(
    mapGeometryAtlasUv(
      xformBox(b.length, b.floorThickness, b.width, bedCenterX, b.floorY - b.floorThickness * 0.5, 0, 0.02),
      'SOLID_DARK',
    ),
  );

  // Side boards (y 1.30..1.75) mapped with Z2 repeating paisley/floral medallions on outer faces
  const railY = b.floorY + b.railHeight * 0.5;
  for (const sign of [1, -1]) {
    parts.push(
      mapGeometryAtlasUv(
        xformBox(b.length, b.railHeight, b.railThickness, bedCenterX, railY, sign * (b.width * 0.5 - b.railThickness * 0.5)),
        'Z2',
        (_nx, _ny, nz) => nz * sign > 0.7,
        'SOLID_WHITE',
      ),
    );
    // 3 stake posts per side
    for (let i = 0; i < b.stakePostsX.length; i++) {
      parts.push(
        mapGeometryAtlasUv(
          xformBox(0.12, b.railHeight + 0.08, 0.14, b.stakePostsX[i], railY + 0.03, sign * (b.width * 0.5 - 0.04), 0.02),
          'SOLID_DARK',
        ),
      );
    }
  }

  // Tall front headboard (y 1.30..2.40) mapped with Z1 large medallion
  parts.push(
    mapGeometryAtlasUv(
      xformBox(0.12, b.headboardHeight, b.width, b.xMax - 0.06, b.floorY + b.headboardHeight * 0.5, 0, 0.02),
      'Z1',
      (nx) => Math.abs(nx) > 0.7,
      'SOLID_WHITE',
    ),
  );

  // Closed tailboard (y 1.30..1.80) mapped with Z5 ornate border
  parts.push(
    mapGeometryAtlasUv(
      xformBox(0.12, b.tailboardHeight, b.width - 0.12, b.xMin + 0.06, b.floorY + b.tailboardHeight * 0.5, 0, 0.02),
      'Z5',
      (nx) => nx < -0.7,
      'SOLID_WHITE',
    ),
  );

  // Rear underride bar (x -4.0..-3.9, y 0.70..0.90)
  const rb = b.rearBumper;
  parts.push(
    mapGeometryAtlasUv(
      xformBox(rb.xMax - rb.xMin, rb.yMax - rb.yMin, rb.width, (rb.xMin + rb.xMax) * 0.5, (rb.yMin + rb.yMax) * 0.5, 0, 0.02),
      'SOLID_DARK',
    ),
  );

  // Two round WHITE tail lamps + two gray reflectors + blank rectangular plate (no text!)
  for (const sign of [1, -1]) {
    parts.push(
      mapGeometryAtlasUv(
        xformCylinder(b.tailLamp.radius, b.tailLamp.radius, 0.06, 12, b.tailLamp.x, b.tailLamp.y, sign * b.tailLamp.z, [0, 0, 1], Math.PI * 0.5),
        'SOLID_WHITE',
      ),
      mapGeometryAtlasUv(
        xformBox(b.reflector.size[0], b.reflector.size[1], b.reflector.size[2], b.reflector.x, b.reflector.y, sign * b.reflector.z),
        'SOLID_LIGHT',
      ),
    );
  }
  parts.push(
    mapGeometryAtlasUv(
      xformBox(b.plate.size[0], b.plate.size[1], b.plate.size[2], b.plate.x, b.plate.y, b.plate.z),
      'SOLID_WHITE',
    ),
  );

  return mergeGeometries(parts);
}

function buildMudflapGeometry() {
  const m = TRUCK_SPEC.mudflaps;
  // Pivots at top edge (y = 0) hanging down to -height
  const flap = xformBox(m.thickness, m.height, m.width, 0, -m.height * 0.5, 0);
  return mapGeometryAtlasUv(flap, 'Z7', (nx) => Math.abs(nx) > 0.7, 'SOLID_DARK');
}

function buildChainGeometry() {
  const m = TRUCK_SPEC.mudflaps;
  // Pivots at top edge (y = 0) hanging down -chainLength
  return mapGeometryAtlasUv(xformBox(0.024, m.chainLength, 0.024, 0, -m.chainLength * 0.5, 0), 'SOLID_LIGHT');
}

/**
 * Pure JS geometry + Section 4 node hierarchy builder (runnable in Node tests).
 */
export function buildTruckGeometryData() {
  const wheelGeom = buildWheelGeometry();
  const { cabGeom, mirrorGeom } = buildCabGeometry();
  const charmGeom = buildCharmGeometry();
  const chassisGeom = buildChassisGeometry();
  const leafSpringGeom = buildLeafSpringGeometry();
  const bedGeom = buildBedGeometry();
  const mudflapGeom = buildMudflapGeometry();
  const chainGeom = buildChainGeometry();
  const parcelGeom = createParcelGeometry();
  const strapsGeom = createStrapsGeometry();

  // Compute structural overall bounding box (chassis + cab + bed + 6 wheel placements)
  const a = TRUCK_SPEC.axles;
  const wheelTransforms = [
    [a.frontX, a.height, a.frontTrackHalfZ],
    [a.frontX, a.height, -a.frontTrackHalfZ],
    [a.rearX, a.height, a.rearInnerZ],
    [a.rearX, a.height, a.rearOuterZ],
    [a.rearX, a.height, -a.rearInnerZ],
    [a.rearX, a.height, -a.rearOuterZ],
  ];
  const wheelBoxes = [];
  for (let i = 0; i < wheelTransforms.length; i++) {
    const [wx, wy, wz] = wheelTransforms[i];
    const m = mat4.create();
    mat4.fromQuatTranslationScale(m, quat.create(), vec3.create(wx, wy, wz), vec3.create(1, 1, 1));
    wheelBoxes.push(transformGeometry(wheelGeom, m));
  }

  const structuralBounds = computeGeometryBounds([chassisGeom, cabGeom, bedGeom, ...wheelBoxes]);
  const allGeometries = [
    wheelGeom,
    cabGeom,
    mirrorGeom,
    charmGeom,
    chassisGeom,
    leafSpringGeom,
    bedGeom,
    mudflapGeom,
    chainGeom,
    parcelGeom,
    strapsGeom,
  ];
  const allBounds = computeGeometryBounds(allGeometries);

  // Explicit Section 4 Node Hierarchy
  const hierarchy = {
    name: 'truck',
    children: [
      {
        name: 'unsprung',
        children: [
          {
            name: 'axle_front',
            children: [{ name: 'wheel_FL' }, { name: 'wheel_FR' }],
          },
          {
            name: 'axle_rear',
            children: [
              { name: 'wheel_RL_in' },
              { name: 'wheel_RL_out' },
              { name: 'wheel_RR_in' },
              { name: 'wheel_RR_out' },
            ],
          },
        ],
      },
      {
        name: 'body',
        children: [
          {
            name: 'chassis',
            children: [
              { name: 'frame_rails' },
              { name: 'leaf_springs_front' },
              { name: 'leaf_springs_rear' },
              { name: 'fuel_tank' },
              { name: 'battery_box' },
              { name: 'spare_wheel' },
              { name: 'mudguards' },
            ],
          },
          {
            name: 'cab',
            children: [
              { name: 'cab_shell' },
              { name: 'windshield' },
              { name: 'windows' },
              { name: 'doors' },
              { name: 'mirrors' },
              { name: 'visor' },
              { name: 'roof_lamps' },
              { name: 'grille' },
              { name: 'headlights' },
              { name: 'bumper_front' },
              { name: 'charm' },
              { name: 'exhaust' },
            ],
          },
          {
            name: 'bed',
            children: [
              { name: 'floor' },
              { name: 'rails' },
              { name: 'stake_posts' },
              { name: 'headboard' },
              { name: 'tailboard' },
              { name: 'bumper_rear' },
              { name: 'tail_lamps' },
              { name: 'plate' },
            ],
          },
          {
            name: 'mudflaps',
            children: [
              { name: 'flap_0', children: [{ name: 'chain_0' }, { name: 'chain_1' }, { name: 'chain_2' }] },
              { name: 'flap_1', children: [{ name: 'chain_0' }, { name: 'chain_1' }, { name: 'chain_2' }] },
              { name: 'flap_2', children: [{ name: 'chain_0' }, { name: 'chain_1' }, { name: 'chain_2' }] },
              { name: 'flap_3', children: [{ name: 'chain_0' }, { name: 'chain_1' }, { name: 'chain_2' }] },
            ],
          },
          {
            name: 'cargo',
            children: [
              { name: 'parcel_0' },
              { name: 'parcel_1' },
              { name: 'parcel_2' },
              { name: 'parcel_3' },
              { name: 'parcel_4' },
              { name: 'parcel_5' },
              { name: 'straps' },
              { name: 'parcel_hero' },
            ],
          },
        ],
      },
    ],
  };

  return {
    geometries: {
      wheelGeom,
      cabGeom,
      mirrorGeom,
      charmGeom,
      chassisGeom,
      leafSpringGeom,
      bedGeom,
      mudflapGeom,
      chainGeom,
      parcelGeom,
      strapsGeom,
    },
    wheelTransforms,
    structuralBounds,
    allBounds,
    hierarchy,
    drawGroupCount: 12,
  };
}

/**
 * Upload all truck meshes and preallocate per-frame instance matrix buffers.
 */
export function createTruck(gl, atlasTexture) {
  const data = buildTruckGeometryData();
  const g = data.geometries;

  const upload = (geom, withOutline = true) =>
    createMeshBuffers(gl, geom, withOutline ? computeAveragedNormals(geom.vertices) : null);

  const uploadInst = (geom, count, withOutline = true) =>
    createInstancedMeshBuffers(
      gl,
      geom,
      withOutline ? computeAveragedNormals(geom.vertices) : null,
      count,
    );

  const meshes = {
    chassis: upload(g.chassisGeom, false),
    leafSprings: uploadInst(g.leafSpringGeom, 4, false),
    cab: upload(g.cabGeom, true),
    mirrors: uploadInst(g.mirrorGeom, 2, false),
    charm: upload(g.charmGeom, false),
    bed: upload(g.bedGeom, true),
    wheels: uploadInst(g.wheelGeom, 6, true),
    mudflaps: uploadInst(g.mudflapGeom, 4, true),
    chains: uploadInst(g.chainGeom, 12, false),
    parcelsBase: uploadInst(g.parcelGeom, 6, true),
    straps: upload(g.strapsGeom, false),
    parcelHero: upload(g.parcelGeom, true),
  };

  // Preallocate typed instance matrix buffers (zero per-frame allocations)
  const buffers = {
    mirrorMatrices: new Float32Array(2 * 16),
    wheelMatrices: new Float32Array(6 * 16),
    leafSpringMatrices: new Float32Array(4 * 16),
    mudflapMatrices: new Float32Array(4 * 16),
    chainMatrices: new Float32Array(12 * 16),
    parcelBaseMatrices: new Float32Array(6 * 16),
  };

  return {
    atlasTexture,
    hierarchy: data.hierarchy,
    structuralBounds: data.structuralBounds,
    wheelTransforms: data.wheelTransforms,
    meshes,
    buffers,
  };
}

export function disposeTruck(gl, truck) {
  if (!gl || !truck) return;
  const list = Object.values(truck.meshes);
  for (let i = 0; i < list.length; i++) {
    deleteMeshBuffers(gl, list[i]);
  }
}

export function uploadTruckInstanceBuffers(gl, truck) {
  uploadInstanceMatrices(gl, truck.meshes.mirrors, truck.buffers.mirrorMatrices);
  uploadInstanceMatrices(gl, truck.meshes.wheels, truck.buffers.wheelMatrices);
  uploadInstanceMatrices(gl, truck.meshes.leafSprings, truck.buffers.leafSpringMatrices);
  uploadInstanceMatrices(gl, truck.meshes.mudflaps, truck.buffers.mudflapMatrices);
  uploadInstanceMatrices(gl, truck.meshes.chains, truck.buffers.chainMatrices);
  uploadInstanceMatrices(gl, truck.meshes.parcelsBase, truck.buffers.parcelBaseMatrices);
}
