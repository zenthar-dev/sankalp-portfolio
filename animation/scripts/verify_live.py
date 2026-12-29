"""Headless verification for sakura_live: benchmark FPS, render 7-stage sheet & animated WebP."""

import sys
import time
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "src"))

from sakura_live.compositor import SakuraLiveEngine  # noqa: E402
from sakura_live.config import PREVIEW_OUT_DIR, TIME_STAGES  # noqa: E402


def main() -> None:
    PREVIEW_OUT_DIR.mkdir(parents=True, exist_ok=True)
    engine = SakuraLiveEngine()

    # 1. Benchmark pure render speed
    n_bench = 24
    t0 = time.perf_counter()
    for _ in range(n_bench):
        engine.step(1.0 / 30.0)
        _ = engine.render_rgb()
    elapsed = time.perf_counter() - t0
    print(f"Benchmark: {n_bench} frames (960x540) in {elapsed:.2f}s -> {n_bench / elapsed:.2f} FPS")

    # 2. Save 7-stage continuous lighting contact sheet
    pw, ph = 480, 270
    label_h = 22
    sheet = Image.new("RGB", (pw * 2, 4 * (ph + label_h)), (10, 10, 18))
    draw = ImageDraw.Draw(sheet)
    for idx, (name, phase) in enumerate(TIME_STAGES):
        engine.time.set_phase(phase)
        engine.time.sim_time = idx * 3.2
        rgb = engine.render_rgb()
        tile = Image.fromarray(rgb).resize((pw, ph), resample=Image.Resampling.NEAREST)
        x0 = (idx % 2) * pw
        y0 = (idx // 2) * (ph + label_h)
        sheet.paste(tile, (x0, y0 + label_h))
        draw.text((x0 + 8, y0 + 5), f"{idx + 1}. {name} (phase={phase:.2f})", fill=(244, 232, 248))
    sheet_path = PREVIEW_OUT_DIR / "live_7stages_sheet.png"
    sheet.save(sheet_path)
    print(f"7-stage sheet: {sheet_path} ({sheet_path.stat().st_size / 1024:.1f} KB)")

    # 3. Export lightweight animated WebP demonstrating full 7-stage cycle + all 4 live systems
    engine.time.reset()
    engine.time.cycle_duration_s = 12.0  # compressed preview speed
    engine.time.set_phase(0.0)
    frames: list[Image.Image] = []
    fps = 6
    dur_s = 12.0
    for i in range(int(fps * dur_s)):
        rgb = engine.render_rgb()
        frames.append(Image.fromarray(rgb).resize((640, 360), resample=Image.Resampling.NEAREST))
        engine.step(1.0 / fps)
    webp_path = PREVIEW_OUT_DIR / "live_cycle_preview.webp"
    frames[0].save(
        webp_path, format="WEBP", save_all=True, append_images=frames[1:],
        duration=int(1000 / fps), loop=0, quality=80,
    )
    print(f"Animated preview: {webp_path} ({webp_path.stat().st_size / (1024 * 1024):.2f} MB)")


if __name__ == "__main__":
    main()
