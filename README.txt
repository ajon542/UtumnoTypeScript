Utumno Balance Lab M2.25.7 — Monster-Aware Navigation

Install by extracting this ZIP over the Utumno project root.
Changes only scripts/simulate-dungeon.cjs.

When all stair routes are blocked by living monsters, the bot searches for a reachable position adjacent to the first monster on a walkable stair route. It approaches that blocker; the existing production combat decision handles an adjacent monster. This avoids declaring unreachable-target solely because monsters temporarily occupy a corridor. Recovery and retreat priorities are unchanged.

New behavior.csv columns: blockerApproaches, blockerAttacks, blockerNoRoute.
Existing navigation-failures.json snapshots remain active for genuine unresolved failures.

Test:
node scripts/simulate-dungeon.cjs --runs 20 --seed 12345 --max-ticks 2000 --max-depth 30 --strategy health-aware --recover-below 60 --resume-at 90 --clear-target 80 --detailed-runs 5

Validation: node --check passed; 2-run short smoke test completed. Full depth-30 behavior and elimination of unreachable-target failures are not yet verified.
