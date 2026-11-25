# Utumno — Full monster mechanics audit (M2.39.48e5 baseline)

Reference: NickMcConnell-AngbandPlus-6f7afcf / dat/r_info.txt. Source SHA256: `1ee8dbccd739738717d9ce62baa750e3e111252cf2ac9e8a313c6cc2f9c11faf`.
M2.39.48e5 working tree (production code M2.39.48d; simulation-only e patches)
Private audit index, not a production-ready import. Statuses are static inspection and distinguish handler presence from fidelity. Flags labelled metadata can affect later slays, detection or rendering.

## Scope

498 dungeon races (96 unique), 14 town races; player record excluded. 60 active dungeon race IDs match the source IDs at depths 1–5. 79 distinct spell tokens, 26 melee effects, 14 melee methods, 68 flags and 69 T: classifications occur among dungeon races. Counts are distinct race records, not weighted spawn frequency.

## Spell matrix

| Spell | Family | Races | First depth | First examples | Runtime coverage |
|---|---|---:|---:|---|---|
| `ARROW_2` | Archery | 2 | 4 | novice ranger | Adapter present |
| `ARROW_1` | Archery | 1 | 6 | novice archer | Missing |
| `ARROW_4` | Archery | 2 | 30 | manticore | Missing |
| `ARROW_3` | Archery | 1 | 44 | drolem | Missing |
| `BA_POIS` | Ball | 6 | 8 | Wormtongue, Agent of Saruman | Missing |
| `BA_ACID` | Ball | 5 | 27 | Mim, Betrayer of Turin | Missing |
| `BA_COLD` | Ball | 9 | 27 | ogre mage | Missing |
| `BA_ELEC` | Ball | 4 | 32 | storm giant | Missing |
| `BA_FIRE` | Ball | 19 | 36 | bodak | Missing |
| `BA_WATE` | Ball | 8 | 39 | Waldern, King of Water | Missing |
| `BA_NETH` | Ball | 19 | 43 | The Messenger of Khamul | Missing |
| `BA_DARK` | Ball | 6 | 68 | Tselakus, the Dreadlord | Missing |
| `BA_MANA` | Ball | 7 | 71 | black reaver | Missing |
| `BO_COLD` | Bolt | 13 | 8 | Wormtongue, Agent of Saruman | Missing |
| `BO_ELEC` | Bolt | 8 | 13 | druid | Missing |
| `BO_FIRE` | Bolt | 25 | 13 | druid | Missing |
| `BO_ACID` | Bolt | 10 | 25 | pukelman | Missing |
| `BO_NETH` | Bolt | 18 | 34 | master vampire | Missing |
| `BO_ICEE` | Bolt | 6 | 36 | ice elemental | Missing |
| `BO_PLAS` | Bolt | 13 | 37 | magma elemental | Missing |
| `BO_MANA` | Bolt | 22 | 38 | Planetar | Missing |
| `BO_WATE` | Bolt | 2 | 39 | Waldern, King of Water | Missing |
| `BR_FIRE` | Breath | 37 | 8 | giant salamander | Missing |
| `BR_ACID` | Breath | 16 | 9 | baby black dragon | Missing |
| `BR_COLD` | Breath | 19 | 9 | baby white dragon | Missing |
| `BR_ELEC` | Breath | 16 | 9 | baby blue dragon | Missing |
| `BR_POIS` | Breath | 17 | 9 | baby green dragon | Missing |
| `BR_DARK` | Breath | 7 | 10 | pseudo-dragon | Missing |
| `BR_LITE` | Breath | 8 | 10 | pseudo-dragon | Missing |
| `BR_CONF` | Breath | 8 | 18 | giant bronze dragon fly | Missing |
| `BR_SOUN` | Breath | 12 | 18 | giant gold dragon fly | Missing |
| `BR_SHAR` | Breath | 10 | 20 | earth hound | Missing |
| `BR_NEXU` | Breath | 5 | 27 | nexus hound | Missing |
| `BR_CHAO` | Breath | 9 | 33 | chaos drake, balance drake | Missing |
| `BR_DISE` | Breath | 6 | 33 | chaos drake, balance drake | Missing |
| `BR_GRAV` | Breath | 4 | 35 | gravity hound | Missing |
| `BR_INER` | Breath | 3 | 35 | inertia hound | Missing |
| `BR_WALL` | Breath | 4 | 35 | impact hound | Missing |
| `BR_PLAS` | Breath | 5 | 37 | plasma vortex | Missing |
| `BR_TIME` | Breath | 4 | 38 | time vortex | Missing |
| `BR_NETH` | Breath | 9 | 40 | death drake | Missing |
| `CAUSE_1` | Direct and mental damage | 6 | 2 | novice priest | Adapter present |
| `CAUSE_2` | Direct and mental damage | 11 | 12 | priest, dark elven priest | Missing |
| `MIND_BLAST` | Direct and mental damage | 15 | 17 | Nar, the Dwarf | Missing |
| `BRAIN_SMASH` | Direct and mental damage | 20 | 28 | mind flayer | Missing |
| `CAUSE_3` | Direct and mental damage | 37 | 30 | grave wight | Missing |
| `CAUSE_4` | Direct and mental damage | 20 | 32 | Shelob, Spider of Darkness | Missing |
| `BLIND` | Status, utility and other | 92 | 2 | novice mage | Adapter present |
| `CONF` | Status, utility and other | 85 | 2 | novice mage | Adapter present |
| `HEAL` | Status, utility and other | 29 | 2 | novice priest | Adapter present |
| `MISSILE` | Status, utility and other | 7 | 2 | novice mage | Adapter present |
| `SCARE` | Status, utility and other | 114 | 2 | novice priest | Adapter present |
| `SHRIEK` | Status, utility and other | 3 | 2 | shrieker mushroom patch | Adapter present |
| `DRAIN_MANA` | Status, utility and other | 26 | 3 | yellow jelly, radiation eye | Adapter present |
| `DARKNESS` | Status, utility and other | 26 | 7 | dark elf | Missing |
| `SLOW` | Status, utility and other | 28 | 8 | Wormtongue, Agent of Saruman | Missing |
| `TRAPS` | Status, utility and other | 13 | 8 | Wormtongue, Agent of Saruman | Missing |
| `HASTE` | Status, utility and other | 10 | 13 | illusionist, druid | Missing |
| `HOLD` | Status, utility and other | 41 | 13 | illusionist, druid | Missing |
| `FORGET` | Status, utility and other | 19 | 24 | Sangahyando of Umbar, Angamaite of Umbar | Missing |
| `S_MONSTER` | Summoning | 13 | 11 | gnome mage | Missing |
| `S_SPIDER` | Summoning | 6 | 25 | dark elven druid | Missing |
| `S_MONSTERS` | Summoning | 21 | 33 | Astral Deva | Missing |
| `S_DEMON` | Summoning | 16 | 36 | bodak, demonologist | Missing |
| `S_UNDEAD` | Summoning | 22 | 36 | necromancer | Missing |
| `S_ANT` | Summoning | 1 | 37 | The Queen Ant | Missing |
| `S_ANGEL` | Summoning | 5 | 38 | Planetar | Missing |
| `S_DRAGON` | Summoning | 8 | 40 | enchantress, sorcerer | Missing |
| `S_HYDRA` | Summoning | 2 | 40 | Medusa, the Gorgon | Missing |
| `S_HOUND` | Summoning | 5 | 44 | Dwar, Dog Lord of Waw | Missing |
| `S_HI_DRAGON` | Summoning | 6 | 58 | Ancalagon the Black | Missing |
| `S_HI_UNDEAD` | Summoning | 9 | 68 | Tselakus, the Dreadlord | Missing |
| `S_WRAITH` | Summoning | 3 | 68 | Tselakus, the Dreadlord | Missing |
| `S_UNIQUE` | Summoning | 1 | 100 | Morgoth, Lord of Darkness | Missing |
| `BLINK` | Teleportation | 23 | 2 | novice mage | Adapter present |
| `TPORT` | Teleportation | 15 | 7 | lost soul | Missing |
| `TELE_TO` | Teleportation | 30 | 10 | tengu | Missing |
| `TELE_LEVEL` | Teleportation | 6 | 16 | quasit | Missing |
| `TELE_AWAY` | Teleportation | 6 | 28 | Draebor, the Imp | Missing |

Existing adapters: direct player effects rather than full source projectile simulation; limited spell status model. OriginalMonsterSpells.ts uses uniform spell choice and range/LOS, not all of melee2.cpp’s intelligent desperate selection and projection rules.

## Melee effects

| Effect | Races | First depth | First examples | Runtime coverage |
|---|---:|---:|---|---|
| `CONFUSE` | 12 | 1 | grey mushroom patch | Adapter present |
| `HURT` | 375 | 1 | grey mold, giant yellow centipede, giant white centipede, white icky thing, giant white mouse, large brown snake, small kobold, kobold, rock lizard, jackal, soldier ant, fruit bat | Adapter present |
| `PARALYZE` | 16 | 1 | floating eye | Adapter present |
| `EAT_FOOD` | 2 | 2 | blubbering icky thing | Adapter present |
| `EAT_GOLD` | 10 | 2 | novice rogue | Adapter present |
| `FIRE` | 32 | 2 | salamander | Adapter present |
| `POISON` | 40 | 2 | blubbering icky thing, white jelly | Adapter present |
| `TERRIFY` | 15 | 2 | yellow mushroom patch | Adapter present |
| `ACID` | 19 | 3 | green ooze | Adapter present |
| `LOSE_STR` | 17 | 3 | radiation eye | Adapter present |
| `COLD` | 10 | 4 | blue jelly | Adapter present |
| `EAT_ITEM` | 4 | 5 | Bullroarer the Hobbit | Adapter present |
| `UN_BONUS` | 20 | 5 | disenchanter eye | Adapter present |
| `LOSE_CON` | 2 | 6 | purple mushroom patch | Adapter present |
| `BLIND` | 7 | 7 | bloodshot eye | Adapter present |
| `LOSE_WIS` | 6 | 7 | lost soul | Adapter present |
| `EXP_10` | 1 | 12 | grape jelly | Missing |
| `LOSE_DEX` | 7 | 12 | moaning spirit | Adapter present |
| `ELEC` | 11 | 18 | energy hound | Adapter present |
| `EXP_20` | 9 | 24 | forest wight, banshee | Missing |
| `EXP_40` | 15 | 24 | vampire bat | Missing |
| `LOSE_INT` | 9 | 28 | mind flayer | Adapter present |
| `UN_POWER` | 16 | 34 | lich | Missing |
| `EXP_80` | 23 | 36 | shadow, phantom | Missing |
| `SHATTER` | 2 | 43 | Quaker, Master of Earth | Missing |
| `LOSE_ALL` | 1 | 100 | Morgoth, Lord of Darkness | Missing |

Note: `UN_POWER` explicitly throws. Other absent effects must not fall through to raw damage. Elemental inventory destruction, full sustain and stat restoration, theft custody, and source poison/paralysis timing are partial. Melee methods are recorded but their source-specific contact, cut/stun and messaging need separate fidelity work.

## Race flags

| Flag | Races | First depth | First examples | Coverage group |
|---|---:|---:|---|---|
| `DROP_60` | 76 | 1 | small kobold, kobold | core adapter |
| `FRIENDS` | 63 | 1 | jackal | core adapter |
| `NEVER_MOVE` | 31 | 1 | grey mold, grey mushroom patch, floating eye | core adapter |
| `RAND_25` | 77 | 1 | white icky thing, large brown snake | core adapter |
| `RAND_50` | 47 | 1 | giant white centipede, white icky thing, giant white mouse | core adapter |
| `DROP_90` | 46 | 2 | blubbering icky thing | core adapter |
| `FORCE_MAXHP` | 211 | 2 | Grip, Farmer Maggot's dog, Fang, Farmer Maggot's dog | core adapter |
| `UNIQUE` | 96 | 2 | Grip, Farmer Maggot's dog, Fang, Farmer Maggot's dog | core adapter |
| `DROP_1D2` | 100 | 3 | Smeagol | core adapter |
| `ONLY_GOLD` | 19 | 3 | Smeagol | core adapter |
| `DROP_2D2` | 84 | 5 | Bullroarer the Hobbit | core adapter |
| `ONLY_ITEM` | 158 | 5 | Bullroarer the Hobbit | core adapter |
| `DROP_4D2` | 90 | 16 | gelatinous cube | core adapter |
| `DROP_3D2` | 44 | 38 | mature multi-hued dragon, ancient bronze dragon | core adapter |
| `ANIMAL` | 129 | 1 | giant yellow centipede, giant white centipede, giant white mouse, large brown snake, rock lizard, jackal, soldier ant, fruit bat | metadata or future gameplay dependency |
| `EVIL` | 258 | 1 | small kobold, kobold | metadata or future gameplay dependency |
| `FEMALE` | 19 | 2 | white harpy | metadata or future gameplay dependency |
| `MALE` | 139 | 2 | novice warrior, novice rogue, novice priest, novice mage | metadata or future gameplay dependency |
| `UNDEAD` | 62 | 3 | poltergeist | metadata or future gameplay dependency |
| `ATTR_MULTI` | 20 | 5 | disenchanter eye | metadata or future gameplay dependency |
| `ORC` | 21 | 6 | snaga | metadata or future gameplay dependency |
| `DEMON` | 21 | 7 | manes | metadata or future gameplay dependency |
| `DRAGON` | 55 | 9 | baby blue dragon, baby white dragon, baby green dragon, baby black dragon, baby red dragon | metadata or future gameplay dependency |
| `ATTR_CLEAR` | 5 | 10 | clear mushroom patch | metadata or future gameplay dependency |
| `GIANT` | 15 | 13 | ogre | metadata or future gameplay dependency |
| `CHAR_CLEAR` | 2 | 14 | lurker | metadata or future gameplay dependency |
| `TROLL` | 17 | 17 | forest troll | metadata or future gameplay dependency |
| `DROP_GOOD` | 99 | 5 | Bullroarer the Hobbit | missing allocation, rewards and quests |
| `DROP_GREAT` | 8 | 8 | Wormtongue, Agent of Saruman | missing allocation, rewards and quests |
| `QUESTOR` | 4 | 50 | Durin's Bane, the Balrog of Khazad-dum | missing allocation, rewards and quests |
| `FORCE_DEPTH` | 2 | 99 | Sauron, the Sorcerer | missing allocation, rewards and quests |
| `DROP_CHOSEN` | 1 | 100 | Morgoth, Lord of Darkness | missing allocation, rewards and quests |
| `EMPTY_MIND` | 88 | 1 | grey mold, grey mushroom patch, white icky thing | missing combat and perception |
| `HURT_LITE` | 59 | 1 | floating eye | missing combat and perception |
| `IM_POIS` | 209 | 1 | grey mold, grey mushroom patch, small kobold, kobold | missing combat and perception |
| `NO_CONF` | 257 | 1 | grey mold, grey mushroom patch | missing combat and perception |
| `NO_FEAR` | 96 | 1 | grey mold, grey mushroom patch, floating eye | missing combat and perception |
| `NO_SLEEP` | 257 | 1 | grey mold, grey mushroom patch | missing combat and perception |
| `STUPID` | 29 | 1 | grey mold, grey mushroom patch | missing combat and perception |
| `WEIRD_MIND` | 45 | 1 | giant yellow centipede, giant white centipede, soldier ant | missing combat and perception |
| `IM_FIRE` | 132 | 2 | salamander | missing combat and perception |
| `COLD_BLOOD` | 97 | 3 | poltergeist | missing combat and perception |
| `IM_ACID` | 55 | 3 | green ooze | missing combat and perception |
| `IM_COLD` | 153 | 3 | poltergeist | missing combat and perception |
| `IM_ELEC` | 78 | 9 | baby blue dragon | missing combat and perception |
| `SMART` | 70 | 12 | priest, dark elven priest | missing combat and perception |
| `HURT_ROCK` | 13 | 15 | clay golem | missing combat and perception |
| `RES_WATER` | 4 | 17 | water spirit | missing combat and perception |
| `HURT_COLD` | 3 | 18 | fire spirit | missing combat and perception |
| `POWERFUL` | 70 | 21 | fire vortex, water vortex, cold vortex, energy vortex | missing combat and perception |
| `REGENERATE` | 7 | 24 | vampire bat | missing combat and perception |
| `RES_MAGIC` | 32 | 26 | Monadic Deva | missing combat and perception |
| `HURT_FIRE` | 1 | 36 | ice elemental | missing combat and perception |
| `RES_PLASMA` | 5 | 37 | plasma vortex | missing combat and perception |
| `BASH_DOOR` | 413 | 1 | giant white centipede, large brown snake, small kobold, kobold, soldier ant | missing population and terrain |
| `MULTIPLY` | 9 | 1 | giant white mouse | missing population and terrain |
| `OPEN_DOOR` | 250 | 1 | small kobold, kobold | missing population and terrain |
| `KILL_BODY` | 18 | 2 | blubbering icky thing | missing population and terrain |
| `TAKE_ITEM` | 65 | 2 | blubbering icky thing, novice rogue | missing population and terrain |
| `ESCORT` | 30 | 7 | Mughash the Kobold Lord | missing population and terrain |
| `ESCORTS` | 10 | 7 | Mughash the Kobold Lord | missing population and terrain |
| `KILL_WALL` | 3 | 16 | umber hulk | missing population and terrain |
| `MOVE_BODY` | 57 | 20 | three-headed hydra | missing population and terrain |
| `KILL_ITEM` | 14 | 33 | fire elemental, water elemental | missing population and terrain |
| `FORCE_SLEEP` | 271 | 2 | shrieker mushroom patch, novice priest, novice mage | partial adapter |
| `NEVER_BLOW` | 6 | 2 | shrieker mushroom patch | partial adapter |
| `INVISIBLE` | 47 | 3 | Smeagol, poltergeist | partial adapter |
| `PASS_WALL` | 29 | 3 | poltergeist | partial adapter |

Core adapter denotes an existing path, not identical source behavior. Metadata flags are not necessarily cosmetic: race types and alignment are required for targeted summoning, slays, detection and effects. FORCE_SLEEP source sets initial busy=100; current runtime sleep and energy initialization do not model that special delay. NEVER_BLOW is not explicitly enforced; current non-attacking races have no damaging blows.

## Taxonomy (T: field)

| Type | Races | First depth | First examples |
|---|---:|---:|---|
| `ANGEL` | 8 | 26 | Monadic Deva |
| `DEMON_MAJOR` | 11 | 38 | Erinyes |
| `DEMON_MINOR` | 9 | 7 | manes |
| `DRAGON_ANCIENT` | 8 | 38 | ancient blue dragon, ancient bronze dragon |
| `DRAGON_BABY` | 6 | 9 | baby blue dragon, baby white dragon, baby green dragon, baby black dragon, baby red dragon |
| `DRAGON_GREAT_WYRM` | 6 | 51 | Great Storm Wyrm |
| `DRAGON_MATURE` | 8 | 35 | mature white dragon |
| `DRAGON_UNIQUE` | 7 | 39 | Kavlax the Many-Headed |
| `DRAGON_UNUSUAL` | 12 | 10 | pseudo-dragon |
| `DRAGON_YOUNG` | 8 | 29 | young blue dragon, young white dragon, young green dragon, young bronze dragon |
| `ELEMENT_HOUND` | 20 | 15 | light hound, dark hound, clear hound |
| `ELEMENT_SPIRIT` | 16 | 12 | air spirit |
| `ELEMENT_VORTEX` | 10 | 21 | fire vortex, water vortex, cold vortex, energy vortex |
| `GOLEM` | 9 | 14 | flesh golem |
| `HUMANOID_D_ELF` | 7 | 7 | dark elf |
| `HUMANOID_GIANT` | 6 | 14 | hill giant |
| `HUMANOID_KOBOLD` | 4 | 1 | small kobold, kobold |
| `HUMANOID_MISC` | 13 | 3 | Smeagol, scruffy-looking hobbit |
| `HUMANOID_OGRE` | 6 | 13 | ogre |
| `HUMANOID_ORC` | 18 | 6 | snaga |
| `HUMANOID_TITAN` | 2 | 40 | lesser titan |
| `HUMANOID_TROLL` | 15 | 17 | forest troll |
| `HUMAN_MAGE` | 13 | 2 | novice mage |
| `HUMAN_MISC` | 9 | 4 | novice paladin |
| `HUMAN_PRIEST` | 5 | 2 | novice priest |
| `HUMAN_RANGER` | 2 | 4 | novice ranger |
| `HUMAN_ROGUE` | 8 | 2 | novice rogue |
| `HUMAN_WARRIOR` | 19 | 2 | novice warrior |
| `INSECT_ANT` | 9 | 1 | soldier ant |
| `INSECT_BEETLE` | 9 | 13 | giant brown beetle |
| `INSECT_CENTIPEDE` | 9 | 1 | giant yellow centipede, giant white centipede |
| `INSECT_DRAG_FLY` | 5 | 14 | giant white dragon fly |
| `INSECT_FLY` | 3 | 10 | giant fruit fly |
| `INSECT_SCORPION` | 3 | 17 | giant pink scorpion |
| `INSECT_SPIDER` | 8 | 2 | cave spider |
| `INSECT_TICK` | 2 | 10 | giant white tick |
| `LIFE_BEHOLDER` | 3 | 38 | beholder |
| `LIFE_EYE` | 4 | 1 | floating eye |
| `LIFE_FUNGI` | 14 | 1 | grey mold, grey mushroom patch |
| `LIFE_ICKY_THING` | 6 | 1 | white icky thing |
| `LIFE_JELLY_IMMOB` | 7 | 2 | white jelly |
| `LIFE_JELLY_MOB` | 4 | 13 | ochre jelly |
| `LIFE_OOZE` | 3 | 3 | green ooze |
| `LIFE_WORM` | 2 | 25 | wereworm |
| `MAMMAL_BAT` | 5 | 1 | fruit bat |
| `MAMMAL_CAT` | 5 | 2 | wild cat |
| `MAMMAL_DOG` | 12 | 1 | jackal |
| `MAMMAL_QUAD` | 4 | 29 | catoblepas |
| `MAMMAL_RODENT` | 4 | 1 | giant white mouse |
| `MIMIC` | 2 | 14 | lurker |
| `MISC` | 10 | 16 | umber hulk |
| `QUESTOR` | 2 | 99 | Sauron, the Sorcerer |
| `UNDEAD_DRUJ` | 4 | 55 | hand druj, eye druj, skull druj |
| `UNDEAD_GHOST` | 14 | 3 | poltergeist |
| `UNDEAD_LICH` | 5 | 34 | lich |
| `UNDEAD_MUMMY` | 3 | 21 | mummified orc |
| `UNDEAD_NAZGUL` | 9 | 40 | Uvatha the Horseman |
| `UNDEAD_SKELETON` | 5 | 5 | skeleton kobold |
| `UNDEAD_VAMPIRE` | 4 | 27 | vampire |
| `UNDEAD_WIGHT` | 11 | 24 | forest wight |
| `UNDEAD_ZOMBIE` | 3 | 7 | zombified kobold |
| `VERT_AMPHIB` | 4 | 2 | giant green frog, salamander |
| `VERT_BIRD` | 2 | 40 | giant roc |
| `VERT_HARPY` | 2 | 2 | white harpy |
| `VERT_HYBRID` | 7 | 11 | hippogriff |
| `VERT_HYDRA` | 7 | 20 | three-headed hydra |
| `VERT_NAGA` | 6 | 3 | black naga |
| `VERT_REPTILE` | 5 | 1 | rock lizard |
| `VERT_SNAKE` | 7 | 1 | large brown snake |

## Melee methods

| Method | Races | First depth | First examples |
|---|---:|---:|---|
| `BITE` | 196 | 1 | giant yellow centipede, giant white centipede, giant white mouse, large brown snake, rock lizard, jackal, soldier ant, fruit bat |
| `BUTT` | 5 | 29 | catoblepas |
| `CLAW` | 88 | 2 | white harpy, wild cat |
| `CRAWL` | 9 | 2 | blubbering icky thing, metallic green centipede |
| `CRUSH` | 16 | 1 | large brown snake |
| `ENGULF` | 8 | 21 | fire vortex, water vortex, cold vortex, energy vortex |
| `GAZE` | 20 | 1 | floating eye |
| `HIT` | 248 | 1 | grey mold, small kobold, kobold |
| `KICK` | 3 | 33 | mystic |
| `SPIT` | 5 | 5 | green naga |
| `SPORE` | 5 | 1 | grey mushroom patch |
| `STING` | 15 | 1 | giant yellow centipede, giant white centipede |
| `TOUCH` | 68 | 1 | white icky thing |
| `WAIL` | 10 | 12 | moaning spirit |

## Audit findings and implementation order

1. Full catalogue: preserve source IDs, T: type, flags, frequency, dice, and all native values. Keep active IDs/order and selection unchanged; separate catalogue from eligibility. Use explicit capability gates and tests for unknown tokens.
2. Correct existing gaps: FORCE_SLEEP, reproduction (nine races, first depth 1), unique lifecycle and spawn paths, visibility, existing attack adapters.
3. Depth 6–10: shared projectile/element/status/teleport layer, escort placement and reward quality; new spells total 15 distinct beyond the existing ten in this band.
4. Depth 11–20: filtered summoning (first S_MONSTER at 11), EXP_10 (12), new spell statuses and terrain behavior.
5. Depth 21–40: advanced elemental effects, melee experience drain, device drains, memory, equipment and player defensive systems; advanced monster states.
6. Depth 41–100: quest encounters, advanced summoning and artifacts. Four quests are initialized in birth.cpp at depths 50, 80, 99, 100; xtra2.cpp completes them and awards victory once all are complete. Quest staircase creation is commented out in this revision.

## Sources inspected

- Original `dat/r_info.txt`, `src/monster.cpp`, `src/melee1.cpp`, `src/melee2.cpp`, `src/spells1.cpp`, `src/birth.cpp`, `src/xtra2.cpp`, `src/consts.h`, and `README`.
- Utumno `src/data/MonsterConfig.ts`, `OriginalEarlyMonsterCatalog.ts`, `MonsterSpawnSelection.ts`, `OriginalUniqueRegistry.ts`; `src/systems/OriginalMonsterSpells.ts`, `OriginalMonsterCombat.ts`, `MonsterSystem.ts`, `MonsterSpawner.ts`, `LootSystem.ts`, `OriginalMonsterVisibility.ts`, `OriginalEnergy.ts`; `src/entities/Monster.ts` and `Player.ts`.

Static inspection only; no new production code or runtime tests executed. The companion JSON indexes all 512 race definitions (14 town and 498 dungeon). The original README and C++ headers specify educational, research and not-for-profit distribution terms; check permission and IP before redistributing source-derived content in a monetized release.
