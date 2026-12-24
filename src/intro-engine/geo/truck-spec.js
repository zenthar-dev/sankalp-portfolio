// Single data source of truth for the rigid 6-wheeler lorry dimensions & node hierarchy.
// Units are meters. Right-handed world axes: +X forward, +Y up, +Z toward camera.
// Local origin (0, 0, 0) sits on the ground at center of overall length ([-4.0, +4.0])
// and center of width ([-1.225, +1.225]). Data only — zero logic.

export const TRUCK_SPEC = {
  overall: {
    length: 8.0, // x from -4.0 to +4.0
    width: 2.45, // z from -1.225 to +1.225
    height: 3.0, // cab roof height
    halfLength: 4.0,
    halfWidth: 1.225,
  },

  axles: {
    frontX: 2.3,
    rearX: -1.9,
    wheelbase: 4.2, // frontX - rearX
    height: 0.52,
    wheelRadius: 0.52,
    wheelWidth: 0.3,
    dualGap: 0.08,
    frontTrackHalfZ: 1.05,
    // Outer tire edge sits flush with 1.225 m half-width; inner tire separated by 0.08 m gap.
    rearOuterZ: 1.075,
    rearInnerZ: 0.695,
  },

  chassis: {
    railXMin: -3.9,
    railXMax: 3.6,
    railYMin: 0.75,
    railYMax: 1.0,
    railHalfZ: 0.44,
    railWidthZ: 0.14,
    crossMembersX: [-3.6, -2.4, -1.2, 0.2, 1.5, 3.2],
    leafSpringLength: 1.05,
    leafSpringThickness: 0.08,
    leafSpringWidth: 0.12,
    fuelTank: { x: 0.3, y: 0.74, z: 0.96, radius: 0.3, length: 0.9 },
    batteryBox: { x: 0.9, y: 0.76, z: -0.96, size: [0.68, 0.36, 0.42] },
    spareWheel: { x: -3.0, y: 0.78, z: 0.0, tiltRad: 0.22 },
  },

  cab: {
    xMin: 1.5,
    xMax: 3.7,
    yMin: 1.05,
    yMax: 3.0,
    width: 2.45,
    bevel: 0.06,
    windshieldRakeDeg: 12,
    windshieldHeight: 0.88,
    windshieldYCenter: 2.28,
    sideWindowLength: 0.92,
    sideWindowHeight: 0.74,
    sideWindowX: 2.74,
    sideWindowY: 2.28,
    door: { xMin: 1.72, xMax: 3.38, yMin: 1.12, yMax: 2.02 },
    stepBoard: { x: 2.55, yLow: 0.74, yHigh: 0.96, depth: 0.14, width: 0.68 },
    mirror: { x: 3.42, y: 2.24, z: 1.45, size: [0.12, 0.4, 0.25] },
    visor: { depth: 0.25, y: 2.86, thickness: 0.09, roofLampRadius: 0.06 },
    grille: { x: 3.71, y: 1.38, width: 1.54, height: 0.56, slats: 5 },
    headlights: { x: 3.75, y: 0.84, z: 0.88, radius: 0.27 },
    bumperFront: { xMin: 3.7, xMax: 4.0, yMin: 0.55, yMax: 0.9, width: 2.45 },
    charm: { x: 3.38, y: 2.68, z: 0.0, stringLength: 0.24, ringRadius: 0.07, tasselHeight: 0.12 },
    exhaust: { x: 1.38, yMin: 1.02, yMax: 2.9, z: 1.25, radius: 0.07 },
  },

  bed: {
    xMin: -3.5,
    xMax: 1.3,
    length: 4.8,
    width: 2.45,
    floorY: 1.3,
    floorThickness: 0.1,
    railHeight: 0.45,
    railThickness: 0.1,
    stakePostsX: [-3.4, -1.1, 1.2],
    headboardHeight: 1.1, // rises to y = 2.40
    tailboardHeight: 0.5, // rises to y = 1.80
    rearBumper: { xMin: -4.0, xMax: -3.9, yMin: 0.7, yMax: 0.9, width: 2.45 },
    tailLamp: { x: -3.98, y: 0.8, z: 0.9, radius: 0.11 },
    reflector: { x: -3.98, y: 0.8, z: 0.62, size: [0.04, 0.1, 0.14] },
    plate: { x: -3.99, y: 0.8, z: 0.0, size: [0.03, 0.18, 0.42] },
  },

  mudflaps: {
    width: 0.5, // along Z
    height: 0.55,
    thickness: 0.03,
    chainsPerFlap: 3,
    chainLength: 0.22,
    positions: [
      { x: 1.72, y: 0.72, z: 1.04 }, // behind front left (+Z)
      { x: 1.72, y: 0.72, z: -1.04 }, // behind front right (-Z)
      { x: -2.52, y: 0.72, z: 0.92 }, // behind rear left (+Z)
      { x: -2.52, y: 0.72, z: -0.92 }, // behind rear right (-Z)
    ],
  },

  cargo: {
    // 20% larger parcel dimensions for clear silhouette and Shot C close-up readability.
    parcelSize: [1.08, 0.84, 0.96], // width (X), height (Y), depth (Z)
    // 7-parcel pyramid near the rear end of the bed (bottom 4, middle 2, top 1 hero).
    // Floor top is at y = 1.30 -> layer centers at 1.72, 2.56, 3.40.
    basePositions: [
      [-2.52, 1.72, 0.52],  // parcel_0 (bottom rear +Z)
      [-2.52, 1.72, -0.52], // parcel_1 (bottom rear -Z)
      [-1.36, 1.72, 0.52],  // parcel_2 (bottom front +Z)
      [-1.36, 1.72, -0.52], // parcel_3 (bottom front -Z)
      [-2.52, 2.56, 0.0],   // parcel_4 (middle rear)
      [-1.36, 2.56, 0.0],   // parcel_5 (middle front)
    ],
    heroPosition: [-2.52, 3.40, 0.0], // parcel_hero (top rear)
    strapWidth: 0.032,
    // 2 loops hugging rear 2-tier base stack [-3.06..-1.98] + 1 loop hugging front 2-tier stack [-1.90..-0.82]
    strapLoopsX: [-2.78, -2.26, -1.36],
  },
};

// Required Section 4 node names (each must exist exactly once in the truck hierarchy).
export const REQUIRED_NODE_NAMES = [
  'truck',
  'unsprung',
  'axle_front',
  'wheel_FL',
  'wheel_FR',
  'axle_rear',
  'wheel_RL_in',
  'wheel_RL_out',
  'wheel_RR_in',
  'wheel_RR_out',
  'body',
  'chassis',
  'frame_rails',
  'leaf_springs_front',
  'leaf_springs_rear',
  'fuel_tank',
  'battery_box',
  'spare_wheel',
  'mudguards',
  'cab',
  'cab_shell',
  'windshield',
  'windows',
  'doors',
  'mirrors',
  'visor',
  'roof_lamps',
  'grille',
  'headlights',
  'bumper_front',
  'charm',
  'exhaust',
  'bed',
  'floor',
  'rails',
  'stake_posts',
  'headboard',
  'tailboard',
  'bumper_rear',
  'tail_lamps',
  'plate',
  'mudflaps',
  'flap_0',
  'flap_1',
  'flap_2',
  'flap_3',
  'chain_0',
  'chain_1',
  'chain_2',
  'cargo',
  'parcel_0',
  'parcel_1',
  'parcel_2',
  'parcel_3',
  'parcel_4',
  'parcel_5',
  'straps',
  'parcel_hero',
];
