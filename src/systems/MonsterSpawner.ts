import { DungeonLevel } from "../dungeon/DungeonLevel";
import { Monster } from "../entities/Monster";
import { rollMonsterType } from "../data/MonsterSpawnSelection";
import { rollRoomMonsterCount } from "../data/RoomContentConfig";
import { findMonsterSpawnPosition } from "./DungeonContentPlacement";
export class MonsterSpawner {
    public spawn(level: DungeonLevel, playerX: number, playerY: number): Monster[] {
        const monsters: Monster[] = [];

        // Skip the first room because the player normally
        // enters the dungeon here.
        for (let i = 1; i < level.rooms.length; i++) {
            const room = level.rooms[i];

            const monsterCount = rollRoomMonsterCount(room.type);
            if (monsterCount === null) continue;

            for (let j = 0; j < monsterCount; j++) {
                const position = findMonsterSpawnPosition(level, room, monsters, playerX, playerY);

                if (!position) {
                    continue;
                }

                const monsterType = rollMonsterType(level.depth);

                monsters.push(
                    new Monster(
                        position.x,
                        position.y,
                        monsterType,
                        level.depth
                    )
                );
            }
        }

        return monsters;
    }

}
