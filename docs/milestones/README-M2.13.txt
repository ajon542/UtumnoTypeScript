Utumno Balance Lab M2.13 — checkpoint trace validation

Install by extracting to the project root. No src/ or src/debug/ changes.

Run:
 node scripts/validate-state-parity.cjs --runs 5 --max-depth 3 --seed 12345

Upload:
 simulation-results/state-parity-validation.zip

Includes updated scripts/simulate-dungeon.cjs and new scripts/validate-state-parity.cjs.
Adds opt-in --state-checkpoints yes to normal simulator.
Records position, HP, XP, gold, weapon, defense and monster states at checkpoints.
Compares same-seed replay; validates state invariants; reports first mismatch;
counts completed controlled depth transitions separately from final-floor stair events.
All outputs are zipped automatically.

IMPORTANT: This tests the SAME simulator twice. It is NOT an independent
production Game state comparison. Full Game.loadLevel and natural navigation
remain uncertified. State snapshot instrumentation does not modify game code.
