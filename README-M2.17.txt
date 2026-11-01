Utumno Balance Lab M2.17 — Production Level Lifecycle Validation

Install: extract this ZIP to the Utumno project root.
Adds scripts/validate-level-transition.cjs only.
Does not modify src/ or src/debug/ or existing simulation scripts.

Run:
  node scripts/validate-level-transition.cjs --runs 5 --max-depth 3 --seed 12345

Upload:
  simulation-results/level-transition-validation.zip

Runs real LevelGenerationSystem.generate, MonsterSpawner.spawn and
TreasureChestSystem.spawn with seeded random streams and an existing Player.
Checks reproducibility, valid spawn tiles, monster placement, preservation
of player identity/HP/XP/gold/equipment, and depth coverage.

This is controlled production-system lifecycle validation, NOT complete
Game.loadLevel parity. Rendering, HUD, camera, visibility, key-triggered
stairs, and full independent simulator-to-Game replay remain untested.
