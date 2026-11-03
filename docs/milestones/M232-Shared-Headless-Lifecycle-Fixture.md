# M2.32 — Shared headless lifecycle fixture (part A)

## Motivation
Four validation scripts construct `Game` using `Object.create(Game.prototype)` and therefore skip constructor/field initialization. The M2.31 extraction required identical manual wiring in four scripts. A single fixture prevents that wiring from drifting.

## Changes
- Introduce `scripts/validation/game-lifecycle-fixture.cjs` as the single dependency wiring point.
- Switch four runtime validation scripts to use it.
- Add a self-contained regression check `node scripts/validate-lifecycle-fixture.cjs`.
- **No changes to `src/` or production gameplay, RNG, browser runtime, or bot.**

## Checks
1. `node scripts/validate-lifecycle-fixture.cjs`
2. `npm run validate:full` once after the complete M2.32 batch.

The fixture is test-only; it is **not** a shared production gameplay runtime. The next M2.32 step should inspect gameplay execution boundaries before attempting production consolidation.
