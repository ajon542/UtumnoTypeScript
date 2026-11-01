Utumno Balance Lab M2.14 — Independent Movement & State Checkpoint Validation

Extract to the Utumno project root. Adds scripts/validate-independent-state.cjs;
includes unchanged M2.13 simulator for reproducible invocation.
No modifications to src/ or src/debug/.

Run:
 node scripts/validate-independent-state.cjs --runs 5 --max-depth 3 --seed 12345

Upload:
 simulation-results/independent-state-validation.zip

Independent oracle checks production MovementSystem against raw tile walkability
and stair footprints across >30,000 attempts. Simulator move event coordinates
are also reconciled to state checkpoints, with first-mismatch diagnostics.

LIMITS: This is the first independent *movement* comparison, not full independent
Game state parity. Combat, monster AI, loot/equipment and Game.loadLevel
independent state comparison remain NOT TESTED. A passing result must not be
used as full simulator certification.
