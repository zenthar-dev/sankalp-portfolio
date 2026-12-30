# Assumptions Log (`intro-engine`)

Every `ASSUMPTION:` made during implementation is recorded here by milestone.

---

## Milestone M1 — Foundation

1. **Timeline defaults (`src/timeline/timeline.js`):**
   - `VEHICLE_SPEED_MPS = 19` and `VEHICLE_WHEELBASE_M = 4.2` use the defaults from Sections 4.1 and 6, yielding derived `rearAxleHit = 3.2 + 4.2 / 19 ~= 3.421 s`.
   - Phase boundaries (`black` 0–2.0, `entry` 2.0–3.2, `bump` 3.2–4.3, `exit` 4.3–5.2, `pushIn` 5.2–6.7, `hold` 6.7–7.5) and event timestamps (`headlightGlow: 1.6`, `frontAxleHit: 3.2`, `parcelRelease: 3.45`, `parcelLand: 4.25`, `truckLeavesFrame: 5.0`) use the Section 6 table defaults.

2. **Resolution scaler thresholds (`src/perf/scaler.js`):**
   - EMA smoothing factor `emaAlpha = 0.1` (~19-frame window) smooths transient jitter without hiding sustained frame slowdowns.
   - Upscale recovery requires smoothed average `<= 1.05 * expectedIntervalMs` so scale does not oscillate near the `1.25x` downscale trigger.
   - Frame intervals `> 100 ms` (matching `Clock`'s `MAX_FRAME_SECONDS = 0.1`) are ignored so tab switches or debugger pauses do not cause spurious downscaling.

3. **Performance HUD stats (`src/perf/hud.js`):**
   - `PerfStats` waits `15` initial samples before incrementing `droppedFrames` so display refresh-rate estimation settles first.
   - Frame intervals `> 100 ms` are clamped to `100 ms` in the ring buffer.

4. **M1 sweep speed (`src/main.js`):**
   - Temporary M1 white vertical bar sweeps at `0.45` screen widths per second (`~2.22 s` per pass) across `#000000` using `#F2F2F2` (`WHITE` palette token) and `3 px` bar width to verify fixed-step simulation + `alpha` interpolation smoothness.

---

## Milestone M2 — Math and First 3D

1. **Portrait FOV ceiling (`src/camera/camera.js`):**
   - `adaptFovForAspect` clamps widened portrait vertical FOV to `78 deg` so extreme narrow viewports do not cause excessive wide-angle distortion.

2. **Inverted-hull outline thickness (`src/render/outline.js`, `src/render/shaders.js`):**
   - Default outline width `DEFAULT_OUTLINE_PX = 2.5` scales linearly with `uViewport.y / 1080.0` in clip space (`#111111` `INK` palette token).
   - Sharp-edged meshes compute position-averaged smooth normals (`computeAveragedNormals`) at init time so inverted-hull outlines extrude seamlessly without splitting at corners.

3. **Cel shading & rim light (`src/render/shaders.js`):**
   - Key light (`normalize([0.55, 0.8, 0.45])`) drives 3 discrete bands (`WHITE` >= `0.60`, `LIGHT` >= `0.25`, `MID` < `0.25`).
   - White rim highlight snaps cleanly (`step(0.42, pow(1 - N·V, 2.5) * smoothstep(0.15, -0.25, N·L))`) on silhouette edges facing away from the key light.

4. **M2 cube demo parameters (`src/main.js`):**
   - Cube dimension `1.4 m`, camera at `(0, 0.9, 4.2)` with `38 deg` vertical FOV, and constant angular velocities (`0.85 rad/s` Y, `0.42 rad/s` X) so all 3 bands, rim edge, and outlines remain observable.

---

## Milestone M3 — Road and Truck Blockout

1. **Shot A downstream 3/4 framing (`src/timeline/shots.js`):**
   - `SHOTS.A` sets eye at `(9.5, 1.5, 18.0)` looking at `(0.0, 1.4, 0.0)` with `42 deg` vertical FOV (adjusted per developer feedback to ~0.5x wider view vs initial `9 m` test: frames ~50 m of road while keeping low roadside 3/4 perspective).

2. **Road size & headlight pool fade (`src/geo/road.js`, `src/render/shaders.js`):**
   - Road plane spans `120 m x 14 m` (`y = 0`). The shader fades out by longitudinal/transverse distance from the cab nose (`+17.5 m` ahead, `-9.5 m` behind) to pure `#000000` so no plane border is visible, plus twin headlight reflection streaks and a dashed center divider inside the lit pool.
   - Headlights fade in over `0.4 s` (`1.6 s` to `2.0 s`, matching `headlightGlow` → `entry`).

3. **Truck blockout proportions (`src/geo/truck.js`):**
   - Uses Section 4.1 defaults: `8.0 m` total length (`x in [-6.4, +1.6]` relative to front axle), `2.4 m` wide, `0.5 m` wheel radius, `4.2 m` wheelbase with tandem rear pair (`±0.6 m` around `-4.2 m`), `2.8 m` cab-over height, `4.8 m` open bed at `1.3 m` height, heavy front bumper, rounded headlights, and `LIGHT` inner wheel hub markers so dark tires spin visibly against `#000000`.

---

## Truck Structure & Animation Rebuild

1. **Structural bounds vs exterior appendages (`src/geo/truck-spec.js`, `src/geo/truck.js`):**
   - `8.0 × 2.45 × 3.0 m` bounds apply to `chassis + cab + bed + wheels` (`structuralBounds`), while side mirrors (`z = ±1.45 m`) and stacked upper parcels (`y <= 3.40 m`) project cleanly beyond that envelope.
   - `parcelSize` uses `0.9 × 0.7 × 0.8 m` for readability at camera distance.
   - Dual rear wheels sit at `z = ±0.695 m` (inner) and `±1.075 m` (outer) with `0.08 m` gap so outer wheel faces stay flush with `±1.225 m` body width.

2. **Speed bump takeoff & tire compliance (`src/sim/truck-config.js`, `src/sim/vehicle.js`):**
   - Centered cosine bump `h(x) = bumpHeightScale * (H/2) * (1 - cos(2π u / W))` over `x ∈ [-W/2, +W/2]` (`H = 0.12 m`, `W = 1.0 m`, `bumpHeightScale = 2.0`).
   - Because pure unattenuated kinematic `dh/dt` at `19 m/s` reaches `~14.3 m/s` on a `1.0 m` ramp, `upslopeLiftGain = 0.14` models tire/suspension compliance keeping the wheel seated up to the crest (`x = 0`) before triggering ballistic takeoff (`predY > groundY`) immediately on the downslope (`x > 0`), yielding a `~0.40 m` readable wheel hop and clean landing settling inside `< 1 cm` within `0.8 s`.
   - `reboundBoost = 1.35` scales active bump excitation (`u > 0 && udot > 0`) rather than free-decay damping so `ζ = 0.45` settling behavior stays intact.

3. **Hero parcel ballistics & resting pose (`src/sim/parcel-physics.js`):**
   - Solves `v = (target - p0 - 0.5 * g * T²) / T` at `parcelRelease` (`3.45 s`) using trapezoidal second-order integration under gravity so discrete `240 Hz` integration hits `target = (0, 0.35, 0)` within `< 1 mm` at `parcelLand` (`4.25 s`).
   - Ground restitution `0.35` with minimum bounce cutoff `0.45 m/s` produces 2–3 visible bounces before slerping to a seeded upright rest pose and sleeping well before `7.5 s`.

4. **Shot A wide left-to-right framing & debug shots (`src/timeline/shots.js`, `src/camera/director.js`):**
   - Default playback stays strictly on steady `SHOTS.A` (`[9.5, 1.5, 18.0]`, `fovDeg: 42`, zero zoom-in) so the rebuilt truck is cleanly visible crossing left-to-right across the full road span (`~50 m`). `?cam=B`, `?cam=C`, `?cam=free`, and `?turntable` remain available as explicit debug views.
   - Procedural `Z1–Z8` Canvas 2D art is packed into a single `2048×2048` mipmapped WebGL2 texture atlas with `4×` anisotropic filtering when supported; `V` coordinates flip (`1 - v`) at UV generation time for default `UNPACK_FLIP_Y_WEBGL = false`.

5. **Performance HUD telemetry (`src/perf/hud.js`):**
   - Added an optional `drawCalls = null` parameter on `PerfHud.render()` so `?hud` reports draw-call count alongside CPU frame timing without affecting default test metrics.
