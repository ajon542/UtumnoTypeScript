# M2.39.50d — Equipment-derived properties

Item instances can carry `equipmentProperties: {flags, statBonuses}`. Flags use the original property identifiers. The supported subset is listed in `src/items/EquipmentProperties.ts`; unsupported flags are rejected rather than silently accepted. Attribute bonuses are signed points in the original stat representation, additive across worn slots and bounded to the runtime's 3–18/220 range. STR and DEX feed the existing combat, attack timing, armour and theft checks. The other four attributes and all six sustains are represented; Constitution-derived HP, spellcasting and full saving-throw progression remain future work.

Intrinsic defenses and raw attributes are still stored separately. Effective defenses are derived from current worn equipment (regardless of identification); identical flags do not stack. Temporary elemental opposition retains its existing independent reduction. Removal, replacement and scenario import cannot leave stale equipment effects. Existing arena scenarios need no migration. The profile's `stats` and `defenses` are intrinsic; item snapshots carry properties. Arena state and spell telemetry report effective defenses. New gear properties are copied by item cloning and validated on import.

Elven Cloak (original kind 124) is enabled with native allocation depth 60, base AC 6, inherent +4 AC, value 4000 and RES_DARK. No randomized property generation has been introduced yet. The arena allows deliberate custom properties for testing; ego items, rings, amulets and artifacts will provide more natural sources in later milestones. Character and selected-item summaries expose identified properties only (compact lists can truncate). Full property-based pricing, more advanced resistance effects, equipment destruction and additional item activations remain deferred.

## Validation

Run `npm run validate:equipment-properties` and the existing equipment, arena and combat validators. The supplied `baby-red-dragon-equipment-fire-resistance.json` is identical to the previous fire-resistance scenario except that fire resistance is supplied by worn armour rather than the intrinsic flag. With seeds 12345–12444, both versions produced 91 wins and 9 deaths, mean received damage 72.07, and exactly matching paired combat metrics.

### Arena equipment editor (50d1)

Use **Create new gear** to apply draft modifiers relative to a factory item when granting it. Use **Edit** beside a worn item to load and change its actual hit/damage bonuses, AC bonus above original base AC, properties and knowledge/curse state in place. Apply is explicit; Reset modifiers only clears the draft and Cancel leaves the item unchanged. Edits are arena-only, can deliberately override inherent properties or curses for experiments, and produce before/after telemetry. Full seven-armour-slot profiles can be imported.
