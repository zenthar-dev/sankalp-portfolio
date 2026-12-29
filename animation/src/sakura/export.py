"""Preview (GIF/WebP/PNG) and streaming FFmpeg (WebM VP9 / MP4 H.264) export pipeline."""

from pathlib import Path
import shutil
import subprocess
import time
from PIL import Image

from .config import (
    AMBIENT_LOOP_S,
    CINEMATIC_DURATION_S,
    FPS,
    MASTER_HEIGHT,
    MASTER_WIDTH,
    PREVIEW_DURATION_S,
    PREVIEW_FPS,
    SAFE_16_9_X0,
    SAFE_16_9_X1,
)
from .scene import SakuraShrineRenderer


def export_animated_preview(
    out_dir: Path,
    mode: str = "cinematic",
    fps: int = PREVIEW_FPS,
    duration_s: float = PREVIEW_DURATION_S,
    crop_16_9: bool = False,
) -> dict[str, object]:
    """Export lightweight animated WebP + GIF previews without requiring FFmpeg."""
    out_dir.mkdir(parents=True, exist_ok=True)
    renderer = SakuraShrineRenderer()
    total_frames = max(2, int(round(fps * duration_s)))
    loop_period = duration_s if mode == "ambient" else None

    frames: list[Image.Image] = []
    t0 = time.perf_counter()
    for i in range(total_frames):
        frac = i / max(1, total_frames - 1) if mode == "cinematic" else i / total_frames
        t = (i / fps)
        lighting_p = frac if mode == "cinematic" else 0.72  # Ambient defaults to luminous early night
        frame = renderer.render_frame(t=t, lighting_progress=lighting_p, loop_period=loop_period)
        if crop_16_9:
            frame = frame.crop((SAFE_16_9_X0, 0, SAFE_16_9_X1, MASTER_HEIGHT))
        frames.append(frame)
    elapsed = time.perf_counter() - t0

    duration_ms = max(20, int(round(1000.0 / fps)))
    webp_path = out_dir / f"sakura_shrine_{mode}_preview.webp"
    frames[0].save(
        webp_path,
        format="WEBP",
        save_all=True,
        append_images=frames[1:],
        duration=duration_ms,
        loop=0,
        lossless=False,
        quality=82,
    )

    gif_path = out_dir / f"sakura_shrine_{mode}_preview.gif"
    gif_frames = [f.quantize(colors=128, method=Image.Quantize.FASTOCTREE) for f in frames]
    gif_frames[0].save(
        gif_path,
        format="GIF",
        save_all=True,
        append_images=gif_frames[1:],
        duration=duration_ms,
        loop=0,
        optimize=False,
    )

    return {
        "webp": webp_path,
        "gif": gif_path,
        "frames": total_frames,
        "render_seconds": round(elapsed, 2),
        "fps_achieved": round(total_frames / max(1e-6, elapsed), 2),
    }


def export_video_ffmpeg(
    out_dir: Path,
    mode: str = "cinematic",
    fps: int = FPS,
    scale: int = 2,
    crop_16_9: bool = False,
) -> dict[str, Path]:
    """Stream raw RGB24 frames directly into FFmpeg for WebM (VP9) + MP4 (H.264) output."""
    ffmpeg = shutil.which("ffmpeg")
    if not ffmpeg:
        raise RuntimeError(
            "ffmpeg is not installed or not in PATH. Install with `brew install ffmpeg` to render WebM/MP4 exports."
        )

    out_dir.mkdir(parents=True, exist_ok=True)
    duration_s = AMBIENT_LOOP_S if mode == "ambient" else CINEMATIC_DURATION_S
    total_frames = int(round(duration_s * fps))
    loop_period = duration_s if mode == "ambient" else None
    src_w = (SAFE_16_9_X1 - SAFE_16_9_X0) if crop_16_9 else MASTER_WIDTH
    out_w, out_h = src_w * scale, MASTER_HEIGHT * scale

    renderer = SakuraShrineRenderer()
    mp4_path = out_dir / f"sakura_shrine_{mode}_{out_w}x{out_h}.mp4"
    webm_path = out_dir / f"sakura_shrine_{mode}_{out_w}x{out_h}.webm"

    def _stream(cmd: list[str]) -> None:
        proc = subprocess.Popen(cmd, stdin=subprocess.PIPE)
        assert proc.stdin is not None
        try:
            for i in range(total_frames):
                t = i / fps
                lighting_p = (i / max(1, total_frames - 1)) if mode == "cinematic" else 0.72
                frame = renderer.render_frame(t=t, lighting_progress=lighting_p, loop_period=loop_period)
                if crop_16_9:
                    frame = frame.crop((SAFE_16_9_X0, 0, SAFE_16_9_X1, MASTER_HEIGHT))
                if scale != 1:
                    frame = frame.resize((out_w, out_h), resample=Image.Resampling.NEAREST)
                proc.stdin.write(frame.tobytes())
        finally:
            proc.stdin.close()
        if proc.wait() != 0:
            raise RuntimeError(f"FFmpeg exited with code {proc.returncode}")

    _stream([
        ffmpeg, "-y", "-f", "rawvideo", "-pix_fmt", "rgb24",
        "-s", f"{out_w}x{out_h}", "-r", str(fps), "-i", "-",
        "-c:v", "libx264", "-pix_fmt", "yuv420p", "-crf", "20", "-movflags", "+faststart",
        str(mp4_path),
    ])
    _stream([
        ffmpeg, "-y", "-f", "rawvideo", "-pix_fmt", "rgb24",
        "-s", f"{out_w}x{out_h}", "-r", str(fps), "-i", "-",
        "-c:v", "libvpx-vp9", "-pix_fmt", "yuv420p", "-b:v", "0", "-crf", "28",
        str(webm_path),
    ])

    return {"mp4": mp4_path, "webm": webm_path}
