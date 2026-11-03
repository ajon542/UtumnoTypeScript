import {
    CHEST_MIN_GOLD, CHEST_MAX_GOLD, CHEST_GOLD_PER_DEPTH,
    CHEST_EQUIPMENT_CHANCE
} from "../core/GameConfig";

/** Centralized chest rewards. Keep draw order: gold first, equipment chance second. */
export const CHEST_REWARD_RULES = {
    minGold: CHEST_MIN_GOLD,
    maxGold: CHEST_MAX_GOLD,
    goldPerDepth: CHEST_GOLD_PER_DEPTH,
    equipmentChance: CHEST_EQUIPMENT_CHANCE
} as const;

export function rollChestGold(depth: number, random: () => number = Math.random): number {
    const min = CHEST_REWARD_RULES.minGold + depth * CHEST_REWARD_RULES.goldPerDepth;
    const max = CHEST_REWARD_RULES.maxGold + depth * CHEST_REWARD_RULES.goldPerDepth;
    return min + Math.floor(random() * (max - min + 1));
}

export function rollChestEquipment(random: () => number = Math.random): boolean {
    return random() < CHEST_REWARD_RULES.equipmentChance;
}
