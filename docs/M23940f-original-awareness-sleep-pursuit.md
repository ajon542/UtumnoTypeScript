# M2.39.40f — Original Monster Awareness, Sleep and Pursuit

## Source references

- `NickMcConnell-AngbandPlus-6f7afcf/dat/r_info.txt`: monster `I` records (speed, HP dice, awareness, AC, sleep).
- `src/init1.cpp` near the `I` record parser: explicitly maps `aaf`, `ac`, `slp` in that order.
- `src/monster.cpp` `CMonster::update()`: approximate distance is `max(dx,dy)+floor(min(dx,dy)/2)`.
- `src/monster.cpp` `place_monster_one()`: initial sleep is `2 * race.sleep + randint(10 * race.sleep)` when `PM_FORCE_SLEEP`.
- `src/melee2.cpp` `process_monsters()`: racial awareness sensing ignores LOS; otherwise, monsters require line of sight within 10 tiles.
- `src/melee2.cpp` `process_monster()`: sleeping-monster notice chance and distance-dependent sleep reduction; already-awake monsters don't use a fixed last-seen timer.
- `src/cmd1.cpp`: successful player melee wakes the monster.
- `src/tables.cpp` and `src/xtra1.cpp`: Human Warrior starting stealth is 2 (0 race + 1 class + 1 baseline).

## What the patch changes

1. Corrects **all 13 currently imported original races**. Older imported `originalAwareness` was actually AC, while imported `originalArmorClass` was actually sleep. The real awareness, AC, and sleep values now match the source.
2. Adds source-driven initial sleep on dungeon-spawned original monsters. `new Monster()` remains awake by default so unit tests and manually created combat targets do not silently change behavior. **The spawner explicitly initializes sleep**, including group members.
3. Sleeping monsters wake gradually according to the AngbandPlus stealth/noise formula; a successful damaging strike wakes immediately.
4. Replaces 6-tile path-based hearing, arbitrary idle wandering, and 7-action last-seen memory with source awareness radius and LOS checks. Monsters within AAF can detect the player through walls, but must still find a traversable path to reach them.
5. Preserves original movement decisions, random movement percentages, monster energy speeds, damage dice, HP dice, spawning selection, and player movement/combat timing.

## Important balance warning

This is a **fidelity patch**, not a difficulty buff. Correcting false inflated AC values and restoring sleeping can initially make the game easier. The much larger missing difficulty source is the incomplete level 1–5 monster roster, especially depth 2+ casters, special attacks, and groups. **Do not run the next definitive difficulty playtest until that roster and its abilities are restored.** A short smoke test is appropriate now.

## Known limitations

- Stealth uses the currently supported Human Warrior's original baseline. Future modifiers from equipment, character class, skills, and aggravation still need integration.
- Sleep is initialized for dungeon-generated monsters; explicit debug-spawned monsters remain awake unless the spawner invokes `initializeOriginalSleep()`.
- Wall/door interaction behavior and source sound-flow pathfinding remain adapted to current dungeon tiles. LOS-aware sensing and terrain-respecting routing are implemented; the original movement and visibility engine is not a byte-for-byte port.
- Monster memory is not stored: source version reacts to current awareness/LOS every action. This may produce tactical differences with genuine spellcasting, doors or complex terrain, which remain later milestones.

## Short smoke test

1. Run `npm run typecheck`, `npm test`, `npm run build`.
2. Start a fresh original-mode Warrior (keep Broadsword, Chain Mail, Shield).
3. Observe that some spawned monsters remain asleep until you approach or attack.
4. Try approaching a Kobold around a corner; it can sense you inside its correct AAF=20 even without direct LOS.
5. Expect Large Brown Snake AC=35 and Giant Black Ant AC=20 in combat diagnostics—not their incorrect old 99 and 80 values.
6. Confirm eight-direction player movement and 300 ms shared clock are unchanged.

No need for an extended dungeon run yet; the depth-appropriate roster is next.
