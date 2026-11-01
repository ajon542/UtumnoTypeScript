Utumno Balance Lab — M2.8 cumulative-clock repair and equipment trace validation

INSTALL: Extract ZIP into the Utumno repository root, replacing scripts/simulate-dungeon.cjs and scripts/validate-bot-e2e.cjs. No src/ or src/debug/ files are modified.

RUN:
  node scripts/validate-bot-e2e.cjs --runs 5 --max-depth 3 --seed 12345

UPLOAD:
  simulation-results/bot-e2e-validation.zip

FIXES:
- Prevent depth-exit event metadata from overwriting cumulative elapsedMs.
- Add depthElapsedMs on every detailed event, derived from cumulative clock minus depth entry clock.
- Assert cumulative time monotonicity and depth-local monotonicity.
- Assert depthElapsedMs = elapsedMs - entryElapsedMs.
- Compare depth-exit depthElapsedMs against depths.csv elapsedMs.
- Log equipment-change events only when weapon name or defense rating changes.
- Report equipment coverage as OBSERVED or NOT TESTED, never unconditional PASS.

VALIDATION: 5 runs, max-depth 3, seed 12345, available source snapshot: 20 PASS, 0 FAIL. Natural staircase descent observed; 4 equipment changes recorded. This is not full gameplay parity certification. Input phase, Game.loadLevel, and bot strategy remain unverified.
