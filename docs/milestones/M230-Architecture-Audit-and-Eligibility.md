# M2.30 — Architecture audit and ordered equipment eligibility

## Scope
This patch centralizes the existing ordered weapon and wearable-armour depth queries in `src/data/EquipmentEligibility.ts`. It also centralizes the armoury stock range-overlap query. This is an architectural refactor, not a balance change.

### Behavior contracts
- Inclusive min/max depth comparisons remain unchanged.
- Weapon and wearable armour definitions remain in their original order; no sorting or caching.
- The armoury uses overlap with depth range **1–10**, rather than eligibility at depth 10.
- No new RNG calls. Loot still selects type, definition, then weapon dice (if weapon).
- Shop inventory composition and stock randomization remain unchanged.
- Unknown/empty eligibility continues to throw at the original LootSystem call sites.

## Audit of uploaded M2.29 source

### Centralized
- `MonsterConfig.ts`: monster stats, spawn thresholds, behavior, loot and visual metadata.
- `WeaponConfig.ts` / `ArmorConfig.ts`: equipment definitions.
- `ItemFactory.ts`: item construction and two historically different copy paths.
- `ItemValuation.ts`: pricing and resale formula.
- `ShopConfig.ts`: initial shop stock and shop type mapping.

### Remaining work (not changed here)
1. `MonsterSpawner.ts` still hardcodes room-type monster-count rules and has explicit rat/goblin/orc priority logic. These are sensitive to RNG draw counts and ordering.
2. `MonsterSystem.ts` contains movement and pathfinding behavior tied to runtime state. Keep gameplay policy separate from content metadata before adding new monster abilities.
3. `src/core/Game.ts` and `src/index.ts` are large orchestration modules. Any split needs a separate runtime-parity plan and tests.
4. `src/rendering/HudRenderer.ts` and `src/rendering/DungeonRenderer.ts` are substantial UI modules; rendering extraction should not alter headless game state.
5. `Item.ts` retains unused imports from before M2.29; cleanup can be bundled with later maintenance.

## Validation
1. `npm run typecheck`
2. `npm test`
3. `npm run validate:full`
4. Reproduce 10-run M2.25.13 baseline and compare all nine artifacts.

The baseline is the authority for deterministic equivalence. This audit does not certify full browser/headless parity.
