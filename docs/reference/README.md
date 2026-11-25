# Original AngbandPlus monster references

These files are the historical M2.39.48e5 audit of AngbandPlus commit `6f7afcf`, retained as a private development reference. The source SHA256 is recorded in both audit files and the imported catalogue.

- [Full monster mechanics audit](Utumno-full-monster-mechanics-audit.md) — original spell, melee, flag and taxonomy requirements, source locations and implementation findings.
- [Full monster audit index](Utumno-full-monster-audit-index.json) — all 512 source race records and the baseline capability assessment. This is a historical snapshot, not the live activation registry.

## Current catalogue (M2.39.49a onward)

`src/data/OriginalMonsterCatalog.ts` contains source facts for all 498 dungeon and 14 town races. It preserves source IDs, names, native depths, stats, dice, ordered blows, spell frequencies, flag tokens, types, and original graphic references. It does not import source executable code, descriptions or assets. The source race ID is not the Utumno `MonsterType` enum. Omitted blow effects are represented by `null` and omitted dice by `[0, 0]`; repeated source flag tokens are retained, but the capability registry treats them as a set.

`src/data/OriginalMonsterCapabilities.ts` is the current review registry. Use it to inspect missing and partial mechanics for a race; update it alongside actual mechanic implementations and tests. A candidate is **not** an activation approval. `MONSTER_DEFINITIONS` remains the only active roster and no allocation code changed in M2.39.49a. The early roster is grandfathered: some active races have known incomplete mechanics, which remain visible in their reports.

```powershell
npm run validate:monster-catalog
npm run report:monsters -- --depth 6
npm run report:monsters -- --id 543
npm run report:monsters -- --json
```

The current review scope is native depths 1–10. The report distinguishes active races, candidates, blockers and other fidelity gaps. All unknown tokens block review. Missing spell/effect handlers, reproduction, escort mechanics, special loot quality, key advanced AI, terrain destruction and quest mechanics are hard blockers. Other missing/partial mechanics (including doors, resistances, source-specific melee methods and initial action delay) are tracked as non-blocking **development limitations**, not claims of implemented behavior. Review each race before adding it to the active roster; revisit these choices as player/terrain systems are added.

M2.39.49a identifies 38 review candidates from depths 6–10; the earlier attack/escort/reproduction-only estimate of 39 did not gate Brodda's `DROP_GOOD`. The registry also covers town-only melee methods `BEG`, `DROOL`, and `MOAN`, which were outside the dungeon-only audit counts. All 60 previously active races remain unchanged.

The original source distribution conditions and intellectual-property considerations remain relevant if the project is ever distributed. Utumno is currently a personal project, with no commercial release target.

## M2.39.49b — Projection foundation

Run `npm run validate:projection` for the new projection fixtures. `OriginalProjection.ts` provides bolt interception and shared ball/breath geometry, original damage formulae for ARROW_1, BO_COLD, BA_POIS and seven basic breaths, basic player and monster damage mitigation, and collateral damage. Source reference: AngbandPlus `src/melee2.cpp` (`bolt`, `breath`, individual spell cases) and `src/spells1.cpp` (`project`, `project_p`, `project_m`). The current roster remains unchanged; the new spells are partial, non-blocking review capabilities (46 candidates through depth 10). Original early ARROW_2 and MISSILE retain their existing direct-damage adapters until a deliberate migration. The projection engine uses Utumno's grid/LOS convention, not an exact port of the source path algorithm. Inventory destruction, acid armour erosion, light/dark terrain changes, player-origin spells and projectile presentation remain deferred. Unique collateral damage leaves at least one HP in Utumno's zero-HP death model. Monster-caused deaths generate ordinary loot without awarding player XP. The historical audit files remain unchanged.

## M2.39.49c — Utility spells

Run `npm run validate:utility-spells`. The five remaining depth 1–10 spell requirements now have partial handlers: TPORT, TELE_TO, SLOW, TRAPS and DARKNESS. Source reference: `melee2.cpp` spell cases, `spells1.cpp` teleport routines, and `spells2.cpp` trap creation and unlite_area. There are 50 depth 6–10 review candidates; no roster changes. Teleport search uses finite candidate enumeration rather than the original rejection sampling. Player relocation excludes traps, ground items, chests, stairs and occupied squares, cancels movement and refreshes the real Game presentation. Darkness persists on the affected tiles and room, preserves explored memory, and leaves a two-tile local light radius; this is an adapter, not the original MAP_GLOW and equipment illumination model. Scroll of Light can clear nearby darkness. The old separate dungeon simulator does not supply utility-spell world hooks; update or retire it before activating races using TELE_TO/TRAPS. The production Game and headless survival runtime share these hooks.

## M2.39.49d — Population and quality rewards

Run `npm run validate:population`. Reproduction follows `melee2.cpp:process_monster` and `monster.cpp:multiply_monster`: on an earned awake action, count living breeders on the floor (cap 100), count the living monsters in the parent's 3×3 square including the parent (no attempt with four or more), roll one in `8 * count`, then try up to 18 adjacent scatter positions. A successful birth consumes the action; the awake child has fresh HP, no group, and no generated treasure on death (`xtra2.cpp:get_spawned`). The same production live array is used for both renderer and pressure system. Reproduction remains gated by the current awareness and sleep adapter, and protects stair footprints and in-flight actors. Children cannot act in the birth tick. Giant white mouse and giant white rat now reproduce in the active roster.

Escort generation uses `monster.cpp:place_monster_aux`, `place_monster_okay`, and the existing FRIENDS group adapter. Up to 50 scatter attempts within source distance three and line of sight, selecting non-unique active races of the same original type and no higher native depth. ESCORTS or an escort's FRIENDS flag permits a group; no recursive escort generation. Both initial generation and reinforcement paths use the shared companion logic, and summons that disallow groups remain unchanged. Uses the existing Utumno grid/LOS and allocation adapters, not exact C++ RNG replay. Current roster has no active escort leaders; controlled fixtures exercise this path.

Quality rewards use `object.cpp:kind_is_good`, `place_object`, `m_bonus`, `a_m_aux_1/2` and `random.cpp:randnor`. Good-kind filtering retains unsupported kinds, raises allocation depth by ten, and applies positive numerical enchantments; great quality permits an additional depth-based bonus. Good quality can also roll great. All original drop-count and gold/item flags are retained. Ordinary loot is unchanged. Bullroarer now uses the quality path. Quality reward depth rolls between dungeon and native depth (ordered endpoints). Ego/artifact generation, special artifacts, full item categories, exact C++ RNG draw order and source monetary valuation remain deferred, so DROP_GOOD/DROP_GREAT are partial capabilities, not claims of full fidelity.

All 58 depth 6–10 races are now review candidates; none have been activated. The 60 active roster entries remain unchanged. Initial seeded exports are unchanged for the existing roster; gameplay benchmark traces can change due to reproduction and quality drops. The existing historical audits are unchanged.

## M2.39.49e — Activation through native depth 10

All 58 reviewed races are explicitly added to MONSTER_DEFINITIONS, preserving the numeric IDs of the original 60. The new races use catalogue statistics and existing directional placeholder assets; final art is deferred. The reviewed maximum native depth is 10, not a cap on the actual dungeon depth or a restriction on out-of-depth spawns. Fixed seeds remain reproducible within this version but may generate different encounters from older versions. The F9 toolkit shows active coverage and warns beyond the reviewed native depth. Run `npm run validate:monster-catalog` and `npm run validate:expanded-roster`. For gameplay simulation, use `simulate:survival`; the older separate `simulate:dungeon` does not model all utility-spell hooks or the production gameplay lifecycle. Known non-blocking capability gaps remain in the registry. Targeted monster spawning is reserved for a separate isolated developer arena.

### Next: isolated developer combat arena

A planned developer-only arena will run the same production combat, action clock, movement, visibility, spell, reproduction and death-handling systems as the normal dungeon. Manual F9 controls and headless simulation should share the scenario setup and telemetry schema. Scenarios should specify a reproducible gameplay seed, player starting equipment/attributes/HP, monster source ID(s), spawn position, distance and wake state. Default environment: enclosed empty floor, no random spawns, loot placement, stairs, reinforcements or incidental traps; monster-created traps, escorts and reproduction are explicit testable effects. Reset or exit must discard arena progression, items, knowledge, unique history and other arena state without modifying the original character or dungeon. Record action timestamps, positions, attacks, spells, damage, status changes, deaths, RNG seed and outcome; export structured logs suitable for repeated runs and aggregate comparisons. The arena is not implemented in this activation patch.
