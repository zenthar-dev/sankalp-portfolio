# tests/

Automated tests will live here.

## Status
⏳ **Deferred** — the test framework has not been chosen yet.

## Decision log
See `docs/decisions-log.md` → "Tests deferred" entry.

## Planned approach (not decided)
- Unit tests: Vitest or Jest
- Component tests: Testing Library
- E2E: Playwright

When you're ready to add tests:
1. Decide on a framework.
2. Install it (`npm install --save-dev <framework>`).
3. Add a `test` script to `package.json`.
4. Mirror the `src/` folder structure here (e.g. `tests/hooks/useReducedMotion.test.js`).
