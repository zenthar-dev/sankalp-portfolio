// Data-driven timeline for the base intro scene (Section 6).
// Every time-varying constant lives here so no magic numbers leak into other modules.

// ASSUMPTION: Default Section 4.1 wheelbase (4.2 m) and Section 6 truck speed (19 m/s)
// yield rearAxleHit = 3.2 + 4.2 / 19 ~= 3.421 s.
export const VEHICLE_SPEED_MPS = 19;
export const VEHICLE_WHEELBASE_M = 4.2;

const FRONT_AXLE_HIT = 3.2;

export const TIMELINE = {
  duration: 7.5,
  vehicle: {
    speed: VEHICLE_SPEED_MPS,
    wheelbase: VEHICLE_WHEELBASE_M,
  },
  phases: [
    // ASSUMPTION: Default phase boundaries from Section 6 of the brief.
    { name: 'black', start: 0.0, end: 2.0 },
    { name: 'entry', start: 2.0, end: 3.2 },
    { name: 'bump', start: 3.2, end: 4.3 },
    { name: 'exit', start: 4.3, end: 5.2 },
    { name: 'pushIn', start: 5.2, end: 6.7 },
    { name: 'hold', start: 6.7, end: 7.5 },
  ],
  events: {
    headlightGlow: 1.6,
    frontAxleHit: FRONT_AXLE_HIT,
    // Derived strictly from speed and wheelbase — never hard-coded.
    rearAxleHit: FRONT_AXLE_HIT + VEHICLE_WHEELBASE_M / VEHICLE_SPEED_MPS,
    // Hero parcel releases right at rear axle kick (3.45 s) and lands first at 4.25 s
    // so all 2-3 bounces complete inside Shot L before L->C push-in at 5.20 s.
    parcelRelease: 3.45,
    parcelLand: 4.25,
    truckLeavesFrame: 5.0,
  },
};

const EPSILON = 1e-9;

/**
 * Validate that phases are contiguous, ordered, span [0, duration], and events
 * fall within the timeline duration. Returns an array of problem descriptions
 * (empty array means valid).
 */
export function validateTimeline(timeline = TIMELINE) {
  const problems = [];

  if (!timeline || typeof timeline !== 'object') {
    problems.push('Timeline must be an object.');
    return problems;
  }

  if (!Number.isFinite(timeline.duration) || timeline.duration <= 0) {
    problems.push('Timeline duration must be a positive finite number.');
  }

  if (!Array.isArray(timeline.phases) || timeline.phases.length === 0) {
    problems.push('Timeline must contain at least one phase.');
  } else {
    const seenPhases = new Set();
    let expectedStart = 0;

    for (let i = 0; i < timeline.phases.length; i++) {
      const phase = timeline.phases[i];
      if (!phase || typeof phase.name !== 'string' || phase.name.length === 0) {
        problems.push(`Phase at index ${i} must have a non-empty name.`);
        continue;
      }

      if (seenPhases.has(phase.name)) {
        problems.push(`Duplicate phase name "${phase.name}".`);
      }
      seenPhases.add(phase.name);

      if (!Number.isFinite(phase.start) || !Number.isFinite(phase.end)) {
        problems.push(`Phase "${phase.name}" has non-finite start/end.`);
        continue;
      }

      if (phase.end <= phase.start) {
        problems.push(`Phase "${phase.name}" end (${phase.end}) must be > start (${phase.start}).`);
      }

      if (Math.abs(phase.start - expectedStart) > EPSILON) {
        problems.push(
          `Phase "${phase.name}" starts at ${phase.start}, expected ${expectedStart}.`,
        );
      }

      expectedStart = phase.end;
    }

    if (
      Number.isFinite(timeline.duration) &&
      Math.abs(expectedStart - timeline.duration) > EPSILON
    ) {
      problems.push(
        `Phases end at ${expectedStart}, expected timeline duration ${timeline.duration}.`,
      );
    }
  }

  if (!timeline.events || typeof timeline.events !== 'object') {
    problems.push('Timeline events must be an object.');
  } else if (Number.isFinite(timeline.duration)) {
    for (const [name, time] of Object.entries(timeline.events)) {
      if (!Number.isFinite(time) || time < 0 || time > timeline.duration + EPSILON) {
        problems.push(`Event "${name}" (${time}) is outside [0, ${timeline.duration}].`);
      }
    }

    if (
      timeline.vehicle &&
      Number.isFinite(timeline.vehicle.speed) &&
      timeline.vehicle.speed > 0 &&
      Number.isFinite(timeline.vehicle.wheelbase) &&
      Number.isFinite(timeline.events.frontAxleHit) &&
      Number.isFinite(timeline.events.rearAxleHit)
    ) {
      const expectedRear =
        timeline.events.frontAxleHit + timeline.vehicle.wheelbase / timeline.vehicle.speed;
      if (Math.abs(timeline.events.rearAxleHit - expectedRear) > EPSILON) {
        problems.push(
          `Event "rearAxleHit" (${timeline.events.rearAxleHit}) does not match derived value (${expectedRear}).`,
        );
      }
    }
  }

  return problems;
}

/**
 * Look up the active phase at time `t` and write the result into preallocated `out`
 * so callers never allocate objects inside the per-frame loop.
 */
export function phaseAt(t, timeline = TIMELINE, out = { name: '', start: 0, end: 0, progress: 0, time: 0 }) {
  const duration = timeline.duration;
  const clamped = t <= 0 ? 0 : t >= duration ? duration : t;
  const phases = timeline.phases;
  const lastIdx = phases.length - 1;

  let matched = phases[lastIdx];
  for (let i = 0; i < phases.length; i++) {
    const phase = phases[i];
    if (clamped >= phase.start && (clamped < phase.end || i === lastIdx)) {
      matched = phase;
      break;
    }
  }

  const span = matched.end - matched.start;
  let progress = span > 0 ? (clamped - matched.start) / span : 1;
  if (progress < 0) progress = 0;
  if (progress > 1) progress = 1;

  out.name = matched.name;
  out.start = matched.start;
  out.end = matched.end;
  out.progress = progress;
  out.time = clamped;

  return out;
}
