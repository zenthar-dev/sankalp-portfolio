// Procedural monochrome folk/ornamental truck-art motif definitions (Zones Z1-Z8).
// Data only — swap these parameters or drop sketches into docs/references/ to restyle.
// Strictly black, white, and neutral grays; zero lettering, logos, or brand motifs.

export const TRUCK_ART_SEED = 20261210;

export const TRUCK_ART_ZONES = [
  {
    id: 'Z1',
    name: 'Headboard (behind cab)',
    width: 1024,
    height: 512,
    scheme: 'whiteOnDark', // INK/DARK base with crisp WHITE/LIGHT linework
    motif: 'medallion_sym',
    petals: 12,
    borderDots: 36,
    flourishLoops: 4,
  },
  {
    id: 'Z2',
    name: 'Bed side boards',
    width: 2048,
    height: 256,
    scheme: 'darkOnWhite', // WHITE/LIGHT base with bold INK/DARK motifs
    motif: 'paisley_ribbon',
    repeats: 8,
    petals: 8,
    borderDots: 72,
  },
  {
    id: 'Z3',
    name: 'Cab doors',
    width: 512,
    height: 512,
    scheme: 'darkOnWhite',
    motif: 'framed_floral',
    petals: 10,
    cornerRings: 3,
  },
  {
    id: 'Z4',
    name: 'Front bumper band',
    width: 1024,
    height: 128,
    scheme: 'whiteOnDark',
    motif: 'chevrons_checker',
    chevrons: 16,
    checkerCols: 32,
  },
  {
    id: 'Z5',
    name: 'Tailboard',
    width: 1024,
    height: 256,
    scheme: 'whiteOnDark',
    motif: 'ornate_center',
    petals: 10,
    borderDots: 40,
  },
  {
    id: 'Z6',
    name: 'Visor edge',
    width: 1024,
    height: 64,
    scheme: 'darkOnWhite',
    motif: 'scallop',
    scallops: 20,
  },
  {
    id: 'Z7',
    name: 'Mud flaps',
    width: 256,
    height: 256,
    scheme: 'whiteOnDark',
    motif: 'flap_emblem',
    petals: 8,
  },
  {
    id: 'Z8',
    name: 'Hub caps',
    width: 256,
    height: 256,
    scheme: 'darkOnWhite',
    motif: 'hubcap_marker',
    lugs: 6,
  },
];
