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
    Orc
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

export interface MonsterDefinition {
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
    }
};
