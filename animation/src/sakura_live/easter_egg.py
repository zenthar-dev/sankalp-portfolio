"""Sakura Spirit Easter egg state machine & hem-origin rising petal-wisp particles."""

from collections import deque
from dataclasses import dataclass
import math
import random
import numpy as np

from .config import INTERNAL_H, INTERNAL_W, SEED


@dataclass
class _SpiritWisp:
    x: float
    y: float
    vy: float
    phase: float
    amp: float
    age: float
    max_age: float
    size: int
    color: tuple[int, int, int]


@dataclass(frozen=True)
class SpiritState:
    """Instantaneous transformation values consumed by CharacterLayer."""

    active: bool
    pending: bool          # True when manually triggered while preview is paused
    spirit_amount: float   # 0.0 (mortal solid) -> 1.0 (full translucent sakura spirit)
    float_y: float         # Upward vertical offset in px (negative = lifted off stone path)
    echo_float_y: float    # Time-delayed historical vertical offset for afterimage
    shadow_scale: float    # 1.0 (normal contact shadow) -> 0.0 (completely detached/gone)
    echo_alpha: float      # 0.0 -> 0.35 trailing vertical afterimage opacity
    ring_alpha: float      # 0.0 -> 0.45 faint pale ground aura ring on stone ledge
    stage_label: str       # "idle" | "queued" | "awakening" | "floating" | "reforming"


def _smoothstep(t: float) -> float:
    t = max(0.0, min(1.0, t))
    return t * t * (3.0 - 2.0 * t)


class SakuraSpiritController:
    """Drives the subtle Night-time (or manually triggered) Sakura Spirit transformation."""

    _ECHO_DELAY_S = 0.28

    def __init__(
        self,
        anchor_x: int = 264,
        anchor_y: int = 458,
        duration_s: float = 9.0,
    ) -> None:
        self.anchor_x = anchor_x
        self.anchor_y = anchor_y
        self.duration_s = duration_s
        self.auto_enabled: bool = True

        self._active: bool = False
        self._pending_trigger: bool = False
        self._elapsed: float = 0.0
        self._spirit_time: float = 0.0
        self._auto_fired_this_night: bool = False
        self._float_history: deque[tuple[float, float]] = deque(maxlen=90)
        self._wisps: list[_SpiritWisp] = []
        self._spawn_acc: float = 0.0
        self._rng = random.Random(SEED + 909)
        self._wisp_colors = [
            (255, 224, 240),
            (236, 198, 255),
            (196, 220, 255),
            (255, 246, 255),
        ]

    def _start_now(self, cycle_t: float) -> None:
        self._active = True
        self._pending_trigger = False
        self._elapsed = 0.0
        self._spirit_time = 0.0
        self._float_history.clear()
        self._wisps.clear()
        self._spawn_acc = 0.0
        # Prevent double-trigger if manually activated during the automatic Night window
        if 0.71 <= cycle_t <= 0.83:
            self._auto_fired_this_night = True

    def trigger(self, cycle_t: float = 0.50, paused: bool = False) -> None:
        """Manually start the transformation; if paused, defer cleanly until playback resumes."""
        if self._active:
            return
        if paused:
            self._pending_trigger = True
            if 0.71 <= cycle_t <= 0.83:
                self._auto_fired_this_night = True
            return
        self._start_now(cycle_t)

    def reset(self) -> None:
        self._active = False
        self._pending_trigger = False
        self._elapsed = 0.0
        self._spirit_time = 0.0
        self._auto_fired_this_night = False
        self._float_history.clear()
        self._wisps.clear()
        self._spawn_acc = 0.0

    def _sample_delayed_float_y(self, current_float_y: float) -> float:
        """Return historical float_y from ~0.28s ago for a genuine time-delayed afterimage."""
        target_t = self._spirit_time - self._ECHO_DELAY_S
        if not self._float_history:
            return current_float_y
        delayed = self._float_history[0][1]
        for ht, hy in self._float_history:
            if ht <= target_t:
                delayed = hy
            else:
                break
        return delayed

    def set_progress_for_preview(self, progress: float, sim_time: float = 0.0) -> SpiritState:
        """Deterministic helper setting exact normalized progress [0..1] for QA sheets."""
        p = max(0.0, min(1.0, progress))
        self._active = p > 0.0 and p < 1.0
        self._pending_trigger = False
        self._elapsed = p * self.duration_s
        self._spirit_time = self._elapsed
        self._float_history.clear()
        # Seed a realistic short history curve for previewing the delayed afterimage
        if self._active:
            for k in range(18):
                ht = max(0.0, self._spirit_time - (17 - k) * 0.04)
                hp = min(1.0, ht / max(1e-6, self.duration_s))
                hy = self._compute_float_y(hp, ht)
                self._float_history.append((ht, hy))
        self._wisps.clear()
        if 0.12 <= p <= 0.90:
            rng = random.Random(SEED + int(p * 100))
            for i in range(14):
                age = rng.uniform(0.05, 0.85)
                # Hem-origin rising wisps
                y = self.anchor_y - rng.uniform(4, 24) - age * 70
                x = self.anchor_x + math.sin(sim_time * 2.0 + i * 1.1) * rng.uniform(5, 18)
                self._wisps.append(_SpiritWisp(
                    x=x, y=y, vy=-22.0, phase=i * 0.9, amp=7.0,
                    age=age, max_age=1.0, size=2 if i % 3 == 0 else 1,
                    color=self._wisp_colors[i % len(self._wisp_colors)],
                ))
        return self.evaluate(sim_time)

    def evaluate_at_time(
        self,
        t: float,
        start_s: float = 2011.0 / 60.0,
        duration_s: float = 202.0 / 60.0,
    ) -> SpiritState:
        """Pure stateless Spirit evaluation from global timeline t (no carried particle state)."""
        elapsed = t - start_s
        if elapsed < 0.0 or elapsed >= duration_s:
            self._active = False
            self._pending_trigger = False
            self._elapsed = 0.0
            self._wisps.clear()
            return SpiritState(False, False, 0.0, 0.0, 0.0, 1.0, 0.0, 0.0, "idle")

        self._active = True
        self._pending_trigger = False
        self._elapsed = elapsed
        self._spirit_time = elapsed
        self.duration_s = duration_s

        p = max(0.0, min(1.0, elapsed / max(1e-6, duration_s)))
        float_y = self._compute_float_y(p, elapsed)
        t_delayed = max(0.0, elapsed - self._ECHO_DELAY_S)
        p_delayed = max(0.0, min(1.0, t_delayed / max(1e-6, duration_s)))
        echo_y = self._compute_float_y(p_delayed, t_delayed)

        # Deterministic stateless hem wisps derived strictly from (index, elapsed)
        self._wisps.clear()
        if 0.05 <= p <= 0.96:
            rng = random.Random(SEED + 909)
            for i in range(18):
                bx = rng.uniform(-16.0, 16.0)
                by = rng.uniform(4.0, 24.0)
                vy = rng.uniform(-30.0, -16.0)
                ph = rng.uniform(0.0, math.tau)
                amp = rng.uniform(5.0, 12.0)
                life = rng.uniform(1.6, 2.8)
                offset = rng.uniform(0.0, life)
                col = self._wisp_colors[i % len(self._wisp_colors)]
                sz = 2 if (i % 3 == 0) else 1
                age = (elapsed + offset) % life
                wx = self.anchor_x + bx + math.sin(elapsed * 2.2 + ph) * amp * (age / life)
                wy = self.anchor_y - by + vy * age
                self._wisps.append(_SpiritWisp(
                    x=wx, y=wy, vy=vy, phase=ph, amp=amp,
                    age=age, max_age=life, size=sz, color=col,
                ))

        if p < 0.25:
            tr = _smoothstep(p / 0.25)
            return SpiritState(
                active=True, pending=False, spirit_amount=tr,
                float_y=float_y, echo_float_y=echo_y,
                shadow_scale=max(0.0, 1.0 - tr * 1.15),
                echo_alpha=0.14 * tr, ring_alpha=0.38 * tr,
                stage_label="awakening",
            )
        if p <= 0.72:
            return SpiritState(
                active=True, pending=False, spirit_amount=1.0,
                float_y=float_y, echo_float_y=echo_y,
                shadow_scale=0.0, echo_alpha=0.28, ring_alpha=0.42,
                stage_label="floating",
            )
        tr = _smoothstep((p - 0.72) / 0.28)
        inv = 1.0 - tr
        return SpiritState(
            active=True, pending=False, spirit_amount=inv,
            float_y=float_y, echo_float_y=echo_y,
            shadow_scale=tr, echo_alpha=0.28 * inv, ring_alpha=0.42 * inv,
            stage_label="reforming",
        )

    def _compute_float_y(self, p: float, t_anim: float) -> float:
        if p < 0.25:
            return -2.0 * _smoothstep(p / 0.25)
        if p <= 0.72:
            return -7.0 + math.sin(t_anim * 2.1) * 2.2
        return -7.0 * (1.0 - _smoothstep((p - 0.72) / 0.28))

    def update(self, dt: float, cycle_t: float, sim_time: float) -> SpiritState:
        """Advance state machine using unscaled dt (independent of engine.time.speed)."""
        if self._pending_trigger and not self._active:
            self._start_now(cycle_t)

        # Reset auto trigger latch outside Night window
        if not (0.71 <= cycle_t <= 0.83):
            self._auto_fired_this_night = False
        elif self.auto_enabled and not self._active and not self._auto_fired_this_night:
            if 0.72 <= cycle_t <= 0.79:
                self._auto_fired_this_night = True
                self._start_now(cycle_t)

        if self._active and dt > 0.0:
            self._elapsed += dt
            self._spirit_time += dt
            if self._elapsed >= self.duration_s:
                self._active = False
                self._elapsed = 0.0
                self._float_history.clear()
            else:
                p = max(0.0, min(1.0, self._elapsed / max(1e-6, self.duration_s)))
                self._float_history.append((self._spirit_time, self._compute_float_y(p, self._spirit_time)))

        state = self.evaluate(sim_time)

        # Spawn delicate rising wisps strictly from the lower kimono hem
        if state.spirit_amount > 0.18 and dt > 0.0:
            self._spawn_acc += dt * (4.0 + 10.0 * state.spirit_amount)
            while self._spawn_acc >= 1.0 and len(self._wisps) < 28:
                self._spawn_acc -= 1.0
                self._wisps.append(_SpiritWisp(
                    x=self.anchor_x + self._rng.uniform(-16, 16),
                    y=self.anchor_y - self._rng.uniform(4, 24),
                    vy=self._rng.uniform(-30.0, -16.0),
                    phase=self._rng.uniform(0.0, math.tau),
                    amp=self._rng.uniform(5.0, 12.0),
                    age=0.0,
                    max_age=self._rng.uniform(1.6, 2.8),
                    size=2 if self._rng.random() < 0.35 else 1,
                    color=self._rng.choice(self._wisp_colors),
                ))

        if dt > 0.0 and self._wisps:
            alive: list[_SpiritWisp] = []
            for w in self._wisps:
                w.age += dt
                if w.age < w.max_age:
                    w.y += w.vy * dt
                    w.x += math.sin(self._spirit_time * 2.2 + w.phase) * w.amp * dt
                    alive.append(w)
            self._wisps = alive

        return state

    def evaluate(self, sim_time: float) -> SpiritState:
        if not self._active:
            lbl = "queued" if self._pending_trigger else "idle"
            return SpiritState(False, self._pending_trigger, 0.0, 0.0, 0.0, 1.0, 0.0, 0.0, lbl)

        p = max(0.0, min(1.0, self._elapsed / max(1e-6, self.duration_s)))
        t_anim = self._spirit_time
        float_y = self._compute_float_y(p, t_anim)
        echo_y = self._sample_delayed_float_y(float_y)

        if p < 0.25:
            t = _smoothstep(p / 0.25)
            return SpiritState(
                active=True,
                pending=False,
                spirit_amount=t,
                float_y=float_y,
                echo_float_y=echo_y,
                shadow_scale=max(0.0, 1.0 - t * 1.15),
                echo_alpha=0.14 * t,
                ring_alpha=0.38 * t,
                stage_label="awakening",
            )
        if p <= 0.72:
            return SpiritState(
                active=True,
                pending=False,
                spirit_amount=1.0,
                float_y=float_y,
                echo_float_y=echo_y,
                shadow_scale=0.0,
                echo_alpha=0.30 + 0.08 * math.sin(t_anim * 3.4),
                ring_alpha=0.36 + 0.10 * math.sin(t_anim * 2.6),
                stage_label="floating",
            )
        t = _smoothstep((p - 0.72) / 0.28)
        inv = 1.0 - t
        return SpiritState(
            active=True,
            pending=False,
            spirit_amount=inv,
            float_y=float_y,
            echo_float_y=echo_y,
            shadow_scale=max(0.0, (t - 0.15) / 0.85),
            echo_alpha=0.26 * inv,
            ring_alpha=0.36 * inv,
            stage_label="reforming",
        )

    def render_wisps_u8(self, frame_u8: np.ndarray) -> None:
        """Render crisp pixel-art rising sakura-spirit motes strictly on integer pixel grid."""
        for w in self._wisps:
            life = w.age / max(1e-6, w.max_age)
            a = math.sin(min(1.0, life) * math.pi) * 0.92
            if a < 0.08:
                continue
            ix, iy = int(round(w.x)), int(round(w.y))
            if not (0 <= ix < INTERNAL_W - 2 and 0 <= iy < INTERNAL_H - 2):
                continue
            inv = 1.0 - a
            cr, cg, cb = w.color
            if w.size == 1:
                cur = frame_u8[iy, ix]
                frame_u8[iy, ix] = (
                    min(255, int(cur[0] * inv + cr * a)),
                    min(255, int(cur[1] * inv + cg * a)),
                    min(255, int(cur[2] * inv + cb * a)),
                )
            else:
                for dy, dx in ((0, 0), (0, 1), (1, 0)):
                    cur = frame_u8[iy + dy, ix + dx]
                    frame_u8[iy + dy, ix + dx] = (
                        min(255, int(cur[0] * inv + cr * a)),
                        min(255, int(cur[1] * inv + cg * a)),
                        min(255, int(cur[2] * inv + cb * a)),
                    )
