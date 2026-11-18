import { ORIGINAL_DROP_FLAGS } from "../data/OriginalPopulationData";
import { MONSTER_DEFINITIONS } from "../data/MonsterConfig";
import { isOriginalMonsterMode } from "../data/OriginalMonsterMode";
import { originalMonsterAttempts } from "../data/OriginalPopulationRules";
import { TileType } from "../dungeon/Tile";
import { canWalkAt } from "./StairCollision";
import { DungeonLevel } from "../dungeon/DungeonLevel";
import { Monster } from "../entities/Monster";
import { rollMonsterType } from "../data/MonsterSpawnSelection";
import { rollRoomMonsterCount } from "../data/RoomContentConfig";
import { findMonsterSpawnPosition } from "./DungeonContentPlacement";
export class MonsterSpawner {
    public spawn(level: DungeonLevel, playerX: number, playerY: number): Monster[] {
        const monsters: Monster[] = [];

        if (isOriginalMonsterMode()) {
            const available: {x:number;y:number}[] = [];
            for (let y = 1; y < level.height - 1; y++) {
                for (let x = 1; x < level.width - 1; x++) {
                    if (level.getTile(x, y)?.type !== TileType.Floor || !canWalkAt(level, x, y)) continue;
                    // Original alloc_monster uses a distance safeguard from the player.
                    if (Math.max(Math.abs(x - playerX), Math.abs(y - playerY)) < 5) continue;
                    available.push({x, y});
                }
            }
            const attempts = originalMonsterAttempts(level.depth);
            for (let i = 0; i < attempts && available.length; i++) {
                const index = Math.floor(Math.random() * available.length);
                const [position] = available.splice(index, 1);
                const type = rollMonsterType(level.depth);
                monsters.push(new Monster(position.x, position.y, type, level.depth));
                const sourceId = MONSTER_DEFINITIONS[type]?.originalId;
                const flags = sourceId === undefined ? [] : ORIGINAL_DROP_FLAGS[sourceId] ?? [];
                // Source r_info FRIENDS indicates a pack. Groups are constrained by
                // remaining dungeon space; avoid generating on the arrival area.
                if (flags.includes("FRIENDS")) {
                    const packSize = 1 + Math.floor(Math.random() * 4);
                    for (let member = 0; member < packSize; member++) {
                        const near = available.findIndex(p => Math.max(Math.abs(p.x-position.x), Math.abs(p.y-position.y)) <= 3);
                        if (near < 0) break;
                        const [spot] = available.splice(near, 1);
                        monsters.push(new Monster(spot.x, spot.y, type, level.depth));
                    }
                }
            }
            return monsters;
        }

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
