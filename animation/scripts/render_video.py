"""Export final WebM (VP9) and MP4 (H.264) videos via FFmpeg streaming pipe."""

import argparse
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "src"))

from sakura.export impor t export_video_ffmpeg  # noqa: E402


def main() -> None:
    parser = argparse.ArgumentParser(description="Render Sakura Shrine WebM/MP4 via FFmpeg")
    parser.add_argument("--mode", choices=["cinematic", "ambient"], default="cinematic")
    parser.add_argument("--fps", type=int, default=30)
    parser.add_argument("--scale", type=int, default=2, help="Nearest-neighbor upscale factor")
    parser.add_argument("--crop-16-9", action="store_true")
    args = parser.parse_args()

    out_dir = ROOT / "output" / "video"
    paths = export_video_ffmpeg(
        out_dir=out_dir,
        mode=args.mode,
        fps=args.fps,
        scale=args.scale,
        crop_16_9=args.crop_16_9,
    )
    for k, p in paths.items():
        print(f"{k}: {p}")


if __name__ == "__main__":
    main()
