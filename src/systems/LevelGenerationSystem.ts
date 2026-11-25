import { originalStairArrival } from "../dungeon/OriginalStairPlacement";
import { OriginalDungeonLayout, ORIGINAL_DUNGEON_WIDTH, ORIGINAL_DUNGEON_HEIGHT } from "../dungeon/OriginalDungeonLayout";
import { TownGenerator } from "../dungeon/TownGenerator";
import { DungeonLevel } from "../dungeon/DungeonLevel";
import { Player } from "../entities/Player";
import { TileType } from "../dungeon/Tile";
import { createStartingPlayer } from "./PlayerCreationSystem";

export class LevelGenerationSystem {
    constructor(
        private readonly townGenerator: TownGenerator
    ) {}

    // Resolve the current RNG on each draw so seeded validation and real gameplay share the same path.
    private readonly originalLayout = new OriginalDungeonLayout(() => Math.random());

    generate(depth: number, enteringFrom: "up" | "down", existingPlayer?: Player): { level: DungeonLevel; player: Player } {
        const level = depth === 0
            ? this.townGenerator.generate()
            : this.originalLayout.generate(ORIGINAL_DUNGEON_WIDTH, ORIGINAL_DUNGEON_HEIGHT, depth);
        const arrival = depth > 0 ? originalStairArrival(level, enteringFrom) : { x: 20, y: 19 };
        const player = existingPlayer ?? createStartingPlayer(arrival.x, arrival.y);
        if (depth === 0 && enteringFrom === "down") {
            const stairs = level.tiles.flat().find(tile => tile.type === TileType.StairsDown);
            if (!stairs) throw new Error("Town generation produced no dungeon entrance.");
            player.x = stairs.x;
            player.y = stairs.y;
        } else {
            player.x = arrival.x;
            player.y = arrival.y;
        }
        return { level, player };
    }
}
