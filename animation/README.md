# Sakura Shrine — Python Pixel-Art Animation Pipeline

Independent Python pipeline generating the retro 16-bit animated Sakura Shrine environment for Zenthar.

## Setup

```bash
python3 -m venv .venv
.venv/bin/pip install -r requirements.txt
```

## Render Commands

```bash
# Static previews (21:9 native, 3x nearest-neighbor upscale, 16:9 safe crop)
.venv/bin/python scripts/render_static.py

# Animated WebP/GIF previews (cinematic sunset->night + ambient loop) & 5-stage contact sheet
.venv/bin/python scripts/render_preview.py

# Final WebM (VP9) + MP4 (H.264) streaming export (requires `ffmpeg` in PATH)
.venv/bin/python scripts/render_video.py --mode cinematic --fps 30 --scale 2
.venv/bin/python scripts/render_video.py --mode ambient --fps 30 --scale 2
```

Outputs are written to `animation/output/previews/` and `animation/output/video/`.
