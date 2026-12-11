# Intro Engine (Standalone Harness)

Hand-written WebGL2 intro engine built in plain ES modules with zero runtime dependencies and zero external assets.

> **Current Status:** Rebuilt Rigid 6-Wheeler Truck, Procedural Truck Art (`Z1–Z8`), Fixed-Step 240 Hz Suspension & Hero Parcel Physics

---

## Running Locally

Serve the `intro-engine/` directory over HTTP so ES module imports work (do not open `index.html` over `file://`):

```bash
cd intro-engine
python3 -m http.server 8000
```

### Debug & Inspection URLs

- `http://localhost:8000` — Wide Shot A left-to-right truck pass with headlights, fixed `240 Hz` suspension/bump physics, dust/exhaust particles, and hero parcel drop (no camera zoom).
- `http://localhost:8000/?hud` — Show performance HUD (`H` key toggles anytime): Hz, avg/p95/p99 frame intervals, CPU ms, drops, scale, DPR, size, draw calls, timeline phase.
- `http://localhost:8000/?t=3.6` — Freeze timeline at `t` seconds; `[` and `]` step `-1/60 s` and `+1/60 s`.
- `http://localhost:8000/?cam=A|B|C|free` — Force Shot `A`, `B`, `C`, or interactive drag-orbit + wheel-zoom (`free`).
- `http://localhost:8000/?turntable` — Static truck at world origin with orbiting camera (`?turntable=front|side|rear|3q|top` snaps to specific views).
- `http://localhost:8000/?wire` — Toggle wireframe view (`W` key toggles anytime).
- `http://localhost:8000/?parts=cab,bed,wheels,cargo,art` — Render only the selected groups.
- `http://localhost:8000/?art` — Display flat Canvas 2D `Z1–Z8` truck-art textures + combined `2048×2048` atlas.

---

## Running Automated Tests & Syntax Checks

```bash
cd intro-engine
npm test
```

Syntax check all `.js` and `.mjs` files:

```bash
find src tests -type f \( -name '*.js' -o -name '*.mjs' \) -exec node --check {} +
```
