// Fixed-timestep clock with render interpolation.
//
// WHY: the simulation (truck, suspension, parcel) must behave identically on a 60 Hz
// phone and a 144 Hz monitor. So physics always advances in fixed 1/240 s steps, and the
// renderer blends between the last two simulated states using `alpha`. Motion is then
// smooth at ANY refresh rate and the parcel lands in the same place every time.

export const SIM_HZ = 240;
export const SIM_STEP = 1 / SIM_HZ;

// After a long stall (tab switch, debugger) we never try to "catch up" the whole gap.
const MAX_FRAME_SECONDS = 0.1;
const MAX_STEPS_PER_FRAME = Math.ceil(MAX_FRAME_SECONDS / SIM_STEP); // 24

export class Clock {
  constructor() {
    this.elapsed = 0; // simulated seconds; only ever advances in whole steps
    this._accumulator = 0;
    this._lastMs = null;
  }

  // Call once per animation frame with the rAF timestamp (milliseconds).
  // `step(dt, elapsed)` is called zero or more times with the fixed dt.
  // Returns alpha in [0, 1): how far we are between the last two simulated states.
  advance(nowMs, step) {
    if (this._lastMs === null) {
      this._lastMs = nowMs;
      return 0;
    }

    let frameSeconds = (nowMs - this._lastMs) / 1000;
    this._lastMs = nowMs;
    if (frameSeconds < 0) frameSeconds = 0;
    if (frameSeconds > MAX_FRAME_SECONDS) frameSeconds = MAX_FRAME_SECONDS;

    this._accumulator += frameSeconds;

    let steps = 0;
    while (this._accumulator >= SIM_STEP && steps < MAX_STEPS_PER_FRAME) {
      step(SIM_STEP, this.elapsed);
      this.elapsed += SIM_STEP;
      this._accumulator -= SIM_STEP;
      steps++;
    }
    // Safety valve: if we hit the step cap, discard the backlog instead of spiralling.
    if (steps === MAX_STEPS_PER_FRAME) this._accumulator = 0;

    return this._accumulator / SIM_STEP;
  }

  // Time to use for rendering and the timeline: simulated time plus the fractional part.
  renderTime(alpha) {
    return this.elapsed + alpha * SIM_STEP;
  }

  // Call when the tab becomes visible again so the first frame does not see a huge gap.
  resync() {
    this._lastMs = null;
  }
}
