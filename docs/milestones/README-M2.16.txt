Utumno Balance Lab M2.16 — Expanded combat and equipment parity

Install: extract ZIP in project root (replaces scripts/validate-independent-state.cjs only).
Run: node scripts/validate-independent-state.cjs --runs 5 --max-depth 3 --seed 12345
Upload: simulation-results/independent-state-validation.zip

Controlled checks include randomized weapon dice, five armour slots, damage mitigation, equipment upgrades, seeded gold drops, and depth-eligible equipment generation.
No gameplay or debug files changed. NOT full bot-to-Game parity; full Game.loadLevel and natural AI movement remain unverified.
