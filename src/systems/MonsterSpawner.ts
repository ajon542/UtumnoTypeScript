import { DungeonLevel } from "../dungeon/DungeonLevel";
import { TileType } from "../dungeon/Tile";
import { Monster, MonsterType } from "../entities/Monster";
import { Room } from "../dungeon/Room";

export class MonsterSpawner {
    public spawn(level: DungeonLevel, playerX: number, playerY: number): Monster[] {
        const monsters: Monster[] = [];

        // Skip the first room because the player normally
        // enters the dungeon here.
        for (let i = 1; i < level.rooms.length; i++) {
            const room = level.rooms[i];

            // Not every room contains monsters.
            if (Math.random() > 0.5) {
                continue;
            }

            const monsterCount = this.randomInt(1, 3);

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

            if (!tile || tile.type !== TileType.Floor) {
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
        if (depth < 3) {
            return MonsterType.Rat;
        }

        return Math.random() < 0.7 ? MonsterType.Rat : MonsterType.Goblin;
    }

    private randomInt(min: number, max: number): number {
        return Math.floor(
            Math.random() * (max - min + 1)
        ) + min;
    }
}