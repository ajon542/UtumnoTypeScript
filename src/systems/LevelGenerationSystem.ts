import { canWalkAt } from "./StairCollision";
import { DungeonGenerator } from "../dungeon/DungeonGenerator";
import { OriginalDungeonLayout, ORIGINAL_DUNGEON_WIDTH, ORIGINAL_DUNGEON_HEIGHT } from "../dungeon/OriginalDungeonLayout";
import { isOriginalMonsterMode } from "../data/OriginalMonsterMode";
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

    private readonly originalLayout = new OriginalDungeonLayout();

    generate(depth: number, enteringFrom: "up" | "down", existingPlayer?: Player): { level: DungeonLevel; player: Player } {
        const level = depth === 0
            ? this.townGenerator.generate()
            : isOriginalMonsterMode()
                ? this.originalLayout.generate(ORIGINAL_DUNGEON_WIDTH, ORIGINAL_DUNGEON_HEIGHT, depth)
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
        // Spawn outside the visible stairwell, within E interaction range.
        if (depth > 0) {
            const stair = level.getTile(player.x, player.y);
            if (stair?.type === TileType.StairsUp || stair?.type === TileType.StairsDown) {
                const y = player.y - 2;
                if (canWalkAt(level, player.x, y)) {
                    player.y = y;
                } else {
                    // Keep entry valid for unusual room layouts.
                    const candidates = [
                        [player.x - 2, player.y], [player.x + 2, player.y],
                        [player.x, player.y + 2], [player.x, player.y - 3]
                    ];
                    const candidate = candidates.find(([x, y]) => canWalkAt(level, x, y));
                    if (candidate) { player.x = candidate[0]; player.y = candidate[1]; }
                }
            }
        }
        return { level, player };
    }
}
