"""Interactive Pygame-CE live preview with zero-alloc surface blitting & developer controls."""

from dataclasses import dataclass
import time
import numpy as np
import pygame

from .compositor import SakuraLiveEngine
from .config import INTERNAL_H, INTERNAL_W, TARGET_FPS, TIME_STAGES


@dataclass
class _Slider:
    key: str
    label: str
    rect: pygame.Rect
    min_val: float
    max_val: float
    getter: callable
    setter: callable
    fmt: str = "{:.2f}"


@dataclass
class _Button:
    label: str
    rect: pygame.Rect
    action: callable
    is_active: callable | None = None


def run_dev_preview(window_w: int = 1280, window_h: int = 720) -> None:
    """Launch the interactive real-time Sakura Shrine developer preview window."""
    pygame.init()
    pygame.display.set_caption("Zenthar — Sakura Shrine Live Preview (Dev Mode)")
    screen = pygame.display.set_mode((window_w, window_h), pygame.RESIZABLE)
    clock = pygame.time.Clock()
    font_sm = pygame.font.SysFont("Menlo,Consolas,monospace", 11)

    engine = SakuraLiveEngine()
    show_hud = True
    dragging_key: str | None = None

    # Preallocated reusable surfaces (eliminates per-frame Surface allocation!)
    canvas_surf = pygame.Surface((INTERNAL_W, INTERNAL_H))
    cached_scaled_size = (0, 0)
    scaled_surf: pygame.Surface | None = None
    hud_overlay: pygame.Surface | None = None
    hud_overlay_size = (0, 0)

    def _layout_controls(w: int, h: int) -> tuple[pygame.Rect, list[_Slider], list[_Button]]:
        panel_h = 158
        panel = pygame.Rect(14, h - panel_h - 12, w - 28, panel_h)
        pad = 14
        inner_x = panel.x + pad
        inner_w = panel.width - pad * 2

        buttons: list[_Button] = []
        bx = inner_x
        by = panel.y + 10
        bh = 24
        buttons.append(_Button(
            "PAUSE" if not engine.time.paused else "PLAY",
            pygame.Rect(bx, by, 68, bh),
            lambda: setattr(engine.time, "paused", not engine.time.paused),
            lambda: not engine.time.paused,
        ))
        bx += 74
        buttons.append(_Button(
            "RESET",
            pygame.Rect(bx, by, 64, bh),
            lambda: (engine.time.reset(), engine.controls.reset(), engine.spirit.reset()),
        ))
        bx += 76
        cur_stage = engine.time.current_stage_name()
        short_labels = ["1 Morn", "2 Aftn", "3 Sunset", "4 Twil", "5 Blue", "6 Night", "7 Dawn"]
        btn_w = max(62, min(92, (inner_w - 156) // 7 - 4))
        for idx, (full_name, _) in enumerate(TIME_STAGES):
            buttons.append(_Button(
                short_labels[idx],
                pygame.Rect(bx, by, btn_w, bh),
                lambda i=idx: engine.time.jump_to_stage(i),
                lambda n=full_name, c=cur_stage: n == c,
            ))
            bx += btn_w + 4

        sliders: list[_Slider] = [
            _Slider(
                "cycle_t",
                f"Time of Day ({cur_stage})",
                pygame.Rect(inner_x, panel.y + 48, inner_w, 10),
                0.0, 1.0,
                lambda: engine.time.cycle_t,
                lambda v: engine.time.set_phase(v),
                "{:.3f}",
            )
        ]

        col_gap = 18
        col_w = (inner_w - col_gap * 2) // 3
        row3_y = panel.y + 80
        row4_y = panel.y + 114
        sliders.extend([
            _Slider("speed", "Cycle Speed", pygame.Rect(inner_x, row3_y, col_w, 8), 0.0, 12.0,
                    lambda: engine.time.speed, lambda v: setattr(engine.time, "speed", v), "{:.1f}x"),
            _Slider("wind", "Wind Intensity", pygame.Rect(inner_x + col_w + col_gap, row3_y, col_w, 8), 0.0, 3.0,
                    lambda: engine.controls.wind_intensity, lambda v: setattr(engine.controls, "wind_intensity", v), "{:.2f}"),
            _Slider("petals", "Petal Density", pygame.Rect(inner_x + (col_w + col_gap) * 2, row3_y, col_w, 8), 0.0, 2.0,
                    lambda: engine.controls.petal_density, lambda v: setattr(engine.controls, "petal_density", v), "{:.2f}"),
            _Slider("water", "Water Motion", pygame.Rect(inner_x, row4_y, col_w, 8), 0.0, 2.5,
                    lambda: engine.controls.water_strength, lambda v: setattr(engine.controls, "water_strength", v), "{:.2f}"),
            _Slider("clouds", "Cloud Speed", pygame.Rect(inner_x + col_w + col_gap, row4_y, col_w, 8), 0.0, 4.0,
                    lambda: engine.controls.cloud_speed, lambda v: setattr(engine.controls, "cloud_speed", v), "{:.2f}"),
        ])

        # Bottom-right: Individual system toggles + Sakura Spirit Easter egg trigger
        tog_x = inner_x + (col_w + col_gap) * 2
        tog_w = max(46, (col_w - 16) // 5)
        for idx, (lbl, attr) in enumerate([
            ("Petals", "enable_petals"),
            ("Water", "enable_water"),
            ("Clouds", "enable_clouds"),
            ("Light", "enable_lighting"),
        ]):
            buttons.append(_Button(
                lbl,
                pygame.Rect(tog_x + idx * (tog_w + 4), row4_y - 10, tog_w, 24),
                lambda a=attr: setattr(engine.controls, a, not getattr(engine.controls, a)),
                lambda a=attr: bool(getattr(engine.controls, a)),
            ))
        buttons.append(_Button(
            "Spirit",
            pygame.Rect(tog_x + 4 * (tog_w + 4), row4_y - 10, tog_w + 4, 24),
            lambda: engine.spirit.trigger(cycle_t=engine.time.cycle_t, paused=engine.time.paused),
            lambda: engine._spirit_state.active or engine._spirit_state.pending,
        ))

        return panel, sliders, buttons

    def _apply_slider_pos(s: _Slider, mx: int) -> None:
        frac = max(0.0, min(1.0, (mx - s.rect.x) / max(1, s.rect.width)))
        s.setter(s.min_val + (s.max_val - s.min_val) * frac)

    running = True
    fps_smooth = float(TARGET_FPS)
    render_ms_smooth = 8.0
    while running:
        dt = min(clock.tick(TARGET_FPS) / 1000.0, 0.1)
        fps_now = clock.get_fps()
        if fps_now > 0:
            fps_smooth = fps_smooth * 0.9 + fps_now * 0.1

        cur_w, cur_h = screen.get_size()
        panel, sliders, buttons = _layout_controls(cur_w, cur_h)

        for event in pygame.event.get():
            if event.type == pygame.QUIT:
                running = False
            elif event.type == pygame.KEYDOWN:
                if event.key == pygame.K_ESCAPE:
                    running = False
                elif event.key == pygame.K_SPACE:
                    engine.time.paused = not engine.time.paused
                elif event.key == pygame.K_h:
                    show_hud = not show_hud
                elif event.key == pygame.K_r:
                    engine.time.reset()
                    engine.controls.reset()
                    engine.spirit.reset()
                elif event.key == pygame.K_g:
                    engine.spirit.trigger(cycle_t=engine.time.cycle_t, paused=engine.time.paused)
                elif event.key == pygame.K_LEFT:
                    engine.time.set_phase(engine.time.cycle_t - 0.02)
                elif event.key == pygame.K_RIGHT:
                    engine.time.set_phase(engine.time.cycle_t + 0.02)
                elif event.key == pygame.K_UP:
                    engine.time.speed = min(12.0, engine.time.speed + 0.5)
                elif event.key == pygame.K_DOWN:
                    engine.time.speed = max(0.0, engine.time.speed - 0.5)
                elif pygame.K_1 <= event.key <= pygame.K_7:
                    engine.time.jump_to_stage(event.key - pygame.K_1)
            elif event.type == pygame.MOUSEBUTTONDOWN and event.button == 1 and show_hud:
                mx, my = event.pos
                clicked_btn = False
                for b in buttons:
                    if b.rect.collidepoint(mx, my):
                        b.action()
                        clicked_btn = True
                        break
                if not clicked_btn:
                    for s in sliders:
                        if s.rect.inflate(10, 14).collidepoint(mx, my):
                            dragging_key = s.key
                            _apply_slider_pos(s, mx)
                            break
            elif event.type == pygame.MOUSEBUTTONUP and event.button == 1:
                dragging_key = None
            elif event.type == pygame.MOUSEMOTION and dragging_key and show_hud:
                for s in sliders:
                    if s.key == dragging_key:
                        _apply_slider_pos(s, event.pos[0])
                        break

        t_ren0 = time.perf_counter()
        engine.step(dt)
        rgb = engine.render_rgb()
        # Zero-alloc in-place copy into preallocated Surface
        pygame.surfarray.blit_array(canvas_surf, rgb.swapaxes(0, 1))
        render_ms = (time.perf_counter() - t_ren0) * 1000.0
        render_ms_smooth = render_ms_smooth * 0.9 + render_ms * 0.1

        scale = min(cur_w / INTERNAL_W, cur_h / INTERNAL_H)
        dw = max(1, int(round(INTERNAL_W * scale)))
        dh = max(1, int(round(INTERNAL_H * scale)))
        if (dw, dh) != cached_scaled_size or scaled_surf is None:
            scaled_surf = pygame.Surface((dw, dh))
            cached_scaled_size = (dw, dh)
        pygame.transform.scale(canvas_surf, (dw, dh), dest_surface=scaled_surf)

        screen.fill((6, 6, 14))
        screen.blit(scaled_surf, ((cur_w - dw) // 2, (cur_h - dh) // 2))

        sp_lbl = f"  |  spirit:{engine._spirit_state.stage_label}" if engine._spirit_state.active else ""
        status = (
            f"{engine.time.current_stage_name()}  |  t={engine.time.cycle_t:.3f}"
            f"  |  render {render_ms_smooth:.1f} ms  |  loop {fps_smooth:.1f}/{TARGET_FPS} FPS"
            f"{sp_lbl}  |  [H] HUD  [Space] Play  [G] Spirit  [1-7] Stage"
        )
        st_surf = font_sm.render(status, True, (242, 232, 248))
        st_bg = pygame.Surface((st_surf.get_width() + 14, 22), pygame.SRCALPHA)
        st_bg.fill((12, 10, 26, 185))
        screen.blit(st_bg, (12, 10))
        screen.blit(st_surf, (19, 14))

        if show_hud:
            if hud_overlay is None or hud_overlay_size != (panel.width, panel.height):
                hud_overlay = pygame.Surface((panel.width, panel.height), pygame.SRCALPHA)
                hud_overlay.fill((12, 10, 26, 205))
                pygame.draw.rect(hud_overlay, (132, 96, 168, 175), hud_overlay.get_rect(), width=1, border_radius=8)
                hud_overlay_size = (panel.width, panel.height)
            screen.blit(hud_overlay, panel.topleft)

            for b in buttons:
                active = b.is_active() if b.is_active else False
                bg = (118, 62, 176) if active else (36, 30, 56)
                bd = (212, 164, 255) if active else (88, 72, 118)
                pygame.draw.rect(screen, bg, b.rect, border_radius=4)
                pygame.draw.rect(screen, bd, b.rect, width=1, border_radius=4)
                txt = font_sm.render(b.label, True, (255, 248, 255) if active else (210, 202, 224))
                screen.blit(txt, (b.rect.centerx - txt.get_width() // 2, b.rect.centery - txt.get_height() // 2))

            for s in sliders:
                val = float(s.getter())
                frac = max(0.0, min(1.0, (val - s.min_val) / max(1e-6, s.max_val - s.min_val)))
                lbl_txt = font_sm.render(f"{s.label}: {s.fmt.format(val)}", True, (226, 214, 240))
                screen.blit(lbl_txt, (s.rect.x, s.rect.y - 14))
                pygame.draw.rect(screen, (48, 40, 72), s.rect, border_radius=3)
                fill_r = pygame.Rect(s.rect.x, s.rect.y, int(s.rect.width * frac), s.rect.height)
                pygame.draw.rect(screen, (192, 112, 255), fill_r, border_radius=3)
                kx = s.rect.x + int(s.rect.width * frac)
                pygame.draw.circle(screen, (255, 242, 255), (kx, s.rect.centery), 6)

        pygame.display.flip()

    pygame.quit()
