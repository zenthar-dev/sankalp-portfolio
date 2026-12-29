"""Launch the interactive Pygame-CE Sakura Shrine live preview (Developer Mode)."""

import argparse
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "src"))

from sakura_live.dev_preview import run_dev_preview  # noqa: E402


def main() -> None:
    parser = argparse.ArgumentParser(description="Launch Zenthar Sakura Shrine live preview")
    parser.add_argument("--width", type=int, default=1280)
    parser.add_argument("--height", type=int, default=720)
    args = parser.parse_args()
    run_dev_preview(window_w=args.width, window_h=args.height)


if __name__ == "__main__":
    main()
