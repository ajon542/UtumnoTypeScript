Utumno Balance Lab M2.5 — same-entrypoint end-to-end trace validation

FILES:
 scripts/simulate-dungeon.cjs (replaces M2.3)
 scripts/validate-bot-e2e.cjs (new)

INSTALL: Extract this archive into your Utumno repository root.

RUN:
 node scripts/validate-bot-e2e.cjs --runs 5 --max-depth 3 --seed 12345

OUTPUT:
 simulation-results/bot-e2e-validation.zip
 Drag the ZIP into ChatGPT.

CHANGES:
 * Logs actual successful MovementSystem steps as 'move' events.
 * Finds down-stair approach tiles by production stairAtEntrance rule, rather
   than assuming the final room center is a stair.
 * Logs 'stair-down' events when that rule matches.
 * Runs the exact production-class-backed dungeon simulator twice.
 * Compares runs/depths/event traces and validates transitions, step geometry,
   event order, health bounds, and that movement/combat actually occurred.
 * Automatically ZIPs validation output, including full simulator run data.

IMPORTANT LIMITATIONS:
 * This is NOT a full gameplay parity certification.
 * Simulation still advances 500ms per bot decision, not true browser frame timing.
 * Full Game.loadLevel is not executed, and depth-entry coordinates are synthetic.
 * Bot full-clears enemies and is not calibrated to a human strategy.
 * Chest, loot, and stairs can be unobserved in short runs; report says so.
 * M2.2 static audit may still fail, by design; do not weaken its assertions.
 * No changes to src/ or src/debug/.
