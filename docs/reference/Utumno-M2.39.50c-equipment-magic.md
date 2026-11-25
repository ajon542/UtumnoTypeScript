# M2.39.50c — Numeric equipment magic and discovery

Production allocated loot and chest equipment now use the source `object.cpp`
`apply_magic`, `a_m_aux_1` and `a_m_aux_2` numeric power rules. Base factories
remain deterministic and known for starting equipment, shops and arena previews.
Legacy positive-only generator helpers remain for existing fixtures; they are not
used for production drops/chests. Great power gives numerical bonuses only, not
ego/artifact selection or extra damage dice. This milestone does not implement
broken-item flags, heavy/permanent curses, enchanted-item stacking, equipment
brands, magical properties, or the full store economy.

Each generated piece of equipment holds its own identification and curse state.
Warrior heavy sensing uses `player.cpp`'s level-dependent roll, skips confused
players, and skips 80% of backpack items when a sensing check succeeds. The
world check is adapted to 300ms of unpaused game time. Only `good`, `average`
and `cursed` feelings are implemented (broken/ego/artifact feelings deferred).
Identification works on backpack or equipped gear; curse removal unlocks worn
items without changing penalties. Scroll of Remove Curse (kind 180, cost 100)
is stocked in the Alchemist so early cursed items have a recovery route.

Known generated equipment uses the original numeric value formula (100 gold
per bonus point, negative armour enchantments or negative weapon hit+damage
worthless); known base shop gear retains its previous pricing. Unknown gear
uses the base kind cost at Utumno's existing 50% sale margin, rather than
revealing its hidden bonuses. Sensed curses receive no offer. Shops identify
sold items and discard worthless ones. Full valuation parity is deferred.

F9 custom gear modifiers are relative to the base kind. The normal run is
unchanged by arena actions. The arena-only sections are collapsed and inert
outside the arena; scenario transfer is separate to preserve read-only export
of normal characters and import-and-start. Older version-1 scenarios without
new equipment fields remain supported. A scenario is a loadout, not a save of
sensing clock progress or active combat.

Validation: `npm run validate:equipment-magic` and
`node scripts/validate-arena-item-browser.cjs`. Seeded dungeon layouts remain
reproducible within this version; loot RNG draw order differs from 50b.
