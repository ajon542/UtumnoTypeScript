Utumno Balance Lab M2.11 — Variable Frame Input Parity

Extract this ZIP in your Utumno project root. Changes only two scripts.

RUN:
 node scripts/validate-game-loop.cjs
 node scripts/validate-bot-e2e.cjs --runs 5 --max-depth 3 --seed 12345

UPLOAD:
 simulation-results/game-loop-validation.zip
 simulation-results/bot-e2e-validation.zip

OPTIONAL:
 node scripts/simulate-dungeon.cjs --runs 10 --max-depth 3 --seed 12345 --detailed-runs 10 --frame-pattern 30,70,40,60,50

Simulator now supports repeatable variable frame durations and frame-first input
with cooldown before input, regen/AI after input. Validator compares input-action
timestamps with production InputSystem for 50ms, 30ms, and repeating variable frames.

Not certified: actual browser ticker, complete Game.loadLevel, monster AI and
regeneration state parity, and human-equivalent strategy are not fully tested.
