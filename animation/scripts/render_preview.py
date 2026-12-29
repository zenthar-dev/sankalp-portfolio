"""Render animated previews (WebP + GIF) and the 5-stage lighting contact sheet."""

import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "src"))

from sakura.export import export_animated_preview  # noqa: E402
from sakura.scene import render_lighting_stage_sheet, render_static_previews  # noqa: E402


def main() -> None:
    out_dir = ROOT / "output" / "previews"
    static_paths = render_static_previews(out_dir)
    for k, p in static_paths.items():
        print(f"static_{k}: {p}")

    sheet = render_lighting_stage_sheet(out_dir)
    print(f"stages_sheet: {sheet}")

    cin = export_animated_preview(out_dir, mode="cinematic", fps=12, duration_s=8.0)
    print(f"cinematic_preview: {cin}")

    amb = export_animated_preview(out_dir, mode="ambient", fps=12, duration_s=6.0)
    print(f"ambient_preview: {amb}")


if __name__ == "__main__":
    main()
