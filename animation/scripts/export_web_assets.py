"""Export web-ready Sakura Shrine background assets from sakura_live for Next.js public/media/.

Produces:
  - public/media/sakura-shrine-poster.png  (960x540 Pink Twilight static fallback / reduced-motion)
  - public/media/sakura-shrine-cycle.webp  (seamless 7-stage cycle + Sakura Spirit easter egg at Night)

Uses Pillow/NumPy directly (no FFmpeg required). When FFmpeg is installed later, swap to
export_video_ffmpeg() for smaller 30 FPS VP9 WebM / H.264 MP4 assets.
"""

from pathlib import Path
import sys
import time
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
REPO_ROOT = ROOT.parent
sys.path.insert(0, str(ROOT / "src"))

from sakura_live.compositor import SakuraLiveEngine  # noqa: E402

MEDIA_DIR = REPO_ROOT / "public" / "media"


def main() -> None:
    MEDIA_DIR.mkdir(parents=True, exist_ok=True)
    eng = SakuraLiveEngine()

    # 1. Static poster fallback (960x540 Pink Twilight, crisp original composition)
    eng.time.set_phase(0.50)
    eng.spirit.reset()
    eng.step(0.0)
    poster_rgb = eng.render_rgb().copy()
    poster_path = MEDIA_DIR / "sakura-shrine-poster.png"
    Image.fromarray(poster_rgb).save(poster_path, format="PNG", optimize=True)
    print(f"Saved poster: {poster_path} ({poster_path.stat().st_size / 1024:.1f} KB)")

    # 2. Animated full-cycle WebP (7 stages + Night Sakura Spirit easter egg)
    # 72 frames @ 4 fps = 18s full visual loop (or 6 fps = 12s -> smooth clouds/water/petals/lighting)
    # Use 640x360 scaled nearest-neighbor (CSS scales up crisply with image-rendering: pixelated!)
    eng = SakuraLiveEngine()
    eng.time.set_phase(0.0)
    eng.time.cycle_duration_s = 16.0
    eng.time.paused = False
    eng.spirit.duration_s = 3.2   # scaled proportionally to 16s preview loop so Night shows full transformation
    eng.spirit.auto_enabled = True

    fps = 6
    dur_s = 16.0
    total_frames = int(round(fps * dur_s))
    out_w, out_h = 640, 360

    frames: list[Image.Image] = []
    t0 = time.perf_counter()
    for _ in range(total_frames):
        rgb = eng.render_rgb()
        frames.append(Image.fromarray(rgb).resize((out_w, out_h), resample=Image.Resampling.NEAREST))
        eng.step(1.0 / fps)
    elapsed = time.perf_counter() - t0

    webp_path = MEDIA_DIR / "sakura-shrine-cycle.webp"
    frames[0].save(
        webp_path,
        format="WEBP",
        save_all=True,
        append_images=frames[1:],
        duration=int(round(1000.0 / fps)),
        loop=0,
        lossless=False,
        quality=68,
        method=4,
    )
    size_mb = webp_path.stat().st_size / (1024 * 1024)
    print(f"Saved cycle WebP: {webp_path} ({total_frames} frames @ {fps} fps, {out_w}x{out_h}, {size_mb:.2f} MB, rendered in {elapsed:.2f}s)")


if __name__ == "__main__":
    main()
