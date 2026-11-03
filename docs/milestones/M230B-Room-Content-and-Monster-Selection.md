# M2.30B — Room content and monster selection

A larger follow-on patch to M2.30. **Apply M2.30 first**. The patch centralizes per-room monster count/chest chances and monster type selection, while keeping the original comparison operators, RNG call order, first-room skip, tile checks, and spawn attempts unchanged.

Changed: `src/data/RoomContentConfig.ts`, `src/data/MonsterSpawnSelection.ts`, `src/systems/MonsterSpawner.ts`, `src/systems/TreasureChestSystem.ts`; added `tests/RoomContentRegression.test.ts`.

Validation: run `npm run typecheck`, `npm test`, then `npm run validate:full`. Run the expensive 10-run M2.25.13 baseline comparison **once after the entire M2.30 bundle**, not separately for M2.30 and M2.30B. No baseline pass is claimed until the user's run verifies it.

Audit follow-ups: monster movement/pathfinding, chest loot economy, shop price presentation, browser/headless orchestration. These are not modified by this patch.
