import { ORIGINAL_EARLY_RACES } from "./OriginalEarlyMonsterCatalog";
import { ORIGINAL_MONSTER_BY_ID } from "./OriginalMonsterCatalog";
import { TILE_SIZE } from "../core/GameConfig";

// Preserve numeric IDs and iteration order: recorded simulations depend on them.
export enum MonsterType {
    GreyMold = 3, GiantYellowCentipede, GiantWhiteCentipede, WhiteIckyThing,
    GiantWhiteMouse, LargeBrownSnake, SmallKobold, Kobold,
    FloatingEye, RockLizard, GiantGreenFrog, GiantBlackAnt,
    GiantWhiteRat,
    Jackal, SoldierAnt, FruitBat, MetallicGreenCentipede, NoviceWarrior, WhiteHarpy, LargeYellowSnake, CaveSpider, WildCat, MetallicBlueCentipede, BlackNaga, GiantWhiteAnt, YellowMold, MetallicRedCentipede, CaveLizard, LargeGreySnake, LargeKobold, SkeletonKobold, GreyIckyThing, NovicePriest, NoviceMage, NoviceRanger, NovicePaladin, NoviceMagePack,
    GreyMushroomPatch, BlubberingIckyThing, NoviceRogue, YellowMushroomPatch, WhiteJelly, Salamander, GreenOoze, SpottedMushroomPatch, YellowJelly, ScruffyLookingHobbit, RadiationEye, BlueJelly, GreenNaga, BlueOoze, GreenJelly, CopperheadSnake,
    ShriekerMushroomPatch, Grip, Fang, Smeagol, Poltergeist, Bullroarer, DisenchanterEye,
    // M2.39.49e: append, never renumber existing runtime IDs.
    PurpleMushroomPatch, NovicePriestPack, NoviceWarriorPack, NoviceRoguePack, BrownMold, GiantBrownBat, NoviceArcher, Snaga, Rattlesnake,
    CaveOrc, WoodSpider, Manes, BloodshotEye, PinkNaga, PinkJelly, GiantPinkFrog, GreenIckyThing, ZombifiedKobold, LostSoul, DarkElf, NightLizard, Mughash,
    Wormtongue, Lagduf, NoviceRangerPack, GiantSalamander, GreenMold, SkeletonOrc, NovicePaladinPack, Lemure, HillOrc, Bandit,
    BloodshotIckyThing, GiantGreyRat, BlackHarpy, OrcShaman, BabyBlueDragon, BabyWhiteDragon, BabyGreenDragon, BabyBlackDragon, BabyRedDragon, GiantPinkAnt, Brodda, KingCobra,
    GiantSpider, DarkElvenMage, DarkElvenWarrior, ClearMushroomPatch, Grishnakh, GiantWhiteTick, HairyMold, DisenchanterMold, PseudoDragon, Tengu, Wolf, GiantFruitFly, Panther, Brigand,
}

export interface MonsterBlow { readonly method: string; readonly effect: string; readonly dice: readonly [number, number]; }

export interface MonsterDefinition {
    readonly originalBlows?: readonly MonsterBlow[];
    readonly originalFlags?: readonly string[];
    readonly originalSpells?: readonly string[];
    readonly originalSpellFrequency?: number;
    readonly originalSpeed?: number;
    /** Original r_info W:<level>:<rarity>:<weight>:<exp> fields. */
    readonly originalRarity?: number;
    readonly originalArmorClass?: number;
    readonly originalAwareness?: number;
    /** Original r_info I:<speed>:<hp>:<aaf>:<ac>:<sleep> final field. */
    readonly originalSleep?: number;
    readonly originalRandomMovement?: number;
    readonly name?: string;
    /** Original r_info.txt identifier for provenance. */
    readonly originalId?: number;
    readonly originalDepth?: number;
    /** AngbandPlus r_info W experience (mexp); multiplied by monster level at kill. */
    readonly originalExperience?: number;
    /** Original dice; early-fidelity mode uses these rather than the old depth scaling. */
    readonly originalHpDice?: readonly [number, number];
    readonly originalDamageDice?: readonly [number, number];
    readonly originalAttackEffect?: string;
    readonly immobile?: boolean;
    readonly spritePath: string;
    readonly spriteSize: number;
    readonly color: number;
}


/** Only for newly activated races whose source attacks are already implemented.
 * Other catalog races remain inactive until their unique flags/effects/spells work. */
function createOriginalEarlyDefinition(sourceId: number): MonsterDefinition {
    const race = ORIGINAL_EARLY_RACES[sourceId];
    const firstDamage = race.blows.find(blow => blow.dice[0] > 0)?.dice ?? [0, 0] as const;
    return {
        name: race.name, originalId: race.id, originalDepth: race.nativeDepth,
        originalExperience: race.experience, originalSpeed: race.speed,
        originalRarity: race.rarity, originalArmorClass: race.armorClass,
        originalAwareness: race.awareness, originalSleep: race.sleep,
        originalRandomMovement: race.randomMovement,
        originalBlows: race.blows, originalFlags: race.flags,
        originalSpells: race.spells, originalSpellFrequency: race.spellFrequency,
        originalHpDice: race.hpDice, originalDamageDice: firstDamage,
        originalAttackEffect: race.blows[0]?.effect,
        immobile: race.flags.includes("NEVER_MOVE"),
        spritePath: "assets/sprites/rat-down.png", spriteSize: TILE_SIZE, color: 0xcccccc,
    };
}

/** Explicitly reviewed races from the complete catalogue. The caller lists
 * each approved source ID; importing the catalogue never expands allocation. */
function createReviewedDefinition(sourceId: number): MonsterDefinition {
    const race = ORIGINAL_MONSTER_BY_ID.get(sourceId);
    if (!race || race.nativeDepth < 6 || race.nativeDepth > 10) throw new Error(`Invalid reviewed race ${sourceId}`);
    const blows = race.blows.map(blow => {
        if (blow.effect === null) throw new Error(`Unsupported empty attack effect for ${sourceId}`);
        return { method: blow.method, effect: blow.effect, dice: blow.dice };
    });
    // Temporary directional assets already preloaded in index.ts. Final art is separate.
    const racialType = race.sourceTypes[0] ?? "";
    const sprite = racialType === "HUMANOID_ORC" || racialType === "UNDEAD_SKELETON" ? "orc"
        : /^(HUMAN_|HUMANOID_|DEMON_|UNDEAD_ZOMBIE)/.test(racialType) ? "goblin" : "rat";
    return {
        name: race.name, originalId: race.id, originalDepth: race.nativeDepth,
        originalExperience: race.experience, originalSpeed: race.speed,
        originalRarity: race.rarity, originalArmorClass: race.armorClass,
        originalAwareness: race.awareness, originalSleep: race.sleep,
        originalRandomMovement: race.randomMovement, originalBlows: blows,
        originalFlags: race.flags, originalSpells: race.spells, originalSpellFrequency: race.spellFrequency,
        originalHpDice: race.hpDice, originalDamageDice: blows.find(b => b.dice[0] > 0)?.dice ?? [0, 0],
        originalAttackEffect: blows[0]?.effect, immobile: race.flags.includes("NEVER_MOVE"),
        spritePath: `assets/sprites/${sprite}-down.png`, spriteSize: TILE_SIZE, color: 0xcccccc,
    };
}

/** Active AngbandPlus race definitions; numeric IDs of imported races remain stable. */
export const MONSTER_DEFINITIONS: Readonly<Record<MonsterType, Readonly<MonsterDefinition>>> = {
    [MonsterType.GreyMold]: {
        name: 'grey mold', originalId: 15, originalDepth: 1, originalExperience: 3, originalSpeed: 110, originalRarity: 1, originalArmorClass: 1, originalAwareness: 2, originalSleep: 0, originalRandomMovement: 0,
        originalBlows: [{"method": "HIT", "effect": "HURT", "dice": [1, 4]}, {"method": "HIT", "effect": "HURT", "dice": [1, 4]}],
        originalHpDice: [1, 2], originalDamageDice: [1, 4],
        originalAttackEffect: 'HURT', immobile: true,
        spritePath: "assets/sprites/rat-down.png", spriteSize: TILE_SIZE, color: 0xcccccc,
    },
    [MonsterType.GiantYellowCentipede]: {
        name: 'giant yellow centipede', originalId: 17, originalDepth: 1, originalExperience: 2, originalSpeed: 110, originalRarity: 1, originalArmorClass: 12, originalAwareness: 8, originalSleep: 30, originalRandomMovement: 0,
        originalBlows: [{"method": "BITE", "effect": "HURT", "dice": [1, 3]}, {"method": "STING", "effect": "HURT", "dice": [1, 3]}],
        originalHpDice: [2, 6], originalDamageDice: [1, 3],
        originalAttackEffect: 'HURT', immobile: false,
        spritePath: "assets/sprites/rat-down.png", spriteSize: TILE_SIZE, color: 0xcccccc,
    },
    [MonsterType.GiantWhiteCentipede]: {
        name: 'giant white centipede', originalId: 18, originalDepth: 1, originalExperience: 2, originalSpeed: 110, originalRarity: 1, originalArmorClass: 10, originalAwareness: 7, originalSleep: 40, originalRandomMovement: 50,
        originalBlows: [{"method": "BITE", "effect": "HURT", "dice": [1, 2]}, {"method": "STING", "effect": "HURT", "dice": [1, 2]}],
        originalHpDice: [3, 5], originalDamageDice: [1, 2],
        originalAttackEffect: 'HURT', immobile: false,
        spritePath: "assets/sprites/rat-down.png", spriteSize: TILE_SIZE, color: 0xcccccc,
    },
    [MonsterType.WhiteIckyThing]: {
        name: 'white icky thing', originalId: 19, originalDepth: 1, originalExperience: 2, originalSpeed: 110, originalRarity: 1, originalArmorClass: 7, originalAwareness: 12, originalSleep: 10, originalRandomMovement: 75,
        originalBlows: [{"method": "TOUCH", "effect": "HURT", "dice": [1, 2]}],
        originalHpDice: [3, 5], originalDamageDice: [1, 2],
        originalAttackEffect: 'HURT', immobile: false,
        spritePath: "assets/sprites/rat-down.png", spriteSize: TILE_SIZE, color: 0xcccccc,
    },
    [MonsterType.GiantWhiteMouse]: {
        name: 'giant white mouse', originalId: 20, originalDepth: 1, originalExperience: 1, originalSpeed: 110, originalRarity: 1, originalArmorClass: 4, originalAwareness: 8, originalSleep: 20, originalRandomMovement: 50,
        originalBlows: [{"method": "BITE", "effect": "HURT", "dice": [1, 2]}],
        originalHpDice: [1, 3], originalDamageDice: [1, 2],
        originalAttackEffect: 'HURT', immobile: false,
        spritePath: "assets/sprites/rat-down.png", spriteSize: TILE_SIZE, color: 0xcccccc,
    },
    [MonsterType.LargeBrownSnake]: {
        name: 'large brown snake', originalId: 21, originalDepth: 1, originalExperience: 3, originalSpeed: 100, originalRarity: 1, originalArmorClass: 35, originalAwareness: 4, originalSleep: 99, originalRandomMovement: 25,
        originalBlows: [{"method": "BITE", "effect": "HURT", "dice": [1, 3]}, {"method": "CRUSH", "effect": "HURT", "dice": [1, 4]}],
        originalHpDice: [4, 6], originalDamageDice: [1, 3],
        originalAttackEffect: 'HURT', immobile: false,
        spritePath: "assets/sprites/rat-down.png", spriteSize: TILE_SIZE, color: 0xcccccc,
    },
    [MonsterType.SmallKobold]: {
        name: 'small kobold', originalId: 22, originalDepth: 1, originalExperience: 5, originalSpeed: 110, originalRarity: 1, originalArmorClass: 16, originalAwareness: 20, originalSleep: 10, originalRandomMovement: 0,
        originalBlows: [{"method": "HIT", "effect": "HURT", "dice": [1, 5]}],
        originalHpDice: [2, 7], originalDamageDice: [1, 5],
        originalAttackEffect: 'HURT', immobile: false,
        spritePath: "assets/sprites/rat-down.png", spriteSize: TILE_SIZE, color: 0xcccccc,
    },
    [MonsterType.Kobold]: {
        name: 'kobold', originalId: 23, originalDepth: 1, originalExperience: 5, originalSpeed: 110, originalRarity: 1, originalArmorClass: 16, originalAwareness: 20, originalSleep: 10, originalRandomMovement: 0,
        originalBlows: [{"method": "HIT", "effect": "HURT", "dice": [1, 6]}],
        originalHpDice: [3, 7], originalDamageDice: [1, 6],
        originalAttackEffect: 'HURT', immobile: false,
        spritePath: "assets/sprites/rat-down.png", spriteSize: TILE_SIZE, color: 0xcccccc,
    },
    [MonsterType.FloatingEye]: {
        name: 'floating eye', originalId: 25, originalDepth: 1, originalExperience: 1, originalSpeed: 110, originalRarity: 1, originalArmorClass: 6, originalAwareness: 2, originalSleep: 10, originalRandomMovement: 0,
        originalBlows: [{"method": "GAZE", "effect": "PARALYZE", "dice": [0, 0]}],
        originalHpDice: [3, 6], originalDamageDice: [0, 0],
        originalAttackEffect: 'PARALYZE', immobile: true,
        spritePath: "assets/sprites/rat-down.png", spriteSize: TILE_SIZE, color: 0xcccccc,
    },
    [MonsterType.RockLizard]: {
        name: 'rock lizard', originalId: 26, originalDepth: 1, originalExperience: 2, originalSpeed: 110, originalRarity: 1, originalArmorClass: 4, originalAwareness: 20, originalSleep: 15, originalRandomMovement: 0,
        originalBlows: [{"method": "BITE", "effect": "HURT", "dice": [1, 1]}],
        originalHpDice: [3, 4], originalDamageDice: [1, 1],
        originalAttackEffect: 'HURT', immobile: false,
        spritePath: "assets/sprites/rat-down.png", spriteSize: TILE_SIZE, color: 0xcccccc,
    },
    [MonsterType.GiantGreenFrog]: {
        name: 'giant green frog', originalId: 39, originalDepth: 2, originalExperience: 6, originalSpeed: 110, originalRarity: 1, originalArmorClass: 8, originalAwareness: 12, originalSleep: 30, originalRandomMovement: 25,
        originalBlows: [{"method": "BITE", "effect": "HURT", "dice": [1, 3]}],
        originalHpDice: [2, 8], originalDamageDice: [1, 3],
        originalAttackEffect: 'HURT', immobile: false,
        spritePath: "assets/sprites/rat-down.png", spriteSize: TILE_SIZE, color: 0xcccccc,
    },
    [MonsterType.GiantBlackAnt]: {
        name: 'giant black ant', originalId: 40, originalDepth: 2, originalExperience: 8, originalSpeed: 110, originalRarity: 1, originalArmorClass: 20, originalAwareness: 8, originalSleep: 80, originalRandomMovement: 25,
        originalBlows: [{"method": "BITE", "effect": "HURT", "dice": [1, 4]}],
        originalHpDice: [3, 6], originalDamageDice: [1, 4],
        originalAttackEffect: 'HURT', immobile: false,
        spritePath: "assets/sprites/rat-down.png", spriteSize: TILE_SIZE, color: 0xcccccc,
    },
    [MonsterType.GiantWhiteRat]: {
        name: 'giant white rat', originalId: 70, originalDepth: 4, originalExperience: 1, originalSpeed: 110, originalRarity: 1, originalArmorClass: 7, originalAwareness: 8, originalSleep: 30, originalRandomMovement: 25,
        originalBlows: [{"method": "BITE", "effect": "POISON", "dice": [1, 3]}],
        originalHpDice: [2, 2], originalDamageDice: [1, 3],
        originalAttackEffect: 'POISON', immobile: false,
        spritePath: "assets/sprites/rat-down.png", spriteSize: TILE_SIZE, color: 0xcccccc,
    },
    [MonsterType.Jackal]: createOriginalEarlyDefinition(27),
    [MonsterType.SoldierAnt]: createOriginalEarlyDefinition(28),
    [MonsterType.FruitBat]: createOriginalEarlyDefinition(29),
    [MonsterType.MetallicGreenCentipede]: createOriginalEarlyDefinition(32),
    [MonsterType.NoviceWarrior]: createOriginalEarlyDefinition(33),
    [MonsterType.WhiteHarpy]: createOriginalEarlyDefinition(42),
    [MonsterType.LargeYellowSnake]: createOriginalEarlyDefinition(47),
    [MonsterType.CaveSpider]: createOriginalEarlyDefinition(48),
    [MonsterType.WildCat]: createOriginalEarlyDefinition(49),
    [MonsterType.MetallicBlueCentipede]: createOriginalEarlyDefinition(53),
    [MonsterType.BlackNaga]: createOriginalEarlyDefinition(55),
    [MonsterType.GiantWhiteAnt]: createOriginalEarlyDefinition(60),
    [MonsterType.YellowMold]: createOriginalEarlyDefinition(61),
    [MonsterType.MetallicRedCentipede]: createOriginalEarlyDefinition(62),
    [MonsterType.CaveLizard]: createOriginalEarlyDefinition(66),
    [MonsterType.LargeGreySnake]: createOriginalEarlyDefinition(72),
    [MonsterType.LargeKobold]: createOriginalEarlyDefinition(78),
    [MonsterType.SkeletonKobold]: createOriginalEarlyDefinition(79),
    [MonsterType.GreyIckyThing]: createOriginalEarlyDefinition(80),
    // All spells of these five source races are implemented by OriginalMonsterSpells.
    [MonsterType.NovicePriest]: createOriginalEarlyDefinition(35),
    [MonsterType.NoviceMage]: createOriginalEarlyDefinition(36),
    [MonsterType.NoviceRanger]: createOriginalEarlyDefinition(67),
    [MonsterType.NovicePaladin]: createOriginalEarlyDefinition(68),
    [MonsterType.NoviceMagePack]: createOriginalEarlyDefinition(74),
    // M2.39.41c: attacks, theft and mana drain now have gameplay implementations.
    [MonsterType.GreyMushroomPatch]: createOriginalEarlyDefinition(16),
    [MonsterType.BlubberingIckyThing]: createOriginalEarlyDefinition(31),
    [MonsterType.NoviceRogue]: createOriginalEarlyDefinition(34),
    [MonsterType.YellowMushroomPatch]: createOriginalEarlyDefinition(37),
    [MonsterType.WhiteJelly]: createOriginalEarlyDefinition(38),
    [MonsterType.Salamander]: createOriginalEarlyDefinition(41),
    [MonsterType.GreenOoze]: createOriginalEarlyDefinition(51),
    [MonsterType.SpottedMushroomPatch]: createOriginalEarlyDefinition(56),
    [MonsterType.YellowJelly]: createOriginalEarlyDefinition(58),
    [MonsterType.ScruffyLookingHobbit]: createOriginalEarlyDefinition(59),
    [MonsterType.RadiationEye]: createOriginalEarlyDefinition(65),
    [MonsterType.BlueJelly]: createOriginalEarlyDefinition(69),
    [MonsterType.GreenNaga]: createOriginalEarlyDefinition(75),
    [MonsterType.BlueOoze]: createOriginalEarlyDefinition(76),
    [MonsterType.GreenJelly]: createOriginalEarlyDefinition(77),
    [MonsterType.CopperheadSnake]: createOriginalEarlyDefinition(83),
    // M2.39.41d: unique lifecycle, shrieking, pass-wall and disenchantment.
    [MonsterType.ShriekerMushroomPatch]: createOriginalEarlyDefinition(30),
    [MonsterType.Grip]: createOriginalEarlyDefinition(44),
    [MonsterType.Fang]: createOriginalEarlyDefinition(45),
    [MonsterType.Smeagol]: createOriginalEarlyDefinition(50),
    [MonsterType.Poltergeist]: createOriginalEarlyDefinition(52),
    [MonsterType.Bullroarer]: createOriginalEarlyDefinition(73),
    [MonsterType.DisenchanterEye]: createOriginalEarlyDefinition(81),
    // Reviewed native depth 6
    [MonsterType.PurpleMushroomPatch]: createReviewedDefinition(84),
    [MonsterType.NovicePriestPack]: createReviewedDefinition(85),
    [MonsterType.NoviceWarriorPack]: createReviewedDefinition(86),
    [MonsterType.NoviceRoguePack]: createReviewedDefinition(87),
    [MonsterType.BrownMold]: createReviewedDefinition(88),
    [MonsterType.GiantBrownBat]: createReviewedDefinition(89),
    [MonsterType.NoviceArcher]: createReviewedDefinition(90),
    [MonsterType.Snaga]: createReviewedDefinition(91),
    [MonsterType.Rattlesnake]: createReviewedDefinition(92),
    // Reviewed native depth 7
    [MonsterType.CaveOrc]: createReviewedDefinition(93),
    [MonsterType.WoodSpider]: createReviewedDefinition(94),
    [MonsterType.Manes]: createReviewedDefinition(95),
    [MonsterType.BloodshotEye]: createReviewedDefinition(96),
    [MonsterType.PinkNaga]: createReviewedDefinition(97),
    [MonsterType.PinkJelly]: createReviewedDefinition(98),
    [MonsterType.GiantPinkFrog]: createReviewedDefinition(99),
    [MonsterType.GreenIckyThing]: createReviewedDefinition(100),
    [MonsterType.ZombifiedKobold]: createReviewedDefinition(101),
    [MonsterType.LostSoul]: createReviewedDefinition(102),
    [MonsterType.DarkElf]: createReviewedDefinition(103),
    [MonsterType.NightLizard]: createReviewedDefinition(104),
    [MonsterType.Mughash]: createReviewedDefinition(105),
    // Reviewed native depth 8
    [MonsterType.Wormtongue]: createReviewedDefinition(106),
    [MonsterType.Lagduf]: createReviewedDefinition(107),
    [MonsterType.NoviceRangerPack]: createReviewedDefinition(109),
    [MonsterType.GiantSalamander]: createReviewedDefinition(110),
    [MonsterType.GreenMold]: createReviewedDefinition(111),
    [MonsterType.SkeletonOrc]: createReviewedDefinition(112),
    [MonsterType.NovicePaladinPack]: createReviewedDefinition(113),
    [MonsterType.Lemure]: createReviewedDefinition(114),
    [MonsterType.HillOrc]: createReviewedDefinition(115),
    [MonsterType.Bandit]: createReviewedDefinition(116),
    // Reviewed native depth 9
    [MonsterType.BloodshotIckyThing]: createReviewedDefinition(118),
    [MonsterType.GiantGreyRat]: createReviewedDefinition(119),
    [MonsterType.BlackHarpy]: createReviewedDefinition(120),
    [MonsterType.OrcShaman]: createReviewedDefinition(121),
    [MonsterType.BabyBlueDragon]: createReviewedDefinition(122),
    [MonsterType.BabyWhiteDragon]: createReviewedDefinition(123),
    [MonsterType.BabyGreenDragon]: createReviewedDefinition(124),
    [MonsterType.BabyBlackDragon]: createReviewedDefinition(125),
    [MonsterType.BabyRedDragon]: createReviewedDefinition(126),
    [MonsterType.GiantPinkAnt]: createReviewedDefinition(127),
    [MonsterType.Brodda]: createReviewedDefinition(128),
    [MonsterType.KingCobra]: createReviewedDefinition(129),
    // Reviewed native depth 10
    [MonsterType.GiantSpider]: createReviewedDefinition(130),
    [MonsterType.DarkElvenMage]: createReviewedDefinition(131),
    [MonsterType.DarkElvenWarrior]: createReviewedDefinition(133),
    [MonsterType.ClearMushroomPatch]: createReviewedDefinition(134),
    [MonsterType.Grishnakh]: createReviewedDefinition(135),
    [MonsterType.GiantWhiteTick]: createReviewedDefinition(136),
    [MonsterType.HairyMold]: createReviewedDefinition(137),
    [MonsterType.DisenchanterMold]: createReviewedDefinition(138),
    [MonsterType.PseudoDragon]: createReviewedDefinition(139),
    [MonsterType.Tengu]: createReviewedDefinition(140),
    [MonsterType.Wolf]: createReviewedDefinition(141),
    [MonsterType.GiantFruitFly]: createReviewedDefinition(142),
    [MonsterType.Panther]: createReviewedDefinition(143),
    [MonsterType.Brigand]: createReviewedDefinition(144),
};
