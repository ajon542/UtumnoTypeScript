import { canWalkAt } from "./StairCollision";
import { DungeonLevel } from "../dungeon/DungeonLevel";
import { TileType } from "../dungeon/Tile";
import { Monster, MonsterType } from "../entities/Monster";
import { Room, RoomType } from "../dungeon/Room";
import {
    GOBLIN_MIN_DEPTH,
    GOBLIN_SPAWN_CHANCE,
    MAX_MONSTERS_PER_ROOM,
    MIN_MONSTERS_PER_ROOM,
    ORC_MIN_DEPTH,
    ORC_SPAWN_CHANCE,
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
        if (depth < GOBLIN_MIN_DEPTH) {
            return MonsterType.Rat;
        }

        const roll = Math.random();

        if (depth >= ORC_MIN_DEPTH && roll < ORC_SPAWN_CHANCE) {
            return MonsterType.Orc;
        }

        if (roll < ORC_SPAWN_CHANCE + GOBLIN_SPAWN_CHANCE) {
            return MonsterType.Goblin;
        }

        return MonsterType.Rat;
    }

    private randomInt(min: number, max: number): number {
        return Math.floor(Math.random() * (max - min + 1)) + min;
    }
}