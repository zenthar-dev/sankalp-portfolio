"""Cached 16-bit Sakura Shrine frame renderer & static/stage preview exports."""

from pathlib import Path
from PIL import Image, ImageDraw

from .characters import draw_visitors
from .config import MASTER_HEIGHT, MASTER_WIDTH, SAFE_16_9_X0, SAFE_16_9_X1, UPSCALE_FACTOR
from .environment import EnvironmentCache, apply_animated_water_reflection, render_sky_and_backdrop
from .lighting import evaluate_lighting
from .particles import SakuraParticleSystem
from .shrine import (
    ShrineCache,
    draw_background_structures,
    draw_koi_and_ripples,
    draw_lanterns_and_foreground,
    draw_stone_staircase_cached,
)
from .trees import TreeCache, draw_foreground_sakura_trees, draw_midground_sakura
from .wind import sample_wind


class SakuraShrineRenderer:
    """Reusable cached renderer generating deterministic frames at any time t & lighting stage."""

    def __init__(self) -> None:
        self.env = EnvironmentCache()
        self.shrine = ShrineCache()
        self.trees = TreeCache()
        self.particles = SakuraParticleSystem()

    def render_frame(
        self,
        t: float,
        lighting_progress: float = 0.25,
        loop_period: float | None = None,
    ) -> Image.Image:
        """Render one 840x360 RGB frame for timestamp t and lighting progress [0.0..1.0]."""
        lighting = evaluate_lighting(lighting_progress)
        wind = sample_wind(t, loop_period=loop_period)

        img = render_sky_and_backdrop(self.env, lighting, t, loop_period=loop_period)
        draw_background_structures(img, self.shrine, lighting)
        draw_midground_sakura(img, self.trees, lighting, t, wind.sway)

        # Far drifting petals before reflection for atmospheric depth
        self.particles.draw_air_layer(
            ImageDraw.Draw(img), t, wind.vx, (0,), lighting.lantern_glow, lighting.sakura_tint
        )

        # Animated pond reflection mirroring sky, sun/moon, city, pagoda, bridge & midground sakura
        img = apply_animated_water_reflection(img, self.env, lighting, t, loop_period=loop_period)

        draw_stone_staircase_cached(img, self.shrine, lighting)

        wdraw = ImageDraw.Draw(img)
        draw_koi_and_ripples(wdraw, t, lighting, loop_period=loop_period)
        self.particles.draw_water_petals(wdraw, t, lighting.sakura_tint)

        draw_lanterns_and_foreground(img, self.shrine, lighting, t, wind.sway)
        draw_foreground_sakura_trees(img, self.trees, lighting, t, wind.sway)

        fdraw = ImageDraw.Draw(img)
        draw_visitors(fdraw, t, wind.sway, lighting)
        self.particles.draw_air_layer(
            fdraw, t, wind.vx, (1, 2), lighting.lantern_glow, lighting.sakura_tint
        )
        return img


def compose_static_scene(lighting_progress: float = 0.25) -> Image.Image:
    """Render a single static frame (defaults to Stage 2 Pink Twilight / Reference B palette)."""
    return SakuraShrineRenderer().render_frame(t=0.0, lighting_progress=lighting_progress)


def render_static_previews(out_dir: Path) -> dict[str, Path]:
    """Render native 21:9, 3x nearest-neighbor upscale, and 16:9 safe-area crop."""
    out_dir.mkdir(parents=True, exist_ok=True)
    master = compose_static_scene(lighting_progress=0.25)

    native_path = out_dir / "sakura_shrine_static_840x360.png"
    master.save(native_path, format="PNG")

    upscaled = master.resize(
        (MASTER_WIDTH * UPSCALE_FACTOR, MASTER_HEIGHT * UPSCALE_FACTOR),
        resample=Image.Resampling.NEAREST,
    )
    upscaled_path = out_dir / "sakura_shrine_static_2520x1080.png"
    upscaled.save(upscaled_path, format="PNG")

    safe_16_9 = master.crop((SAFE_16_9_X0, 0, SAFE_16_9_X1, MASTER_HEIGHT))
    safe_path = out_dir / "sakura_shrine_static_16x9_640x360.png"
    safe_16_9.save(safe_path, format="PNG")

    return {"native": native_path, "upscaled": upscaled_path, "safe_16_9": safe_path}


def render_lighting_stage_sheet(out_dir: Path) -> Path:
    """Render a 5-stage sunset-to-night contact sheet for visual verification."""
    out_dir.mkdir(parents=True, exist_ok=True)
    renderer = SakuraShrineRenderer()
    stages = [
        (0.00, "Stage 1: Golden Sunset"),
        (0.25, "Stage 2: Pink Twilight"),
        (0.50, "Stage 3: Blue Hour"),
        (0.75, "Stage 4: Early Night"),
        (1.00, "Stage 5: Night"),
    ]
    panel_w, panel_h = 420, 180
    label_h = 22
    sheet = Image.new("RGB", (panel_w, len(stages) * (panel_h + label_h)), (10, 12, 22))
    draw = ImageDraw.Draw(sheet)

    for idx, (prog, label) in enumerate(stages):
        frame = renderer.render_frame(t=idx * 2.5, lighting_progress=prog)
        thumb = frame.resize((panel_w, panel_h), resample=Image.Resampling.NEAREST)
        y0 = idx * (panel_h + label_h)
        sheet.paste(thumb, (0, y0 + label_h))
        draw.text((8, y0 + 5), f"{label}  (progress={prog:.2f})", fill=(238, 226, 214))

    path = out_dir / "sakura_shrine_5stages.png"
    sheet.save(path, format="PNG")
    return path
