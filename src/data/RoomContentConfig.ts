import { RoomType } from "../dungeon/Room";
import {
    MAX_MONSTERS_PER_ROOM, MIN_MONSTERS_PER_ROOM,
    ROOM_MONSTER_SPAWN_CHANCE, ROOM_CHEST_SPAWN_CHANCE
} from "../core/GameConfig";

/** Room content rules; preserve the legacy random draw order in callers. */
export interface RoomContentRule {
    readonly chestChance: number;
    readonly monsterMode: "chance-range" | "range" | "conditional-range";
    readonly monsterChance: number;
    readonly minMonsters: number;
    readonly maxMonsters: number;
}

export const ROOM_CONTENT_RULES: Readonly<Record<RoomType, Readonly<RoomContentRule>>> = {
    [RoomType.Ordinary]: {
        chestChance: ROOM_CHEST_SPAWN_CHANCE,
        monsterMode: "chance-range", monsterChance: ROOM_MONSTER_SPAWN_CHANCE,
        minMonsters: MIN_MONSTERS_PER_ROOM, maxMonsters: MAX_MONSTERS_PER_ROOM
    },
    [RoomType.MonsterDen]: {
        chestChance: 0.05, monsterMode: "range", monsterChance: 1,
        minMonsters: 3, maxMonsters: 4
    },
    [RoomType.Guardroom]: {
        chestChance: 0.15, monsterMode: "range", monsterChance: 1,
        minMonsters: 1, maxMonsters: 2
    },
    [RoomType.TreasureChamber]: {
        chestChance: 1, monsterMode: "conditional-range", monsterChance: 0.65,
        minMonsters: 1, maxMonsters: 2
    }
};

/** One entry point for room monster counts. Do not simplify comparisons:
 * ordinary uses > and treasure uses < in the original implementation. */
export function rollRoomMonsterCount(type: RoomType, random: () => number = Math.random): number | null {
    const rule = ROOM_CONTENT_RULES[type];
    if (rule.monsterMode === "chance-range" && random() > rule.monsterChance) return null;
    if (rule.monsterMode === "conditional-range" && !(random() < rule.monsterChance)) return 0;
    return rule.minMonsters + Math.floor(random() * (rule.maxMonsters - rule.minMonsters + 1));
}

export function chestSpawnChance(type: RoomType): number {
    return ROOM_CONTENT_RULES[type].chestChance;
}
