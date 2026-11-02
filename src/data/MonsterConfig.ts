import {
    RAT_BASE_HEALTH, RAT_BASE_DAMAGE, RAT_BASE_EXPERIENCE, RAT_ACTION_INTERVAL,
    GOBLIN_BASE_HEALTH, GOBLIN_BASE_DAMAGE, GOBLIN_BASE_EXPERIENCE, GOBLIN_ACTION_INTERVAL,
    ORC_BASE_HEALTH, ORC_BASE_DAMAGE, ORC_BASE_EXPERIENCE, ORC_ACTION_INTERVAL,
    TILE_SIZE
} from "../core/GameConfig";

// Preserve numeric IDs and iteration order: recorded simulations depend on them.
export enum MonsterType {
    Rat,
    Goblin,
    Orc
}

export interface MonsterDefinition {
    readonly baseHealth: number;
    readonly baseDamage: number;
    readonly baseExperience: number;
    readonly actionInterval: number;
    readonly spritePath: string;
    readonly spriteSize: number;
    readonly color: number;
}

// The existing constants remain authoritative during this behavior-preserving migration.
export const MONSTER_DEFINITIONS: Readonly<Record<MonsterType, Readonly<MonsterDefinition>>> = {
    [MonsterType.Rat]: {
        baseHealth: RAT_BASE_HEALTH, baseDamage: RAT_BASE_DAMAGE,
        baseExperience: RAT_BASE_EXPERIENCE, actionInterval: RAT_ACTION_INTERVAL,
        spritePath: "assets/sprites/rat-down.png", spriteSize: TILE_SIZE, color: 0xcc3333
    },
    [MonsterType.Goblin]: {
        baseHealth: GOBLIN_BASE_HEALTH, baseDamage: GOBLIN_BASE_DAMAGE,
        baseExperience: GOBLIN_BASE_EXPERIENCE, actionInterval: GOBLIN_ACTION_INTERVAL,
        spritePath: "assets/sprites/goblin-down.png", spriteSize: TILE_SIZE * 1.5, color: 0x33aa44
    },
    [MonsterType.Orc]: {
        baseHealth: ORC_BASE_HEALTH, baseDamage: ORC_BASE_DAMAGE,
        baseExperience: ORC_BASE_EXPERIENCE, actionInterval: ORC_ACTION_INTERVAL,
        spritePath: "assets/sprites/orc-down.png", spriteSize: TILE_SIZE * 2, color: 0x8b4513
    }
};
