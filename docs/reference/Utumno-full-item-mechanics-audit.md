# Utumno — original item catalogue and mechanics audit (M2.39.50a)

Baseline: M2.39.49f3, reconstructed local source; original AngbandPlus revision 6f7afcf, data version v1.0a6. Static source inspection, not a runtime balance experiment. No production changes. The accompanying JSON retains every N record, source line, raw directive, numeric fields, flags and artifact-to-kind link. Source IDs are independent across the three files.

## Inventory of definitions

| Definition | Source records | Existing explicit adapters |
|---|---:|---:|
| Base kinds (`k_info.txt`) | 433 (432 excluding N:0) | 116 |
| Ego items (`e_info.txt`) | 80 | 0 |
| Artifacts (`a_info.txt`) | 113 | 0 |

These are definitions, not distinct equally probable drops. The 433 base records include gold, chests, the placeholder and special artifact bases. 396 have at least one A allocation; all 396 are already present in `OriginalObjectAllocation.ts` with matching tval and allocation pairs. 116 have explicit factories (43 weapons, 32 armour, 41 consumables); 280 allocated kinds lack these factories, including seven chest kinds already represented by a separate chest system. Gold also has separate generation. The remaining unsupported selections in `LootSystem.generateOriginalAllocatedItem` return null, not a reroll. At allocation depth <=10, 160 kinds have an eligible allocation entry, of which 74 have explicit adapters; this is a count, not a probability or a spawn guarantee. Out-of-depth selection can change the eligible pool.

## Base kinds by original tval

| Category | Records | Allocatable | Explicit adapters |
|---|---:|---:|---:|
| AMULET | 12 | 9 | 0 |
| ARROW | 2 | 2 | 0 |
| BOLT | 2 | 2 | 0 |
| BOOTS | 3 | 3 | 3 |
| BOTTLE | 1 | 1 | 0 |
| BOW | 5 | 5 | 0 |
| CHEST | 7 | 7 | 0 |
| CLOAK | 2 | 2 | 0 |
| CROWN | 4 | 3 | 0 |
| DIGGING | 6 | 6 | 0 |
| DRAG_ARMOR | 13 | 13 | 0 |
| FLASK | 1 | 1 | 0 |
| FOOD | 26 | 22 | 0 |
| GLOVES | 3 | 3 | 3 |
| GOLD | 18 | 0 | 0 |
| HAFTED | 12 | 11 | 11 |
| HARD_ARMOR | 14 | 14 | 14 |
| HELM | 5 | 5 | 5 |
| LITE | 5 | 2 | 0 |
| MAGIC_BOOK | 9 | 9 | 0 |
| PLACEHOLDER | 1 | 0 | 0 |
| POLEARM | 14 | 14 | 14 |
| POTION | 54 | 54 | 24 |
| PRAYER_BOOK | 9 | 9 | 0 |
| RING | 37 | 31 | 0 |
| ROD | 27 | 27 | 0 |
| SCROLL | 42 | 42 | 17 |
| SHIELD | 5 | 5 | 0 |
| SHOT | 2 | 2 | 0 |
| SKELETON | 8 | 8 | 0 |
| SOFT_ARMOR | 7 | 7 | 7 |
| STAFF | 30 | 30 | 0 |
| SWORD | 18 | 18 | 18 |
| WAND | 29 | 29 | 0 |

## Source schema and mechanics

- `k_info.txt`: N ID/name; G tile; I tval/sval/pval; W level/extra/weight/cost; A allocation depth/chance; P base AC, damage dice, to-hit, to-damage, to-AC; F flags. Weight is stored in tenths of a pound. W level is not necessarily the A allocation depth. Missing directives are not invented.
- `e_info.txt`: X slot/rating, W level/rarity/padding/cost, C maximum enchantment and pval modifiers, F flags. X slot values are historical raw metadata; do not map them directly to current slots. `object.cpp:a_m_aux_1/2` explicitly chooses ego IDs by category and rolls; W alone is not a universal ego allocation table.
- `a_info.txt`: I/W/P/F, fixed identity and properties; all 113 artifact tval/sval pairs resolve to exactly one base kind. Artifact IDs and kind IDs must not be conflated. 14 base kinds carry INSTA_ART; 53 artifact definitions carry ACTIVATE. The original also enforces per-character artifact creation history.

## Equipment audit

Existing source-backed equipment supports swords, hafted weapons, polearms, boots, gloves, helms, soft and hard body armour. There are no original leg armour kinds. The source uses separate bow, two ring, amulet, light, body, outer/cloak, shield, head, hands and feet slots. Utumno reserves ring/amulet/cloak/light IDs but its actual equip loop handles main hand, head/chest/hands/legs/feet and off-hand. Shields are supported as an equipment slot and starting shield, but none of the five source shield kinds has a general source-ID factory. Four crown kinds, two cloaks and thirteen dragon-scale body armours are likewise missing. The arena exposes earlier adapter items as well as original factories. Keep existing IDs and save/load compatibility during migration; do not silently replace or delete leg items until a design choice is made.

### Numeric field verification

All 43 weapon adapters match original dice, hit/damage bonuses, weight, depth and cost. All 32 armour adapters match source total AC (base AC + inherent to-AC), hit adjustment, depth and cost. Six flatten a nonzero inherent to-AC into the base AC field:

| Source ID | Kind | Base AC | Inherent to-AC | Current combined defence |
|---:|---|---:|---:|---:|
| 90 | Dragon-Helm | 8 | +5 | 13 |
| 102 | Filthy Rag | 1 | -1 | 0 |
| 110 | Suit Of Rusty Chainmail | 14 | -8 | 6 |
| 118 | Suit Of Adamantite Plate Mail | 40 | +10 | 50 |
| 119 | Suit Of Mithril Plate Mail | 35 | +10 | 45 |
| 120 | Suit Of Mithril Chainmail | 28 | +10 | 38 |

These initial totals are correct, but `createOriginalArmorKind` records the combined value as originalBaseDefense; disenchantment consequently cannot remove the inherent positive to-AC component. Distinguish base AC, rolled/inherent to-AC, and final displayed AC. Starting Chain Mail and Small Metal Shield match source kinds 109 and 130 numerically but lack originalKindId in `PlayerCreationSystem`; food (21) and torch (346) are inventory-only supplies, without source IDs or hunger/fuel behaviour.

## Magic and item creation

| Mechanic | Original | Current gap |
|---|---|---|
| Normal/good/great/cursed | `object.cpp:apply_magic`: good chance min(depth+10,75)%, great conditional min(floor(good/2),20)%; on failed good roll a separate cursed roll, then severe curse roll | Normal drops use simpler positive bonus probability; forced quality uses source-shaped numerical bonus but no curse/ego/artifact generation |
| Weapon enchantment | `a_m_aux_1`: independent hit/damage rolls, additional great rolls and possible extra dice; negative bonuses and curse flags | Normal hit/damage share one positive roll; no full curse or dice-boost pipeline |
| Armour enchantment | `a_m_aux_2`: base AC separate from to-AC, positive and negative rolls | Combined defence, no complete curse pipeline |
| Ego items | Category-specific explicit selection, extra random powers, creation caps | 80 definitions absent from production generation |
| Artifacts | Special-artifact roll; normal artifact matching tval/sval, rarity and depth; once-created state; special boss rewards | 113 definitions absent from production generation; Item.originalArtifact currently a disenchantment marker, not artifact identity |
| Jewelry | `a_m_aux_3`: pval, stat, speed, AC/hit/damage rolls and curses | No ring/amulet equip handlers |
| Devices and supplies | `a_m_aux_4`, `cmd6.cpp`: charges, cooldowns, food/fuel, activations | No wand/staff/rod, player magic, fuel or hunger pipeline |
| Identification | Kind awareness, per-instance identification, curses/bonuses, mental/full identification | Current mystery tracking limited to supported consumable kind IDs |

### Brands and slays

`cmd1.cpp` damage multiplier starts at 1 and uses the highest applicable multiplier, not a product or sum. Animal/evil 2×; undead/demon/orc/troll/giant/dragon 3×; kill dragon 5×. Acid/electricity/fire/cold/poison brands 3× unless immune, with fire/cold vulnerability 5×. Source applies these to weapon/ammunition dice damage, before subsequent bonuses; validate ordering in the complete melee call before implementing. Use actual RF3 flags, not name matching. Preserve ordinary damage against immune targets. No current equipment-linked brands/slays.

### Player properties

Player.statusDefenses already has manually settable elemental resistances, immunities, temporary opposition, Free Action, Feather Fall, See Invisible, status resistances, disenchantment resistance and STR/DEX/CON sustains. The arena can test these, but equipment does not grant them. Some handlers are partial. Derive equipment properties from current equipped items, keeping base, equipment, temporary and arena overrides separate. Recalculate on equip, unequip, removal, import and character reset. Do not overwrite timed opposition or intrinsic stats. Pval is overloaded by type and flags; do not treat every pval as a stat increase.

## All 78 source flags

Counts overlap; a flag may appear on multiple definitions. "Underlying defense" means a player defence hook exists, not that equipment grants it. "Metadata" includes generation/knowledge flags, not a gameplay implementation.

| Flag | Base kinds | Egos | Artifacts | Current equipment coverage |
|---|---:|---:|---:|---|
| ACTIVATE | 13 | 0 | 53 | Not linked |
| AGGRAVATE | 1 | 5 | 10 | Not linked |
| BLESSED | 0 | 3 | 5 | Not linked |
| BLOWS | 0 | 1 | 4 | Not linked |
| BRAND_ACID | 0 | 2 | 0 | Not linked |
| BRAND_COLD | 0 | 2 | 13 | Not linked |
| BRAND_ELEC | 0 | 1 | 6 | Not linked |
| BRAND_FIRE | 0 | 2 | 14 | Not linked |
| BRAND_POIS | 0 | 1 | 1 | Not linked |
| CHR | 3 | 3 | 19 | Not linked |
| CON | 2 | 4 | 27 | Not linked |
| CURSED | 5 | 1 | 7 | Not linked |
| DEX | 2 | 6 | 35 | Not linked |
| DRAIN_EXP | 0 | 0 | 1 | Not linked |
| EASY_KNOW | 23 | 0 | 0 | Metadata/generation |
| FEATHER | 1 | 2 | 8 | Underlying defense, partial |
| FREE_ACT | 2 | 5 | 33 | Underlying defense, partial |
| HEAVY_CURSE | 0 | 1 | 4 | Not linked |
| HIDE_TYPE | 11 | 4 | 68 | Metadata/generation |
| HOLD_LIFE | 0 | 1 | 7 | Not linked |
| IGNORE_ACID | 39 | 13 | 0 | Not linked |
| IGNORE_COLD | 32 | 14 | 0 | Not linked |
| IGNORE_ELEC | 30 | 13 | 0 | Not linked |
| IGNORE_FIRE | 34 | 14 | 0 | Not linked |
| IMPACT | 0 | 0 | 1 | Not linked |
| IM_ACID | 0 | 0 | 4 | Underlying defense, partial |
| IM_COLD | 0 | 0 | 3 | Underlying defense, partial |
| IM_ELEC | 0 | 0 | 4 | Underlying defense, partial |
| IM_FIRE | 0 | 0 | 3 | Underlying defense, partial |
| INFRA | 0 | 1 | 6 | Not linked |
| INSTA_ART | 14 | 0 | 14 | Metadata/generation |
| INT | 2 | 5 | 19 | Not linked |
| KILL_DRAGON | 0 | 0 | 8 | Not linked |
| LITE | 0 | 1 | 17 | Not linked |
| PERMA_CURSE | 0 | 0 | 2 | Not linked |
| REGEN | 0 | 3 | 15 | Not linked |
| RES_ACID | 5 | 9 | 31 | Underlying defense, partial |
| RES_BLIND | 0 | 1 | 6 | Underlying defense, partial |
| RES_CHAOS | 4 | 0 | 8 | Not linked |
| RES_COLD | 5 | 9 | 36 | Underlying defense, partial |
| RES_CONF | 1 | 0 | 6 | Underlying defense, partial |
| RES_DARK | 3 | 0 | 12 | Underlying defense, partial |
| RES_DISEN | 2 | 0 | 7 | Underlying defense, partial |
| RES_ELEC | 3 | 9 | 24 | Underlying defense, partial |
| RES_FIRE | 5 | 9 | 39 | Underlying defense, partial |
| RES_LITE | 2 | 1 | 18 | Underlying defense, partial |
| RES_NETHER | 1 | 0 | 5 | Not linked |
| RES_NEXUS | 1 | 0 | 9 | Not linked |
| RES_POIS | 4 | 0 | 8 | Underlying defense, partial |
| RES_SHARDS | 2 | 0 | 3 | Not linked |
| RES_SOUND | 3 | 0 | 5 | Not linked |
| SEARCH | 3 | 1 | 4 | Not linked |
| SEE_INVIS | 2 | 6 | 44 | Underlying defense, partial |
| SHOW_MODS | 62 | 4 | 63 | Metadata/generation |
| SLAY_ANIMAL | 0 | 2 | 13 | Not linked |
| SLAY_DEMON | 0 | 2 | 10 | Not linked |
| SLAY_DRAGON | 0 | 2 | 5 | Not linked |
| SLAY_EVIL | 0 | 3 | 24 | Not linked |
| SLAY_GIANT | 0 | 1 | 7 | Not linked |
| SLAY_ORC | 0 | 2 | 25 | Not linked |
| SLAY_TROLL | 0 | 2 | 22 | Not linked |
| SLAY_UNDEAD | 1 | 3 | 12 | Not linked |
| SLOW_DIGEST | 2 | 0 | 14 | Not linked |
| SPEED | 1 | 3 | 8 | Not linked |
| STEALTH | 0 | 5 | 13 | Not linked |
| STR | 2 | 7 | 31 | Not linked |
| SUST_CHR | 2 | 3 | 2 | Not linked |
| SUST_CON | 2 | 2 | 5 | Underlying defense, partial |
| SUST_DEX | 2 | 2 | 7 | Underlying defense, partial |
| SUST_INT | 2 | 3 | 5 | Not linked |
| SUST_STR | 2 | 2 | 4 | Underlying defense, partial |
| SUST_WIS | 2 | 3 | 4 | Not linked |
| TELEPATHY | 1 | 1 | 8 | Not linked |
| TELEPORT | 3 | 1 | 0 | Not linked |
| TUNNEL | 6 | 1 | 1 | Not linked |
| WIS | 3 | 7 | 22 | Not linked |
| XTRA_MIGHT | 0 | 1 | 2 | Not linked |
| XTRA_SHOTS | 0 | 1 | 1 | Not linked |

## Early-game priorities and dependencies

- Eight ring kinds have allocation entries through depth 10 (searching, teleportation, slow digestion, resist fire, resist cold, feather falling, protection, aggravate monster). Rings of Resist Fire and Cold provide a natural route to the defenses already demonstrated in the baby-red-dragon arena experiment. Not all early jewelry is safe.
- Complete ordinary gear construction and slots before introducing magic. Shields and cloaks/crowns should not require an unrelated whole-outfit adapter. Keep leg slot as a deliberate Utumno decision, not a source claim.
- Implement per-instance numerical bonuses, pval, identification and curse state before egos/artifacts. Source names use grammar markers (&, ~); preserve raw data and derive display names separately.
- Implement resistance/sustain/brand/slay aggregation before enabling any generated gear that advertises those powers. A flag must not promise an unsupported effect. Dragon Scale Mail activation requires the same player-origin projection engine as other activations.
- Expand consumables in dependency order; 24/54 potions and 17/42 scrolls already have handlers, verified against original IDs/categories/values. Remaining 55 are not all equally useful or feasible yet. Food/mushrooms and devices require their own state models.
- Gold and chest systems are separate from item factories. Audit those systems separately rather than count their lack of a generic item factory as absence of gameplay.
- Shops currently use four Utumno shop types, fixed early source gear ranges, adapter staples, periodic restocks and a 50% selling margin. `object.cpp:GetValueBase/GetValueReal`, `store.cpp:price_item/store_create` contain the original unknown/known value, bonuses, charisma/owner and stock rules. Current baseValue short-circuits valuation; revisit after equipment bonuses/knowledge are correct.

## Roadmap

| Milestone | Deliverable | Acceptance check |
|---|---|---|
| 50a | This documentation-only audit and full index | Source counts, allocations, stat fields, artifact links, flag coverage verified |
| 50b | Canonical kind identity, ordinary melee/armour factories, shield/cloak/crown slots; explicit adapter migration plan | Starting outfit and shop IDs consistent; original base/bonus separation; arena export/import round trip |
| 50c | Full numeric magic and per-item knowledge/curse state | Seeded positive/negative rolls; UI and shop do not leak unknown properties; disenchantment rules |
| 50d | Equipment-linked defenses and stat aggregation | Matched arena tests; remove item reverses passive effects without affecting potion timers |
| 50e | Brands, slays, vulnerability and attack bonuses | Exact multipliers, immunity, nonstacking, matched combat |
| 50f | Jewelry and light slots; supported pval powers | Equip/unequip, two rings, illumination/fuel boundary, no unsupported powers generated |
| 50g | Ego items and capability gating | Valid base/ego pair, extra power, save/load, no phantom flags |
| 50h | Artifact identity and uniqueness, supported activations | One per character, arena isolation, chosen drops, import/export |
| 50i | Shop and economy integration | Knowledge-safe pricing, actual stock and loot distribution |
| 50j | Seeded generation and natural progression | Arena experiments, survival and manual playtesting |

Ranged combat, full devices/activations, hunger, digging and player magic require additional milestones; defer unsupported definitions rather than activating everything blindly. Some dependencies can be implemented earlier if needed.

## Validation and provenance

- Original files: dat/k_info.txt, dat/e_info.txt, dat/a_info.txt; parser semantics src/init1.cpp; type IDs and slots src/consts.h; magic and allocation src/object.cpp; brands/slays src/cmd1.cpp; activations src/cmd6.cpp; store rules src/store.cpp.
- Current files: src/data/OriginalObjectAllocation.ts, OriginalEquipment.ts, OriginalLootQuality.ts, OriginalConsumables.ts; src/items/Item.ts, ItemFactory.ts, EquipmentSlot.ts, ItemValuation.ts; src/entities/Player.ts; src/systems/LootSystem.ts, PlayerCreationSystem.ts, ItemIdentification.ts, ArenaProfile.ts, OriginalWarriorMelee.ts; src/shops/ShopConfig.ts, ShopTradePricing.ts.
- Checked unique IDs per namespace, all 396 allocation tval/pairs, all numeric fields listed above, all 41 consumable category/cost values, disjoint adapter IDs, all 113 artifact links, and the union of 78 source flags. Raw directives and source SHA256 hashes are retained in the JSON. This is static verification; no runtime, Jest or browser checks were executed for the audit.
- All source data and existing gameplay are unchanged. This audit is historical; future coverage changes should be documented separately.
