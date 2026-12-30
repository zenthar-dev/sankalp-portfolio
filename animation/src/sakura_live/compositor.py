"""High-speed cached frame compositor targeting stable 60 FPS at 960x540."""

from dataclasses import dataclass
import numpy as np

from .assets import SceneAssets
from .character import CharacterLayer
from .easter_egg import SakuraSpiritController, SpiritState
from .config import (
    DEFAULT_CLOUD_SPEED,
    DEFAULT_PETAL_DENSITY,
    DEFAULT_WATER_STRENGTH,
    DEFAULT_WIND,
    INTERNAL_H,
    INTERNAL_W,
)
from .emissive import apply_lantern_emissive_u8
from .lighting import LightingState, evaluate_lighting
from .particles import PetalSystem
from .sky import SkySystem
from .time_controller import TimeController
from .water import WaterSystem
from .wind import sample_wind


@dataclass
class LiveControls:
    """Mutable developer-mode runtime parameters."""

    wind_intensity: float = DEFAULT_WIND
    petal_density: float = DEFAULT_PETAL_DENSITY
    water_strength: float = DEFAULT_WATER_STRENGTH
    cloud_speed: float = DEFAULT_CLOUD_SPEED
    enable_petals: bool = True
    enable_water: bool = True
    enable_clouds: bool = True
    enable_lighting: bool = True

    def reset(self) -> None:
        self.wind_intensity = DEFAULT_WIND
        self.petal_density = DEFAULT_PETAL_DENSITY
        self.water_strength = DEFAULT_WATER_STRENGTH
        self.cloud_speed = DEFAULT_CLOUD_SPEED
        self.enable_petals = True
        self.enable_water = True
        self.enable_clouds = True
        self.enable_lighting = True


class SakuraLiveEngine:
    """Coordinates TimeController, SkySystem, WaterSystem, PetalSystem & Emissive Lighting."""

    def __init__(self, assets: SceneAssets | None = None) -> None:
        self.assets = assets if assets is not None else SceneAssets()
        self.time = TimeController()
        self.controls = LiveControls()
        self.sky = SkySystem(self.assets)
        self.water = WaterSystem(self.assets)
        self.character = CharacterLayer(self.assets.mask_dir)
        self.spirit = SakuraSpiritController(self.character.anchor_x, self.character.anchor_y)
        self._spirit_state: SpiritState = self.spirit.evaluate(0.0)
        self.petals = PetalSystem(self.assets)

        # Preallocated uint8 working & cached base-plate buffers
        self._cached_base_u8 = self.assets.base_u8.copy()
        self._cached_phase = -9.0
        self._cached_light_flag: bool | None = None
        self._frame_u8 = np.empty((INTERNAL_H, INTERNAL_W, 3), dtype=np.uint8)

    def _ensure_tinted_base(self, lighting: LightingState) -> None:
        """Rebuild cached tinted static plate only when lighting shifts > 0.0015 (or toggled)."""
        light_on = self.controls.enable_lighting
        if (
            self._cached_light_flag == light_on
            and (not light_on or abs(lighting.phase - self._cached_phase) < 1e-6)
        ):
            return
        self._cached_light_flag = light_on
        self._cached_phase = lighting.phase

        if not light_on:
            np.copyto(self._cached_base_u8, self.assets.base_u8)
            return

        # Single fused weighted sum over pre-multiplied masks (4x faster than chained blends)
        env_t = np.array(lighting.env_tint, dtype=np.float32)
        mf_t = np.array(lighting.mtn_far_tint, dtype=np.float32)
        mm_t = np.array(lighting.mtn_mid_tint, dtype=np.float32)
        fp_t = np.array(lighting.foliage_tint, dtype=np.float32)
        tinted = (
            self.assets.base_env * env_t
            + self.assets.base_mf * mf_t
            + self.assets.base_mm * mm_t
            + self.assets.base_fp * fp_t
        )
        np.clip(tinted, 0, 255, out=tinted)
        self._cached_base_u8[:] = tinted.astype(np.uint8)

    def step(self, dt: float) -> None:
        self.time.advance(dt)
        if not self.time.paused:
            raw_dt = max(0.0, dt)
            scaled_dt = raw_dt * max(0.0, self.time.speed)
            # Spirit uses unscaled dt so its 9s timing is independent of cycle speed
            self._spirit_state = self.spirit.update(raw_dt, self.time.cycle_t, self.time.sim_time)
            if self.controls.enable_petals:
                wind = sample_wind(self.time.sim_time, self.controls.wind_intensity)
                self.petals.update(scaled_dt, wind, self.controls.petal_density, self.time.sim_time)
        else:
            self._spirit_state = self.spirit.evaluate(self.time.sim_time)

    def evaluate_at_time(self, t: float, period_s: float = 45.0) -> None:
        """Pure stateless evaluation of the entire scene at global time t in [0, period_s)."""
        t_mod = t % period_s
        self.time.cycle_duration_s = period_s
        self.time.cycle_t = t_mod / period_s
        self.time.sim_time = t_mod
        self._spirit_state = self.spirit.evaluate_at_time(t_mod)
        if self.controls.enable_petals:
            self.petals.evaluate_at_time(t_mod, period_s=period_s, density=self.controls.petal_density)

    def _ripple_pond_behind_skirt(self, sim_time: float) -> None:
        """Gently ripple reconstructed pond strip behind the woman ONLY while translucent."""
        if not self.controls.enable_water or self.controls.water_strength <= 0.01:
            return
        w_p = (2.0 * np.pi) * ((sim_time % 45.0) / 45.0)
        y0, y1, x0, x1 = 400, 449, 240, 286
        strip = self._frame_u8[y0:y1, x0:x1].copy()
        amp = 1.6 * self.controls.water_strength
        for y in range(y0, y1):
            shift = int(round(
                np.sin(y * 0.25 - w_p * 22.0) * amp
                + np.sin(y * 0.10 + w_p * 10.0) * (amp * 0.5)
            ))
            if shift != 0:
                self._frame_u8[y, x0:x1] = np.roll(strip[y - y0], shift, axis=0)

    def render_rgb(self) -> np.ndarray:
        """Render current 960x540 uint8 RGB frame into reusable buffer (stable 60 FPS target)."""
        lighting = evaluate_lighting(self.time.cycle_t)
        self._ensure_tinted_base(lighting)
        np.copyto(self._frame_u8, self._cached_base_u8)

        # 1. ROI sky gradient, disjoint sun/moon, stars & parallax drifting clouds
        self.sky.render_into_u8(
            self._frame_u8, lighting, self.time.sim_time, self.controls.cloud_speed,
            enable_clouds=self.controls.enable_clouds,
            enable_lighting=self.controls.enable_lighting,
        )

        # 2. Sparse-indexed lantern & pagoda window illumination + local warm spill
        apply_lantern_emissive_u8(
            self._frame_u8, self.assets, lighting, self.time.sim_time,
            enable_lighting=self.controls.enable_lighting,
        )

        # 3. Vectorized ROI water ripples, shimmer dashes, lantern columns & splash rings
        self.water.render_into_u8(
            self._frame_u8, lighting, self.time.sim_time, self.controls.water_strength,
            enable_water=self.controls.enable_water,
            enable_lighting=self.controls.enable_lighting,
            ripples=self.petals.ripples if self.controls.enable_petals else None,
        )

        # 3b. Dynamic pond ripple behind her skirt ONLY when spirit is translucent
        if self._spirit_state.active and self._spirit_state.spirit_amount > 0.05:
            self._ripple_pond_behind_skirt(self.time.sim_time)

        # 4. Independent contact shadow + original kimono sprite / Sakura Spirit transformation
        self.character.render_into_u8(
            self._frame_u8, lighting,
            enable_lighting=self.controls.enable_lighting,
            spirit=self._spirit_state,
            sim_time=self.time.sim_time,
        )
        self.spirit.render_wisps_u8(self._frame_u8)

        # 5. Floating pond petals + crisp rotating falling sakura petals
        if self.controls.enable_petals:
            self.petals.render_water_petals_u8(self._frame_u8, lighting)
            self.petals.render_air_petals_u8(self._frame_u8, lighting, self.time.sim_time)

        return self._frame_u8
