Utumno Balance Lab — M2.6 controlled descent coverage

INSTALL from Utumno project root:
  Expand-Archive -Path "$env:USERPROFILE\Downloads\Utumno-Balance-Lab-M2.6-Controlled-Descent.zip" -DestinationPath "." -Force

RUN:
  node scripts/validate-bot-e2e.cjs --runs 5 --max-depth 3 --seed 12345

UPLOAD:
  simulation-results/bot-e2e-validation.zip

WHAT CHANGED:
 - Replaces scripts/simulate-dungeon.cjs and scripts/validate-bot-e2e.cjs.
 - Adds --scenario forced-stair, which suppresses monsters and positions the
   player at an actual walkable down-stair approach detected with the production
   stairAtEntrance rule. It intentionally bypasses navigation/combat ONLY in
   this fixture, not in normal simulations.
 - Validator runs normal playthroughs twice and forced-stair fixtures twice,
   comparing deterministic traces and verifying real depth-entry events.
 - Distinguishes observed natural staircase coverage from forced fixture coverage.
 - Reports equipment changes, browser clock parity, Game.loadLevel as NOT TESTED.
 - Ensures the simulator does not silently continue to another depth unless a
   staircase event was recorded.
 - Automatically creates the ZIP on Windows using PowerShell.

LIMITATIONS:
 - The controlled fixture is NOT evidence that the bot navigates to stairs.
 - The simulator still uses a 500ms per-decision approximation; browser frame
   timing has NOT been aligned.
 - Full Game.loadLevel is not called in the headless simulator.
 - No changes to src/ or src/debug/.

SMOKE TEST:
 - Tested using the available project source snapshot with 2 runs, depth 3.
 - 16 checks passed, 0 failed; certification remains PARTIAL.
