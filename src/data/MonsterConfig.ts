import { ORIGINAL_EARLY_RACES } from "./OriginalEarlyMonsterCatalog";
import {
    RAT_BASE_HEALTH, RAT_BASE_DAMAGE, RAT_BASE_EXPERIENCE, RAT_ACTION_INTERVAL,
    GOBLIN_BASE_HEALTH, GOBLIN_BASE_DAMAGE, GOBLIN_BASE_EXPERIENCE, GOBLIN_ACTION_INTERVAL,
    ORC_BASE_HEALTH, ORC_BASE_DAMAGE, ORC_BASE_EXPERIENCE, ORC_ACTION_INTERVAL,
    TILE_SIZE, GOBLIN_MIN_DEPTH, GOBLIN_SPAWN_CHANCE, ORC_MIN_DEPTH, ORC_SPAWN_CHANCE
} from "../core/GameConfig";

// Preserve numeric IDs and iteration order: recorded simulations depend on them.
export enum MonsterType {
    Rat,
    Goblin,
    Orc,
    GreyMold, GiantYellowCentipede, GiantWhiteCentipede, WhiteIckyThing,
    GiantWhiteMouse, LargeBrownSnake, SmallKobold, Kobold,
    FloatingEye, RockLizard, GiantGreenFrog, GiantBlackAnt,
    GiantWhiteRat,
    Jackal, SoldierAnt, FruitBat, MetallicGreenCentipede, NoviceWarrior, WhiteHarpy, LargeYellowSnake, CaveSpider, WildCat, MetallicBlueCentipede, BlackNaga, GiantWhiteAnt, YellowMold, MetallicRedCentipede, CaveLizard, LargeGreySnake, LargeKobold, SkeletonKobold, GreyIckyThing, NovicePriest, NoviceMage, NoviceRanger, NovicePaladin, NoviceMagePack,
    GreyMushroomPatch, BlubberingIckyThing, NoviceRogue, YellowMushroomPatch, WhiteJelly, Salamander, GreenOoze, SpottedMushroomPatch, YellowJelly, ScruffyLookingHobbit, RadiationEye, BlueJelly, GreenNaga, BlueOoze, GreenJelly, CopperheadSnake,
    ShriekerMushroomPatch, Grip, Fang, Smeagol, Poltergeist, Bullroarer, DisenchanterEye
}

export interface MonsterBehavior {
    // "always" never consumes an RNG draw; "chance-once" rolls once per monster.
    readonly fleeDecision: "always" | "chance-once";
    readonly fleeBelowHealth: number;
    readonly fleeChance: number;
    // Zero disables regeneration. Positive values count fleeing actions.
    readonly regenerationEveryFleeActions: number;
    readonly recoverAtHealth: number | null;
}

export interface MonsterLoot {
    readonly goldChance: number;
    readonly minGold: number;
    readonly maxGold: number;
    readonly equipmentChance: number;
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
    readonly baseHealth: number;
    readonly baseDamage: number;
    readonly baseExperience: number;
    readonly actionInterval: number;
    readonly spritePath: string;
    readonly spriteSize: number;
    readonly color: number;
    readonly spawn: Readonly<{ minDepth: number; chance: number }>;
    readonly behavior: Readonly<MonsterBehavior>;
    readonly loot: Readonly<MonsterLoot>;
}


/** Only for newly activated races whose source attacks are already implemented.
 * Other catalog races remain inactive until their unique flags/effects/spells work. */
function createOriginalEarlyDefinition(sourceId: number): MonsterDefinition {
    const race = ORIGINAL_EARLY_RACES[sourceId];
    const [hpCount, hpSides] = race.hpDice;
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
        baseHealth: Math.floor(hpCount * (hpSides + 1) / 2),
        baseDamage: Math.floor(firstDamage[0] * (firstDamage[1] + 1) / 2),
        baseExperience: race.experience, actionInterval: 2,
        spritePath: "assets/sprites/rat-down.png", spriteSize: TILE_SIZE, color: 0xcccccc,
        spawn: { minDepth: race.nativeDepth, chance: 1 },
        behavior: { fleeDecision: "always", fleeBelowHealth: 0, fleeChance: 0, regenerationEveryFleeActions: 0, recoverAtHealth: null },
        loot: { goldChance: 0.20, minGold: 1, maxGold: 3, equipmentChance: 0.15 }
    };
}

// The existing constants remain authoritative during this behavior-preserving migration.
export const MONSTER_DEFINITIONS: Readonly<Record<MonsterType, Readonly<MonsterDefinition>>> = {
    [MonsterType.Rat]: {
        baseHealth: RAT_BASE_HEALTH, baseDamage: RAT_BASE_DAMAGE,
        baseExperience: RAT_BASE_EXPERIENCE, actionInterval: RAT_ACTION_INTERVAL,
        spritePath: "assets/sprites/rat-down.png", spriteSize: TILE_SIZE, color: 0xcc3333,
        spawn: { minDepth: 1, chance: 1 },
        behavior: { fleeDecision: "always", fleeBelowHealth: 0.25, fleeChance: 1, regenerationEveryFleeActions: 0, recoverAtHealth: null },
        loot: { goldChance: 0.20, minGold: 1, maxGold: 3, equipmentChance: 0.15 }
    },
    [MonsterType.Goblin]: {
        baseHealth: GOBLIN_BASE_HEALTH, baseDamage: GOBLIN_BASE_DAMAGE,
        baseExperience: GOBLIN_BASE_EXPERIENCE, actionInterval: GOBLIN_ACTION_INTERVAL,
        spritePath: "assets/sprites/goblin-down.png", spriteSize: TILE_SIZE * 1.5, color: 0x33aa44,
        spawn: { minDepth: GOBLIN_MIN_DEPTH, chance: GOBLIN_SPAWN_CHANCE },
        behavior: { fleeDecision: "chance-once", fleeBelowHealth: 0.4, fleeChance: 0.3, regenerationEveryFleeActions: 3, recoverAtHealth: 0.7 },
        loot: { goldChance: 0.40, minGold: 3, maxGold: 12, equipmentChance: 0.15 }
    },
    [MonsterType.Orc]: {
        baseHealth: ORC_BASE_HEALTH, baseDamage: ORC_BASE_DAMAGE,
        baseExperience: ORC_BASE_EXPERIENCE, actionInterval: ORC_ACTION_INTERVAL,
        spritePath: "assets/sprites/orc-down.png", spriteSize: TILE_SIZE * 2, color: 0x8b4513,
        spawn: { minDepth: ORC_MIN_DEPTH, chance: ORC_SPAWN_CHANCE },
        behavior: { fleeDecision: "always", fleeBelowHealth: 0.7, fleeChance: 1, regenerationEveryFleeActions: 1, recoverAtHealth: 0.9 },
        loot: { goldChance: 0.60, minGold: 10, maxGold: 25, equipmentChance: 0.15 }
    },
    [MonsterType.GreyMold]: {
        name: 'grey mold', originalId: 15, originalDepth: 1, originalExperience: 3, originalSpeed: 110, originalRarity: 1, originalArmorClass: 1, originalAwareness: 2, originalSleep: 0, originalRandomMovement: 0,
        originalBlows: [{"method": "HIT", "effect": "HURT", "dice": [1, 4]}, {"method": "HIT", "effect": "HURT", "dice": [1, 4]}],
        originalHpDice: [1, 2], originalDamageDice: [1, 4],
        originalAttackEffect: 'HURT', immobile: true,
        baseHealth: 2, baseDamage: 2, baseExperience: 2, actionInterval: 2,
        spritePath: "assets/sprites/rat-down.png", spriteSize: TILE_SIZE, color: 0xcccccc,
        spawn: { minDepth: 1, chance: 1 },
        behavior: { fleeDecision: "always", fleeBelowHealth: 0, fleeChance: 0, regenerationEveryFleeActions: 0, recoverAtHealth: null },
        loot: { goldChance: 0.20, minGold: 1, maxGold: 3, equipmentChance: 0.15 }
    },
    [MonsterType.GiantYellowCentipede]: {
        name: 'giant yellow centipede', originalId: 17, originalDepth: 1, originalExperience: 2, originalSpeed: 110, originalRarity: 1, originalArmorClass: 12, originalAwareness: 8, originalSleep: 30, originalRandomMovement: 0,
        originalBlows: [{"method": "BITE", "effect": "HURT", "dice": [1, 3]}, {"method": "STING", "effect": "HURT", "dice": [1, 3]}],
        originalHpDice: [2, 6], originalDamageDice: [1, 3],
        originalAttackEffect: 'HURT', immobile: false,
        baseHealth: 7, baseDamage: 2, baseExperience: 2, actionInterval: 2,
        spritePath: "assets/sprites/rat-down.png", spriteSize: TILE_SIZE, color: 0xcccccc,
        spawn: { minDepth: 1, chance: 1 },
        behavior: { fleeDecision: "always", fleeBelowHealth: 0, fleeChance: 0, regenerationEveryFleeActions: 0, recoverAtHealth: null },
        loot: { goldChance: 0.20, minGold: 1, maxGold: 3, equipmentChance: 0.15 }
    },
    [MonsterType.GiantWhiteCentipede]: {
        name: 'giant white centipede', originalId: 18, originalDepth: 1, originalExperience: 2, originalSpeed: 110, originalRarity: 1, originalArmorClass: 10, originalAwareness: 7, originalSleep: 40, originalRandomMovement: 50,
        originalBlows: [{"method": "BITE", "effect": "HURT", "dice": [1, 2]}, {"method": "STING", "effect": "HURT", "dice": [1, 2]}],
        originalHpDice: [3, 5], originalDamageDice: [1, 2],
        originalAttackEffect: 'HURT', immobile: false,
        baseHealth: 9, baseDamage: 2, baseExperience: 2, actionInterval: 2,
        spritePath: "assets/sprites/rat-down.png", spriteSize: TILE_SIZE, color: 0xcccccc,
        spawn: { minDepth: 1, chance: 1 },
        behavior: { fleeDecision: "always", fleeBelowHealth: 0, fleeChance: 0, regenerationEveryFleeActions: 0, recoverAtHealth: null },
        loot: { goldChance: 0.20, minGold: 1, maxGold: 3, equipmentChance: 0.15 }
    },
    [MonsterType.WhiteIckyThing]: {
        name: 'white icky thing', originalId: 19, originalDepth: 1, originalExperience: 2, originalSpeed: 110, originalRarity: 1, originalArmorClass: 7, originalAwareness: 12, originalSleep: 10, originalRandomMovement: 75,
        originalBlows: [{"method": "TOUCH", "effect": "HURT", "dice": [1, 2]}],
        originalHpDice: [3, 5], originalDamageDice: [1, 2],
        originalAttackEffect: 'HURT', immobile: false,
        baseHealth: 9, baseDamage: 2, baseExperience: 2, actionInterval: 2,
        spritePath: "assets/sprites/rat-down.png", spriteSize: TILE_SIZE, color: 0xcccccc,
        spawn: { minDepth: 1, chance: 1 },
        behavior: { fleeDecision: "always", fleeBelowHealth: 0, fleeChance: 0, regenerationEveryFleeActions: 0, recoverAtHealth: null },
        loot: { goldChance: 0.20, minGold: 1, maxGold: 3, equipmentChance: 0.15 }
    },
    [MonsterType.GiantWhiteMouse]: {
        name: 'giant white mouse', originalId: 20, originalDepth: 1, originalExperience: 1, originalSpeed: 110, originalRarity: 1, originalArmorClass: 4, originalAwareness: 8, originalSleep: 20, originalRandomMovement: 50,
        originalBlows: [{"method": "BITE", "effect": "HURT", "dice": [1, 2]}],
        originalHpDice: [1, 3], originalDamageDice: [1, 2],
        originalAttackEffect: 'HURT', immobile: false,
        baseHealth: 2, baseDamage: 2, baseExperience: 2, actionInterval: 2,
        spritePath: "assets/sprites/rat-down.png", spriteSize: TILE_SIZE, color: 0xcccccc,
        spawn: { minDepth: 1, chance: 1 },
        behavior: { fleeDecision: "always", fleeBelowHealth: 0, fleeChance: 0, regenerationEveryFleeActions: 0, recoverAtHealth: null },
        loot: { goldChance: 0.20, minGold: 1, maxGold: 3, equipmentChance: 0.15 }
    },
    [MonsterType.LargeBrownSnake]: {
        name: 'large brown snake', originalId: 21, originalDepth: 1, originalExperience: 3, originalSpeed: 100, originalRarity: 1, originalArmorClass: 35, originalAwareness: 4, originalSleep: 99, originalRandomMovement: 25,
        originalBlows: [{"method": "BITE", "effect": "HURT", "dice": [1, 3]}, {"method": "CRUSH", "effect": "HURT", "dice": [1, 4]}],
        originalHpDice: [4, 6], originalDamageDice: [1, 3],
        originalAttackEffect: 'HURT', immobile: false,
        baseHealth: 14, baseDamage: 2, baseExperience: 2, actionInterval: 3,
        spritePath: "assets/sprites/rat-down.png", spriteSize: TILE_SIZE, color: 0xcccccc,
        spawn: { minDepth: 1, chance: 1 },
        behavior: { fleeDecision: "always", fleeBelowHealth: 0, fleeChance: 0, regenerationEveryFleeActions: 0, recoverAtHealth: null },
        loot: { goldChance: 0.20, minGold: 1, maxGold: 3, equipmentChance: 0.15 }
    },
    [MonsterType.SmallKobold]: {
        name: 'small kobold', originalId: 22, originalDepth: 1, originalExperience: 5, originalSpeed: 110, originalRarity: 1, originalArmorClass: 16, originalAwareness: 20, originalSleep: 10, originalRandomMovement: 0,
        originalBlows: [{"method": "HIT", "effect": "HURT", "dice": [1, 5]}],
        originalHpDice: [2, 7], originalDamageDice: [1, 5],
        originalAttackEffect: 'HURT', immobile: false,
        baseHealth: 8, baseDamage: 3, baseExperience: 2, actionInterval: 2,
        spritePath: "assets/sprites/rat-down.png", spriteSize: TILE_SIZE, color: 0xcccccc,
        spawn: { minDepth: 1, chance: 1 },
        behavior: { fleeDecision: "always", fleeBelowHealth: 0, fleeChance: 0, regenerationEveryFleeActions: 0, recoverAtHealth: null },
        loot: { goldChance: 0.20, minGold: 1, maxGold: 3, equipmentChance: 0.15 }
    },
    [MonsterType.Kobold]: {
        name: 'kobold', originalId: 23, originalDepth: 1, originalExperience: 5, originalSpeed: 110, originalRarity: 1, originalArmorClass: 16, originalAwareness: 20, originalSleep: 10, originalRandomMovement: 0,
        originalBlows: [{"method": "HIT", "effect": "HURT", "dice": [1, 6]}],
        originalHpDice: [3, 7], originalDamageDice: [1, 6],
        originalAttackEffect: 'HURT', immobile: false,
        baseHealth: 12, baseDamage: 4, baseExperience: 2, actionInterval: 2,
        spritePath: "assets/sprites/rat-down.png", spriteSize: TILE_SIZE, color: 0xcccccc,
        spawn: { minDepth: 1, chance: 1 },
        behavior: { fleeDecision: "always", fleeBelowHealth: 0, fleeChance: 0, regenerationEveryFleeActions: 0, recoverAtHealth: null },
        loot: { goldChance: 0.20, minGold: 1, maxGold: 3, equipmentChance: 0.15 }
    },
    [MonsterType.FloatingEye]: {
        name: 'floating eye', originalId: 25, originalDepth: 1, originalExperience: 1, originalSpeed: 110, originalRarity: 1, originalArmorClass: 6, originalAwareness: 2, originalSleep: 10, originalRandomMovement: 0,
        originalBlows: [{"method": "GAZE", "effect": "PARALYZE", "dice": [0, 0]}],
        originalHpDice: [3, 6], originalDamageDice: [0, 0],
        originalAttackEffect: 'PARALYZE', immobile: true,
        baseHealth: 10, baseDamage: 0, baseExperience: 2, actionInterval: 2,
        spritePath: "assets/sprites/rat-down.png", spriteSize: TILE_SIZE, color: 0xcccccc,
        spawn: { minDepth: 1, chance: 1 },
        behavior: { fleeDecision: "always", fleeBelowHealth: 0, fleeChance: 0, regenerationEveryFleeActions: 0, recoverAtHealth: null },
        loot: { goldChance: 0.20, minGold: 1, maxGold: 3, equipmentChance: 0.15 }
    },
    [MonsterType.RockLizard]: {
        name: 'rock lizard', originalId: 26, originalDepth: 1, originalExperience: 2, originalSpeed: 110, originalRarity: 1, originalArmorClass: 4, originalAwareness: 20, originalSleep: 15, originalRandomMovement: 0,
        originalBlows: [{"method": "BITE", "effect": "HURT", "dice": [1, 1]}],
        originalHpDice: [3, 4], originalDamageDice: [1, 1],
        originalAttackEffect: 'HURT', immobile: false,
        baseHealth: 8, baseDamage: 1, baseExperience: 2, actionInterval: 2,
        spritePath: "assets/sprites/rat-down.png", spriteSize: TILE_SIZE, color: 0xcccccc,
        spawn: { minDepth: 1, chance: 1 },
        behavior: { fleeDecision: "always", fleeBelowHealth: 0, fleeChance: 0, regenerationEveryFleeActions: 0, recoverAtHealth: null },
        loot: { goldChance: 0.20, minGold: 1, maxGold: 3, equipmentChance: 0.15 }
    },
    [MonsterType.GiantGreenFrog]: {
        name: 'giant green frog', originalId: 39, originalDepth: 2, originalExperience: 6, originalSpeed: 110, originalRarity: 1, originalArmorClass: 8, originalAwareness: 12, originalSleep: 30, originalRandomMovement: 25,
        originalBlows: [{"method": "BITE", "effect": "HURT", "dice": [1, 3]}],
        originalHpDice: [2, 8], originalDamageDice: [1, 3],
        originalAttackEffect: 'HURT', immobile: false,
        baseHealth: 9, baseDamage: 2, baseExperience: 3, actionInterval: 2,
        spritePath: "assets/sprites/rat-down.png", spriteSize: TILE_SIZE, color: 0xcccccc,
        spawn: { minDepth: 2, chance: 1 },
        behavior: { fleeDecision: "always", fleeBelowHealth: 0, fleeChance: 0, regenerationEveryFleeActions: 0, recoverAtHealth: null },
        loot: { goldChance: 0.20, minGold: 1, maxGold: 3, equipmentChance: 0.15 }
    },
    [MonsterType.GiantBlackAnt]: {
        name: 'giant black ant', originalId: 40, originalDepth: 2, originalExperience: 8, originalSpeed: 110, originalRarity: 1, originalArmorClass: 20, originalAwareness: 8, originalSleep: 80, originalRandomMovement: 25,
        originalBlows: [{"method": "BITE", "effect": "HURT", "dice": [1, 4]}],
        originalHpDice: [3, 6], originalDamageDice: [1, 4],
        originalAttackEffect: 'HURT', immobile: false,
        baseHealth: 10, baseDamage: 2, baseExperience: 3, actionInterval: 2,
        spritePath: "assets/sprites/rat-down.png", spriteSize: TILE_SIZE, color: 0xcccccc,
        spawn: { minDepth: 2, chance: 1 },
        behavior: { fleeDecision: "always", fleeBelowHealth: 0, fleeChance: 0, regenerationEveryFleeActions: 0, recoverAtHealth: null },
        loot: { goldChance: 0.20, minGold: 1, maxGold: 3, equipmentChance: 0.15 }
    },
    [MonsterType.GiantWhiteRat]: {
        name: 'giant white rat', originalId: 70, originalDepth: 4, originalExperience: 1, originalSpeed: 110, originalRarity: 1, originalArmorClass: 7, originalAwareness: 8, originalSleep: 30, originalRandomMovement: 25,
        originalBlows: [{"method": "BITE", "effect": "POISON", "dice": [1, 3]}],
        originalHpDice: [2, 2], originalDamageDice: [1, 3],
        originalAttackEffect: 'POISON', immobile: false,
        baseHealth: 3, baseDamage: 2, baseExperience: 5, actionInterval: 2,
        spritePath: "assets/sprites/rat-down.png", spriteSize: TILE_SIZE, color: 0xcccccc,
        spawn: { minDepth: 4, chance: 1 },
        behavior: { fleeDecision: "always", fleeBelowHealth: 0, fleeChance: 0, regenerationEveryFleeActions: 0, recoverAtHealth: null },
        loot: { goldChance: 0.20, minGold: 1, maxGold: 3, equipmentChance: 0.15 }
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
};
