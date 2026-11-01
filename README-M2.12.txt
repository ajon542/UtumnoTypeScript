Utumno Balance Lab M2.12 — Real-time systems state validation

INSTALL: Extract into the root of the Utumno repository.
ADDED FILE: scripts/validate-realtime-parity.cjs
No existing game or simulation files are overwritten.

RUN:
 node scripts/validate-realtime-parity.cjs

OUTPUT (automatically ZIPped):
 simulation-results/realtime-parity-validation.zip

Regression checks from earlier milestones (optional but recommended):
 node scripts/validate-game-loop.cjs
 node scripts/validate-bot-e2e.cjs --runs 5 --max-depth 3 --seed 12345

The new test executes production Player, MonsterSystem and PlayerCombatSystem
classes with fixed 50ms and variable frame patterns, including >100ms frames.
It compares per-frame HP, regeneration timer, combat cooldown, monster position,
monster action counter, AI update count and accumulator to an independent
scheduler using the same production classes.

Limitations: It does not compare the complete dungeon bot state to a live Game
instance, does not exercise actual Game.loadLevel, and does not certify human
bot strategy. The reference scheduler mirrors the production update contract;
production source changes trigger an ordering contract check.

If the tests fail, the script still generates its ZIP and returns nonzero.
