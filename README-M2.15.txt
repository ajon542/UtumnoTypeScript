Utumno Balance Lab M2.15 — controlled independent combat/AI/loot oracles

Extract into Utumno project root. Updates ONLY scripts/validate-independent-state.cjs.
Requires existing M2.14 simulate-dungeon.cjs and TypeScript dependency.

Run: node scripts/validate-independent-state.cjs --runs 5 --max-depth 3 --seed 12345
Upload: simulation-results/independent-state-validation.zip

Tests: production MovementSystem vs independent tile oracle; simulator movement vs checkpoints; production PlayerCombatSystem vs independent deterministic unarmed damage/cooldown/XP arithmetic; exactly one loot drop callback on kill; GroundItemSystem item drop and pickup; adjacent rat MonsterSystem tick cadence and HP against independent arithmetic. Reports first mismatch and automatically ZIPs logs.

Limits: Controlled fixtures, not a full independent replay of the dungeon bot. Does NOT independently validate randomized weapon damage, all monster AI branches, random loot generation, auto-equipping or Game.loadLevel. No src/ or src/debug/ modifications.
