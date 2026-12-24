// Data-driven camera shot definitions for the A -> B -> L -> C sequence.

export const SHOTS = {
  A: {
    name: 'A',
    // Level low roadside three-quarter view: front bumper enters right after t = 2.0 s
    // while front axle crosses world x = 0 at t = 3.2 s; road reads horizontal and level.
    position: [9.0, 1.55, 17.5],
    target: [1.0, 1.2, 0.0],
    fovDeg: 40,
  },
  B: {
    name: 'B',
    // Impact tracking shot base pose (tracked along +X from 3.2 s until cut at ~3.75 s).
    // At t = 3.2 s truck spans ~47% width and world x = 0 sits dead-center.
    position: [2.3, 1.4, 12.6],
    target: [0.0, 1.25, 0.0],
    fovDeg: 42,
  },
  L: {
    name: 'L',
    // Locked landing shot framing world x = 0 at horizontal center covering about +-10 m of road,
    // low roadside 3/4 angle matching Shot A, showing parcel descent, 4.25 s impact, all bounces,
    // and truck exiting off the right edge. Continuous origin pose for Shot C ease at 5.2 s.
    position: [3.8, 1.5, 12.8],
    target: [0.0, 1.35, 0.0],
    fovDeg: 39,
  },
  C: {
    name: 'C',
    // Balanced finale view (~9.0 m distance, 38.5 deg FOV): ~15% further zoomed out,
    // resting hero parcel spans ~10.6% frame width with generous surrounding scene space.
    position: [3.22, 1.44, 8.38],
    target: [0.0, 0.72, 0.0],
    fovDeg: 38.5,
  },
};
