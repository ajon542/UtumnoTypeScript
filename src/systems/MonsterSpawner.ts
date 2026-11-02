import { canWalkAt } from "./StairCollision";
import { DungeonLevel } from "../dungeon/DungeonLevel";
import { TileType } from "../dungeon/Tile";
import { Monster, MonsterType } from "../entities/Monster";
import { MONSTER_DEFINITIONS } from "../data/MonsterConfig";
import { Room, RoomType } from "../dungeon/Room";
import {
    MAX_MONSTERS_PER_ROOM,
    MIN_MONSTERS_PER_ROOM,
    ROOM_MONSTER_SPAWN_CHANCE
} from "../core/GameConfig";

export class MonsterSpawner {
    public spawn(level: DungeonLevel, playerX: number, playerY: number): Monster[] {
        const monsters: Monster[] = [];

        // Skip the first room because the player normally
        // enters the dungeon here.
        for (let i = 1; i < level.rooms.length; i++) {
            const room = level.rooms[i];

            let monsterCount: number;
            switch (room.type) {
                case RoomType.MonsterDen:
                    monsterCount = 3 + Math.floor(Math.random() * 2);
                    break;
                case RoomType.Guardroom:
                    monsterCount = 1 + Math.floor(Math.random() * 2);
                    break;
                case RoomType.TreasureChamber:
                    monsterCount = Math.random() < 0.65 ? 1 + Math.floor(Math.random() * 2) : 0;
                    break;
                default:
                    if (Math.random() > ROOM_MONSTER_SPAWN_CHANCE) continue;
                    monsterCount = MIN_MONSTERS_PER_ROOM + Math.floor(
                        Math.random() * (MAX_MONSTERS_PER_ROOM - MIN_MONSTERS_PER_ROOM + 1));
            }

            for (let j = 0; j < monsterCount; j++) {
                const position = this.findSpawnPosition(level, room, monsters, playerX, playerY);

                if (!position) {
                    continue;
                }

                const monsterType = this.selectMonsterType(level.depth);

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

    private findSpawnPosition(
        level: DungeonLevel,
        room: Room,
        monsters: Monster[],
        playerX: number,
        playerY: number
    ): { x: number; y: number } | undefined {
        const maxAttempts = 20;

        for (let attempt = 0; attempt < maxAttempts; attempt++) {
            const x = this.randomInt(
                room.x,
                room.x + room.width - 1
            );

            const y = this.randomInt(
                room.y,
                room.y + room.height - 1
            );

            const tile = level.getTile(x, y);

            if (!tile || tile.type !== TileType.Floor || !canWalkAt(level, x, y)) {
                continue;
            }

            if (x === playerX && y === playerY) {
                continue;
            }

            const occupied = monsters.some(
                monster =>
                    monster.x === x &&
                    monster.y === y
            );

            if (occupied) {
                continue;
            }

            return { x, y };
        }

        return undefined;
    }

    private selectMonsterType(depth: number): MonsterType {
        // Preserve the legacy no-RNG path for shallow floors.
        if (depth < MONSTER_DEFINITIONS[MonsterType.Goblin].spawn.minDepth) {
            return MonsterType.Rat;
        }

        // Exactly one roll for eligible floors. Preserve the legacy priority
        // and cumulative thresholds, including the orc chance at depths 3-5.
        const roll = Math.random();
        const orc = MONSTER_DEFINITIONS[MonsterType.Orc].spawn;
        const goblin = MONSTER_DEFINITIONS[MonsterType.Goblin].spawn;

        if (depth >= orc.minDepth && roll < orc.chance) {
            return MonsterType.Orc;
        }

        if (roll < orc.chance + goblin.chance) {
            return MonsterType.Goblin;
        }

        return MonsterType.Rat;
    }

    private randomInt(min: number, max: number): number {
        return Math.floor(Math.random() * (max - min + 1)) + min;
    }
}