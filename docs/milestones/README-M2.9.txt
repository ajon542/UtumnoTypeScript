UTUMNO BALANCE LAB — M2.9 GAME-LOOP TIMING VALIDATION

Install: extract this ZIP into the root of your Utumno project.
Run: node scripts/validate-game-loop.cjs
Upload: simulation-results/game-loop-validation.zip

Adds a new independent validation harness. No gameplay code, src/debug code,
or existing simulation scripts are modified.

Tests against actual production classes:
 - InputSystem 150ms repeated input at 50ms frames and first-input phase
 - PlayerCombatSystem cooldown decreases with elapsed milliseconds
 - Player regeneration before/at its configured interval
 - Game.updateRealtime source ordering and 100ms regen clamp
 - Game monster AI accumulator (500ms, modulo remainder)
 - Explicit simulator input-phase approximation warning

IMPORTANT: This is a TIMING BASELINE, not full parity certification.
The existing simulator still acts before the first synthetic frame and uses
fixed synthetic frame sizes. Game.loadLevel and browser ticker are not
executed by this harness. These limitations are recorded in report.json.

The next patch can use this executable reference baseline to correct the
simulator's input phase and compare its traces against the production model.
