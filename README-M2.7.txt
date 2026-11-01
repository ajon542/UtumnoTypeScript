Utumno Balance Lab M2.7 — Simulation Clock Parity (partial)

Install: extract ZIP at Utumno repository root (overwrites two scripts).
Run: node scripts/validate-bot-e2e.cjs --runs 5 --max-depth 3 --seed 12345
Upload: simulation-results/bot-e2e-validation.zip

Normal simulation: node scripts/simulate-dungeon.cjs --runs 10 --max-depth 3 --seed 12345 --detailed-runs 10

Changes:
- Bot input cadence defaults to 150ms, matching InputSystem.movementInterval.
- Simulated clock advances in 50ms frames (configurable --frame-ms).
- Production combat.update, player.updateRegeneration and monster AI called on clock.
- Monster AI uses 500ms accumulator with retained remainder, as in Game.updateRealtime.
- Event records and CSVs include elapsedMs; validator checks monotonic time.
- Controlled fixture is separately identified, and natural stair coverage remains NOT TESTED when absent.
- Automatic ZIP output remains intact; src and src/debug unchanged.

LIMITATIONS:
- Not browser frame-exact: game processes input inside updateRealtime before regeneration and AI, and browser frame sizes vary.
- Default 50ms frame approximates rather than reproduces actual ticker frames.
- Player input repeats at 150ms in game but action phase/keyboard handling is not replicated.
- No direct Game.loadLevel execution; forced stair bypasses monsters and navigation.
- Bot strategy, item equipping, natural stair descent remain uncertified.
- Game combat cooldown is 500ms; attacks attempted every 150ms may be rejected as in gameplay.
- Do not use balance outcomes for difficulty tuning until remaining parity checks pass.
