# M2.32 — Architecture foundation closeout

## Scope
This milestone is **validation-infrastructure-only**. It adds a shared fixture for four headless lifecycle validators and a read-only architecture guardrail. It does **not** change production gameplay, simulator decisions, or RNG.

## Delivered
- Shared `wireDungeonLifecycle` test setup replacing duplicated lifecycle construction.
- Fixture smoke test to detect drift in dependency identity and wiring.
- Runtime-boundary audit checks six production gameplay systems used by both browser and simulator, the debug dependency direction (with the existing index bootstrap exception), and fixture adoption.
- The two new checks run under `npm run validate:quick` and `npm run validate:full`; the full suite now has **20 checks** instead of 18.
- Audit output: `simulation-results/validation/runtime-boundaries.json`.

## Limitations / deferred work
This closes the **data-driven refactoring and validation foundation**, not a complete shared-runtime migration. Browser `Game.loadLevel` and simulator dungeon setup are still separate execution entry points. The simulator also owns frame scheduling and bot decisions. Consolidating these safely is a separate, potentially large project requiring adapter design, new tests, and exact deterministic comparisons.

## Validation
Run `npm run validate:quick`, then `npm run validate:full` when ready. Because this milestone changes no production gameplay or simulator source, the 10-run event-log reproduction is optional, not a prerequisite to commit. This claim assumes the patch is applied on the already-validated M2.31 source without unrelated changes.

## Next phase
Start gameplay iteration (difficulty, equipment economy, monsters, abilities). Use statistical and scenario-based checks for intentional gameplay changes; reserve exact event-log baseline equality for behavior-preserving refactors.
