"""Single shared TimeController synchronizing all live environmental systems."""

from dataclasses import dataclass

from .config import DEFAULT_CYCLE_DURATION_S, DEFAULT_SPEED, INITIAL_CYCLE_T, TIME_STAGES
from .lighting import stage_name_for_phase


@dataclass
class TimeController:
    """Tracks continuous simulation time and wrapped normalized day-night phase [0.0, 1.0)."""

    cycle_duration_s: float = DEFAULT_CYCLE_DURATION_S
    cycle_t: float = INITIAL_CYCLE_T
    sim_time: float = 0.0
    speed: float = DEFAULT_SPEED
    paused: bool = False

    def advance(self, dt: float) -> None:
        """Advance shared clock and wrapped day-night phase."""
        if self.paused:
            return
        scaled_dt = max(0.0, dt) * max(0.0, self.speed)
        self.sim_time += scaled_dt
        if self.cycle_duration_s > 0.0:
            self.cycle_t = (self.cycle_t + scaled_dt / self.cycle_duration_s) % 1.0

    def set_phase(self, phase: float) -> None:
        self.cycle_t = phase % 1.0

    def jump_to_stage(self, stage_index: int) -> None:
        idx = max(0, min(len(TIME_STAGES) - 1, stage_index))
        self.cycle_t = TIME_STAGES[idx][1]

    def current_stage_name(self) -> str:
        """Return stage label matching evaluate_lighting(cycle_t) exactly."""
        return stage_name_for_phase(self.cycle_t)

    def reset(self) -> None:
        self.cycle_duration_s = DEFAULT_CYCLE_DURATION_S
        self.cycle_t = INITIAL_CYCLE_T
        self.speed = DEFAULT_SPEED
        self.paused = False
