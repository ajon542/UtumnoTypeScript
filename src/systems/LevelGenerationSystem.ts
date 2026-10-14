import { DungeonGenerator } from "../dungeon/DungeonGenerator";
import { TownGenerator } from "../dungeon/TownGenerator";
import { DungeonLevel } from "../dungeon/DungeonLevel";
import { Player } from "../entities/Player";
import { TileType } from "../dungeon/Tile";
import { createStartingPlayer } from "./PlayerCreationSystem";

export class LevelGenerationSystem {
    constructor(
        private readonly dungeonGenerator: DungeonGenerator,
        private readonly townGenerator: TownGenerator
    ) {}

    generate(depth: number, enteringFrom: "up" | "down", existingPlayer?: Player): { level: DungeonLevel; player: Player } {
        const level = depth === 0
            ? this.townGenerator.generate()
            : this.dungeonGenerator.generate(60, 40, depth);
        const spawnRoom = enteringFrom === "up"
            ? level.rooms[0]
            : level.rooms[level.rooms.length - 1];
        if (!spawnRoom) {
            throw new Error("Dungeon generation produced no rooms.");
        }
        const player = existingPlayer ?? createStartingPlayer(spawnRoom.centerX, spawnRoom.centerY);
        if (depth === 0 && enteringFrom === "down") {
            const stairs = level.tiles.flat().find(tile => tile.type === TileType.StairsDown);
            if (!stairs) {
                throw new Error("Town generation produced no dungeon entrance.");
            }
            player.x = stairs.x;
            player.y = stairs.y;
        } else {
            player.x = depth === 0 ? 20 : spawnRoom.centerX;
            player.y = depth === 0 ? 19 : spawnRoom.centerY;
        }
        return { level, player };
    }
}
