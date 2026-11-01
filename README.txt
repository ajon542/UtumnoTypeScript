Utumno Balance Lab M2.25.13 - Retreat Destination Stability

Install: Expand-Archive -Path "$env:USERPROFILE\Downloads\Utumno-Balance-Lab-M2.25.13-Retreat-Destination-Stability.zip" -DestinationPath "." -Force

Changes: Bot-only. Keep retreat destination while its recomputed path remains walkable, unoccupied, safer than current position and within 12 score points of best alternative. Replan immediately if unsafe, unreachable or clearly worse. No changes to core gameplay, AI, combat, regeneration, or src/debug.

Test targeted (2000 ticks):
node scripts/simulate-dungeon.cjs --target-seeds 12349,12356,12368,12408,12421 --runs 5 --seed 12345 --max-ticks 2000 --max-depth 30 --strategy health-aware --recover-below 60 --resume-at 90 --clear-target 80 --detailed-runs 0 --failure-tail-events 5000 --out simulation-results/m2513-targeted

Test extended (6000 ticks):
node scripts/simulate-dungeon.cjs --target-seeds 12356,12368 --runs 2 --seed 12345 --max-ticks 6000 --max-depth 30 --strategy health-aware --recover-below 60 --resume-at 90 --clear-target 80 --detailed-runs 0 --failure-tail-events 5000 --out simulation-results/m2513-extended

Upload both resulting ZIPs. Compare outcomes, reversals and retreatGoalReuses / retreatGoalSwitches / retreatGoalInvalidations.
