Utumno Balance Lab M2.24.2 — AI Timer Continuity Fix

Changed:
  scripts/simulate-dungeon.cjs
  scripts/validate-game-action-replay.cjs (milestone label only)

The simulator's monsterClock is now initialized once per independent run and
retained across dungeon depth transitions, matching production Game.monsterUpdateTimer.
No gameplay or src/debug files are modified.

Focused test:
  node scripts/validate-game-action-replay.cjs --runs 1 --seed 12353 --max-ticks 2000 --max-depth 5

Expanded test:
  node scripts/validate-game-action-replay.cjs --runs 100 --seed 12345 --max-ticks 2000 --max-depth 5

Upload simulation-results/game-action-replay-validation.zip.
