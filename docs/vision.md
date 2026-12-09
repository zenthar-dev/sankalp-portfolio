# Vision

## Project

A personal portfolio website for a solo developer whose front door is a comic-book style **2D
side-scrolling game**, paired with an always-accessible HTML portfolio. Many visitors (including
recruiters) arrive from social links on mobile phones.

## Concept

Visitors land on a comic-cover title screen (`/`) where they can jump straight into **Play** (`/play`)
or **Skip to portfolio** (`/portfolio`) at any time. The game never gates content: all portfolio
information also lives in clean, indexable HTML pages.

## Content Mapping (Game ↔ Portfolio)

| Game Element | Portfolio Content |
|---|---|
| **Tutorial** | About & core introduction (`/about`) |
| **Power-Ups** | Skills & technical toolkit |
| **Boss Fights** | Featured Projects — each boss unlocks a project showcase (`/projects/[slug]`) |
| **Mission Log** | Experience & background milestones |
| **Final Checkpoint** | Contact & social links (`/contact`) |

## Build Phases

- **Phase 0 (Current):** Comic-night palette tokens, 2D folder structure, Phaser setup, blank canvas sandbox on `/play`, title page `/`, quick-view `/portfolio`, and `/design-check`.
- **Phase 1:** Original logo sequence, animated intro scene, and polished title screen.
- **Phase 2:** Player character, movement, physics, grappling traversal, and mobile touch controls.
- **Phase 3:** Boss encounters linked to project unlocks (always skippable, with easy mode).
- **Phase 4:** Mission log, opt-in sound effects, polish, and mobile performance pass.

## Visual Direction

- **Comic Cover at Night:** Deep night-blue skyline (`#0A1030`, `#121A4A`, `#1B2766`), hero red (`#E5202E`), hero blue (`#1E4BD8`), warm comic paper (`#F5F1E8`), bold ink outlines (`#07080F`), and sparse burst yellow (`#FFD23F`), accented by halftone dots and angled panel frames.
- **100% Original IP:** Original hero, villains, emblems, and title — zero Marvel or Sony trademarks or recreated suits.
- **Typography deferred:** System font stacks act as placeholders until display/body fonts are selected.

## Constraints

- Free-tier hosting (Vercel)
- Single GitHub repository
- Solo developer, intermediate level
- Accessibility & mobile-first: reduced motion disables screen shake and shortens transitions; quick-view HTML pages are always one tap/key away.
