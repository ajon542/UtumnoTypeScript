# M2.28 — Shared Equipment and Consumable Construction

## Scope
- Introduce `src/items/ItemFactory.ts` as a shared, deterministic construction
  layer for weapons, wearable armor and consumables.
- Move consumable item definitions (Health Potion, Town Portal Scroll) to a
  shared catalog; shop stock quantities remain four and three respectively.
- Make the Weaponsmith and General Store use weapon definitions instead of
  duplicating names; retain their **specific** original damage dice rather
  than choosing a random definition option.
- Make the General Store and Armoury use the same wearable armor definitions
  as loot generation.
- Route weapon/armor monster loot construction through the same factories,
  leaving selection, eligibility and random draws in `LootSystem`.
- Add regression tests for shop composition, item options and RNG call counts.

## Explicitly unchanged
- All item names, stats, prices, equipment slots, stock ordering, and shop
  inventory sizes.
- Monster gold/equipment probabilities and drop selection.
- Weapon damage option selection and RNG order.
- Existing `Item.value` valuation rules and legacy whole-outfit armor data.
- All game/runtime/debug APIs.

## Verification
1. `npm run typecheck`
2. `npm test`
3. `npm run validate:full` — expect 18/18 PASS
4. Once at milestone completion, run standard detailed 10-run seed-12345
   reproduction and the 9-file M2.25.13 baseline comparison.

The patch is source-reviewed but has not been run against the full project
dependencies in this environment. Do not commit until validation passes.
