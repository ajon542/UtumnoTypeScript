# Utumno — Original inventory, weight and encumbrance audit (M2.39.50k)

**Status:** Pre-implementation reference, 26 November 2026. Baseline: reconstructed M2.39.50j (including i2); original AngbandPlus revision 6f7afcf, data v1.0a6. No gameplay changes. Preserve this as the reference for k1–k5; do not treat proposals as implemented features.

## Design intent

Restore original inventory pressure, not an arbitrary carry cap. The player's recollection of the original game is that weight generally became a problem before slots did: dropping heavy loot to regain movement speed, choosing lighter equipment, and returning to town to sell and resupply were meaningful decisions. Weight is therefore the primary design emphasis; the original slot limit remains a separate secondary constraint. Do not prohibit pickup merely because the character is encumbered. Do not rebalance shops, monster stats or drops to compensate before measuring the restored mechanics.

## 1. Catalogue audit

Weights are integers in tenths of a pound (150 = 15.0 lb). Original `dat/k_info.txt` has 433 records including the placeholder, 432 with weight fields; `dat/a_info.txt` has 113 weighted artifact definitions. The 396 allocation records in `OriginalObjectAllocation.ts` are not an additional disjoint set of items.

| Category | Audited definitions | Existing weight fields | Matching original |
|---|---:|---:|---:|
| Melee weapons | 43 | 43 | 43 |
| Armour | 42 | 0 | — |
| Jewellery | 26 | 0 | — |
| Potions | 24 | 0 | — |
| Scrolls | 18 | 0 | — |
| Torches and lanterns | 2 | 0 | — |
| Oil and ration of food | 2 | 0 | — |
| Artifacts (including gated definitions) | 113 | 113 | 113 |
| Total | 270 | 156 | 156 |

All audited definitions have source weight data. The counts include gated artifact definitions, not a count of currently obtainable items. `OriginalEquipment.ts`, `OriginalJewellery.ts`, `OriginalConsumables.ts`, `OriginalArtifactCatalog.ts` and the light/food factories are the relevant adapters. `Item.ts` has no general weight accessor. Weapon and artifact weight data already exist for combat calculations.

Implement a canonical weight lookup by original kind ID, with an artifact-specific override. Keep the same units for combat and carrying. Audit legacy/custom items without original IDs explicitly; do not silently invent source weights or allow missing data to bypass encumbrance. Preserve weight through factories, shop stock, chest and ground loot, equipment, stack splits and Arena imports. Unsupported objects remain gated; adding a weight record does not enable generation.

## 2. Starting load

| Item (original kind ID) | Quantity | Unit lb | Total lb |
|---|---:|---:|---:|
| Broadsword (34) | 1 | 15.0 | 15.0 |
| Chain Mail (109) | 1 | 22.0 | 22.0 |
| Small Metal Shield (130) | 1 | 6.5 | 6.5 |
| Torch (346) | 5 | 3.0 | 15.0 |
| Ration of Food (21) | 5 | 1.0 | 5.0 |
| Total | | | 63.5 |

This includes the equipped torch and four spares. Other examples: dagger 1.2 lb, whip 3 lb, spear 5 lb, brass lantern 5 lb, oil 1 lb, potion 0.4 lb, scroll 0.5 lb. Ordinary equipment and consumables all contribute to weight even when unidentified. Gold is not carried as inventory objects.

## 3. Original weight and speed rules

Source: `src/player.cpp`, `CPlayer::GetTotalWeight()` sums quantity times weight across `INVEN_TOTAL`, including equipped items. `src/object.cpp`, `CItem::GetWeight()` returns artifact weight for artifacts and base kind weight otherwise. `src/xtra1.cpp`, `weight_limit()` uses `adj_str_wgt[GetStatInd(STAT_STR)] * 100` in tenths of a pound. `calc_bonuses()` subtracts the integer encumbrance penalty from speed:

```cpp
j = p_ptr->GetTotalWeight();
i = weight_limit();
if (j > i/2) p_ptr->set_speed(p_ptr->get_speed() - ((j - i/2) / (i/10)));
```

For implementation use integer arithmetic: `max(0, floor((weight - floor(limit/2)) / floor(limit/10)))`. Use the effective Strength stat index, not the displayed stat string. Original `tables.cpp` adjustment table: STR 3–17 maps to 5–19; 18/00–09 maps to 20, increasing by 1 per exceptional 10-point band up to 30 at 18/100, then stays 30. Weight reference in pounds = adjustment × 10. It is not a hard maximum.

| Strength | Reference lb | First nonzero penalty lb |
|---|---:|---:|
| 10 | 120 | 72 |
| 14 | 160 | 96 |
| 17 | 190 | 114 |
| 18/00 | 200 | 120 |
| 18/30 | 230 | 138 |
| 18/50 | 250 | 150 |
| 18/90 | 290 | 174 |
| 18/100+ | 300 | 180 |

For the starting Warrior (18/30), the formula starts above 115 lb but rounds to zero until 138 lb. Illustrative effective speeds assuming normal base 110, no other modifiers:

| Carried lb | Penalty | Speed | Original energy/tick |
|---:|---:|---:|---:|
| 63.5 | 0 | 110 | 10 |
| 137.9 | 0 | 110 | 10 |
| 138 | 1 | 109 | 9 |
| 161 | 2 | 108 | 8 |
| 184 | 3 | 107 | 7 |
| 207 | 4 | 106 | 7 |
| 230 | 5 | 105 | 6 |
| 253 | 6 | 104 | 6 |
| 276 | 7 | 103 | 5 |

Energy values from `tables.cpp`, `extract_energy`. At 100 energy/action and 30 ms/tick, normal nominal interval is 300 ms; speed 108 is 375 ms, speed 105 is 500 ms (actual discrete intervals can vary with energy remainder). Integrate into existing shared action economy, not a movement-only multiplier. Recalculate on pickups, drops, purchases, sales, consumable use, equipment and effective Strength changes. Preserve haste/slow and other speed modifiers; do not apply the penalty twice. Clamp final energy-table lookup safely. Dropping weight should restore speed immediately according to the same formula.

## 4. Artifact overrides

All 113 stored artifact weights match the original. 19 differ from their matched base kind weights. Examples:

| Artifact | Base lb | Artifact lb |
|---|---:|---:|
| Aglarang | 12 | 5 |
| Celegorm | 10 | 6 |
| Eorlingas | 30 | 36 |
| Taratol | 12 | 20 |

Do not derive an artifact's weight from its base kind. Ego enchantments do not replace the original kind weight. Artifact uniqueness and capability gating remain unchanged.

## 5. Capacity and stacking

`consts.h`: `INVEN_PACK = 23`, `MAX_STACK_SIZE = 100`; `object.cpp`, `object_similar()` rejects combined quantities >= 100, so maximum compatible stack is 99. `inven_carry_okay()` allows an empty slot or compatible stack, not an overweight test. `inven_carry()` allows a temporary overflow slot for operations requiring immediate overflow handling; it is not permanent capacity.

| Mechanic | Original | Utumno j audit |
|---|---|---|
| Backpack capacity | 23 | Unlimited |
| Maximum stack | 99 | No player stack cap |
| Food/potions/scrolls | Compatible kinds can stack | Consumable stacking exists |
| Known identical weapons/armour | Stack option enabled by default | Separate player items |
| Unidentified equipment | Restricted by knowledge | Separate items |
| Light sources | Full knowledge, matching properties, no timeout | Separate items |
| Equipped gear counts toward weight | Yes | Not implemented |
| Full pack purchase/pickup | Requires available slot or compatible stack | No capacity enforcement |
| Equipment removal overflow | Resolve temporary overflow | Unlimited |
| Dropping | Supported, quantity selection | Partial implementation |

Original `object_similar()` also checks enchantment bonuses, pval, artifact/ego ID, AC, dice, known status, curse/broken state, inscriptions and discount policy. It rejects recharging items. For Utumno's fuel representation, proposed safe stacking must distinguish fuel and all relevant properties; verify exact original fuel semantics before finalising that adaptation. Never merge unique artifacts or reveal hidden properties through comparison feedback. Equip exactly one unit from a stack; the spare quantity remains in the pack. Proposed starting four identical spare torches can share a slot if compatible. Stack merges, splits and transfers must conserve item quantity, properties and total weight.

## 6. Integration map and transaction safety

| Utumno path (relative to src unless noted) | Responsibility |
|---|---|
| `items/Item.ts` | Canonical weight accessor |
| `items/ItemFactory.ts` | Preserve source IDs and properties on split/clone |
| `entities/Player.ts` | Capacity checks, stack compatibility, equip/unequip, carried weight |
| `systems/GroundItemSystem.ts` | Capacity-aware pickup; quantity drop; prevent immediate auto-repickup |
| `systems/TreasureChestSystem.ts` | Keep rewards accessible when pack cannot accept them |
| `shops/Shop.ts` | Preflight purchase capacity before debit or stock change |
| `core/Game.ts` | Shared speed integration and feedback |
| `systems/ArenaProfile.ts` | Import validation and safe handling of legacy inventories |
| `rendering/InventoryLayout.ts` | Slots, carried weight, speed penalty and drop interaction |
| `scripts/survival/` | Player-visible weight decisions and telemetry |

`Player.addItem()` currently returns void and has no capacity check; shop, chest and ground callers use it. Make transfers atomic. Rejected purchases leave gold and stock unchanged; rejected pickups remain on ground; overflowing chest rewards must not vanish. Equipping/swapping/unequipping must not duplicate or destroy items. Full packs should not reject a compatible stack that fits. Support partial or whole-stack drop selection and safe recovery of excess gear; define town/arena overflow handling explicitly. Avoid auto-pickup loops. UI should show current weight, next penalty threshold, effective speed and projected effect of dropping an item, not suggest a hard weight maximum.

## 7. Baseline evidence — M2.39.50j

Input `progression-shopping.json`: 30 runs, seed 12345, 108000 max frames, depth target 10, shopping enabled, 2 detailed runs. 20 deaths, 10 frame limits, deepest depth 9, average max depth 3.83. Original unrestricted inventory baseline retained for k5 comparison.

| Inventory snapshot metric | Result |
|---|---:|
| Mean final occupied entries | 11.93 |
| Maximum recorded occupied entries | 23 |
| Runs with at least one snapshot >=23 entries | 1/30 |

Snapshots are intermittent, not continuous maxima. The baseline has no weight metric and does not model original stack compatibility, so the slot counts cannot establish the frequency of future encumbrance. Carrying spare armour can impose substantial weight well below the slot cap. The player's experience supports prioritising the weight/speed loop, but new telemetry must establish its actual impact. No inference about underlying loot balance from bot deaths alone.

## 8. Roadmap and acceptance criteria

- **k1 — foundation:** Source-backed weight data, accessor, capacity and safe stacking. Check 432 original weighted kinds, 113 artifacts, all existing adapters; 63.5 lb starting total; artifact overrides; stack 98+1 vs 99+1; item conservation; full-pack purchases/pickups must be safe wherever capacity is enforced. Do not leave a partial enforcement path that destroys loot.
- **k2 — primary gameplay mechanic:** Original Strength-based penalty and shared energy, feedback. Test every boundary above, effective Strength changes, stacked weight, haste/slow interaction, speed restoration after dropping, movement AND melee cadence. No arbitrary hard weight limit.
- **k3 — complete inventory workflow:** Quantity-aware drops, overflow, pickup/chest behaviour and inventory interaction refinements. Verify full-pack swaps, no unintended repickup, no missing items, correct weight across transfers. Core transaction safety must already hold in k1.
- **k4 — bot:** Use only visible information. Prioritise safe retreat/resupply, compare value and utility against weight, drop unwanted heavy items, preserve emergency consumables, sell excess gear and identify promising upgrades. Record pack occupancy, weight, effective Strength/speed, encumbered duration, lost loot, drops, sales, remaining supplies and causes of death. Do not inspect hidden item effects or unseen terrain.
- **k5 — benchmark:** Repeat j's 30 seeds/settings. Compare depth reach, censored outcomes, gold ledger, equipment, consumables, town returns, drops and encumbrance. If practical, compare unchanged bot with and without inventory restrictions separately from improved bot to disentangle effects. No balance adjustment solely to make the bot succeed.

Routine validation: `npm run typecheck`, `npm test`, milestone-specific validators. No routine `npm run build`. Prefer deterministic targeted checks and short browser smoke tests; reserve long manual runs for integrated gameplay feel.

## Source references and limitations

Original: `dat/k_info.txt`, `dat/a_info.txt`, `src/consts.h` (pack/stack limits), `src/object.cpp` (GetWeight, object_similar, inven_carry_okay, inven_carry), `src/player.cpp` (GetTotalWeight), `src/tables.cpp` (adj_str_wgt, extract_energy, stacking option defaults), `src/xtra1.cpp` (weight_limit, calc_bonuses). Current code baseline is reconstructed from the prior ZIP and milestone patches, not a fresh checkout of the user's local working tree. Static inspection only; no new gameplay test performed. UI and policy proposals are design guidance, not implementation claims.
