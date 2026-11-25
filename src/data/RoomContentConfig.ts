import { RoomType } from "../dungeon/Room";
import { ROOM_CHEST_SPAWN_CHANCE } from "../core/GameConfig";

/** Chest rules retained for the current dungeon. Monster population is handled
 * exclusively by MonsterSpawner and the AngbandPlus race allocator. */
const CHEST_CHANCE: Readonly<Record<RoomType,number>> = {
    [RoomType.Ordinary]: ROOM_CHEST_SPAWN_CHANCE,
    [RoomType.MonsterDen]: 0.05,
    [RoomType.Guardroom]: 0.15,
    [RoomType.TreasureChamber]: 1
};

export function chestSpawnChance(type: RoomType): number {
    return CHEST_CHANCE[type];
}
