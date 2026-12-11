import test from 'node:test';
import assert from 'node:assert/strict';

import { buildTruckGeometryData } from '../src/geo/truck.js';
import { ATLAS_RECTS, generateTruckArt } from '../src/geo/truck-art.js';
import { TRUCK_ART_ZONES } from '../src/geo/truck-art.data.js';
import { REQUIRED_NODE_NAMES, TRUCK_SPEC } from '../src/geo/truck-spec.js';
import { VERTEX_STRIDE_FLOATS } from '../src/gl/buffers.js';
import { PALETTE, PALETTE_RGB } from '../src/render/palette.js';

const ALLOWED_HEX = new Set(['#000000', '#F2F2F2', '#BDBDBD', '#7A7A7A', '#2B2B2B', '#111111']);

function collectNodeNames(node, map) {
  map.set(node.name, (map.get(node.name) || 0) + 1);
  if (Array.isArray(node.children)) {
    for (let i = 0; i < node.children.length; i++) {
      collectNodeNames(node.children[i], map);
    }
  }
}

test('Truck structural bounding box, wheelbase, and radius match Section 2 specs', () => {
  const data = buildTruckGeometryData();
  const [sx, sy, sz] = data.structuralBounds.size;

  assert.ok(Math.abs(sx - 8.0) <= 0.1, `Overall length ${sx} m not within 0.1 m of 8.0 m`);
  assert.ok(Math.abs(sz - 2.45) <= 0.1, `Body width ${sz} m not within 0.1 m of 2.45 m`);
  assert.ok(Math.abs(sy - 3.0) <= 0.1, `Overall height ${sy} m not within 0.1 m of 3.0 m`);

  assert.equal(TRUCK_SPEC.axles.wheelbase, 4.2);
  assert.equal(TRUCK_SPEC.axles.wheelRadius, 0.52);
  assert.ok(Math.abs(TRUCK_SPEC.axles.frontX - TRUCK_SPEC.axles.rearX - 4.2) < 1e-12);
});

test('All Section 4 node names exist exactly once and draw groups stay within budget', () => {
  const data = buildTruckGeometryData();
  const counts = new Map();
  collectNodeNames(data.hierarchy, counts);

  for (let i = 0; i < REQUIRED_NODE_NAMES.length; i++) {
    const name = REQUIRED_NODE_NAMES[i];
    const expected = name.startsWith('chain_') ? 4 : 1;
    assert.equal(counts.get(name), expected, `Node "${name}" count=${counts.get(name)} expected ${expected}`);
  }
  assert.equal(counts.size, REQUIRED_NODE_NAMES.length);
  assert.ok(data.drawGroupCount <= 18, `Draw group count ${data.drawGroupCount} > 18`);
});

test('Generated truck and parcel geometries contain zero NaNs and valid UVs/normals', () => {
  const data = buildTruckGeometryData();
  const geomEntries = Object.entries(data.geometries);
  assert.ok(geomEntries.length > 0);

  for (const [name, geom] of geomEntries) {
    assert.ok(geom.vertices instanceof Float32Array && geom.vertices.length > 0, `${name} empty`);
    assert.ok(geom.indices.length > 0, `${name} indices empty`);

    const vCount = geom.vertices.length / VERTEX_STRIDE_FLOATS;
    assert.ok(Number.isInteger(vCount), `${name} non-integer vertex count`);

    for (let i = 0; i < geom.vertices.length; i++) {
      assert.ok(Number.isFinite(geom.vertices[i]), `${name} vertex float ${i} is non-finite`);
    }
    for (let i = 0; i < geom.indices.length; i++) {
      assert.ok(geom.indices[i] < vCount, `${name} out-of-range index ${geom.indices[i]}`);
    }
  }
});

test('Palette and procedural truck-art zones strictly obey monochrome palette rules', () => {
  for (const [key, hex] of Object.entries(PALETTE)) {
    assert.ok(ALLOWED_HEX.has(hex), `Unexpected palette key ${key}: ${hex}`);
  }
  for (const [key, rgb] of Object.entries(PALETTE_RGB)) {
    assert.equal(rgb.length, 3, `${key} RGB length`);
    assert.ok(
      Math.abs(rgb[0] - rgb[1]) < 1e-6 && Math.abs(rgb[1] - rgb[2]) < 1e-6,
      `${key} is non-monochrome`,
    );
  }

  for (const zone of TRUCK_ART_ZONES) {
    assert.ok(ATLAS_RECTS[zone.id], `Missing atlas rect for ${zone.id}`);
    assert.equal(ATLAS_RECTS[zone.id].w, zone.width);
    assert.equal(ATLAS_RECTS[zone.id].h, zone.height);
    assert.ok(
      zone.scheme === 'whiteOnDark' || zone.scheme === 'darkOnWhite',
      `Zone ${zone.id} scheme ${zone.scheme} outside monochrome schemes`,
    );
  }

  // Headless Node run safely returns null canvases while exposing zone specs + rects
  const art = generateTruckArt();
  assert.equal(Object.keys(art.zones).length, 8);
});

test('P4: every strap vertex lies within 3 cm (0.03 m) of a parcel surface with no floating geometry', () => {
  const data = buildTruckGeometryData();
  const strapsV = data.geometries.strapsGeom.vertices;
  const [px, py, pz] = TRUCK_SPEC.cargo.parcelSize;
  const boxes = TRUCK_SPEC.cargo.basePositions.map(([cx, cy, cz]) => ({
    xMin: cx - px * 0.5,
    xMax: cx + px * 0.5,
    yMin: cy - py * 0.5,
    yMax: cy + py * 0.5,
    zMin: cz - pz * 0.5,
    zMax: cz + pz * 0.5,
  }));

  const midTopY = TRUCK_SPEC.bed.floorY + py * 2;
  let maxDist = 0;

  for (let i = 0; i < strapsV.length; i += VERTEX_STRIDE_FLOATS) {
    const x = strapsV[i];
    const y = strapsV[i + 1];
    const z = strapsV[i + 2];

    assert.ok(y <= midTopY + 0.03, `Strap vertex y=${y} floats above 2-tier stack top ${midTopY}`);

    let bestDist = Infinity;
    for (let b = 0; b < boxes.length; b++) {
      const box = boxes[b];
      const dx = Math.max(box.xMin - x, 0, x - box.xMax);
      const dy = Math.max(box.yMin - y, 0, y - box.yMax);
      const dz = Math.max(box.zMin - z, 0, z - box.zMax);
      const dist = Math.hypot(dx, dy, dz);
      if (dist < bestDist) bestDist = dist;
    }

    if (bestDist > maxDist) maxDist = bestDist;
    assert.ok(bestDist <= 0.03, `Strap vertex (${x}, ${y}, ${z}) distance ${bestDist} m exceeds 0.03 m`);
  }

  assert.ok(maxDist <= 0.03);
});
