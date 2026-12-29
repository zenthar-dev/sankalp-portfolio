"""Render Phase 1 static Sakura Shrine preview images."""

import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "src"))

from sakura.scene import render_static_previews  # noqa: E402


def main() -> None:
    out_dir = ROOT / "output" / "previews"
    paths = render_static_previews(out_dir)
    for key, p in paths.items():
        print(f"{key}: {p}")


if __name__ == "__main__":
    main()
