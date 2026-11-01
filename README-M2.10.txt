Utumno Balance Lab M2.10 — frame-first input scheduling

Files:
 scripts/simulate-dungeon.cjs — replaces previous simulator
 scripts/validate-game-loop.cjs — replaces M2.9 timing validator
 scripts/validate-bot-e2e.cjs — includes the M2.8 end-to-end validator

Install: extract archive at your Utumno repository root.
Run:
 node scripts/validate-game-loop.cjs
 node scripts/validate-bot-e2e.cjs --runs 5 --max-depth 3 --seed 12345

Upload:
 simulation-results/game-loop-validation.zip
 simulation-results/bot-e2e-validation.zip

Changes:
 - Combat cooldown and cumulative clock advance during first frame before input.
 - Input actions are traced explicitly, with frame-first timestamps.
 - Synthetic frame ordering: cooldown -> bot input -> regeneration -> monster AI.
 - Fixed frame sizes must evenly divide the 150ms action interval.
 - Timing validator compares simulator trace to actual InputSystem at 50ms and 30ms frames.
 - Variable frame InputSystem baseline is measured, but simulator parity is NOT verified.
 - Full Game.loadLevel parity, navigation fidelity, and human strategy are NOT certified.

No changes to src/ or src/debug/. No game balance modifications.
