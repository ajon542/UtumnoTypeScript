Utumno Balance Lab M2.23.11 — Dungeon Transition Parity

Changes only scripts/validate-game-action-replay.cjs.
- Treat stair-down and depth-exit as events on the departing floor, while the actual Game.checkStairs() has already loaded the next floor.
- Compare the next floor's depth-enter state checkpoint against the production Game.loadLevel result.
- Reapply headless renderer adapters after loadLevel replaces renderers.
- Preserve strict comparison for normal events, AI, player state, monsters and equipment.

Run:
node scripts/validate-game-action-replay.cjs --runs 5 --seed 12345 --max-ticks 500

Upload: simulation-results/game-action-replay-validation.zip

Local test: 5 runs initialized, 891 matched checkpoints, 2630 frames, 263 AI boundaries, no mismatch or execution error. This is a headless partial-parity test, not full browser gameplay certification.
