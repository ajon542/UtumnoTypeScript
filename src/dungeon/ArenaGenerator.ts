import { DungeonLevel } from "./DungeonLevel";
import { Room } from "./Room";
import { TileType, VisibilityState } from "./Tile";

/** Open training courtyard; appearance is independent of combat depth. */
export function generateArena(depth: number): DungeonLevel {
    if (!Number.isInteger(depth) || depth < 1 || depth > 100) throw new Error("Arena depth must be 1–100.");
    const level = new DungeonLevel(32, 28, depth, "courtyard");
    level.rooms.push(new Room(1, 1, level.width - 2, level.height - 2));
    for (const row of level.tiles) for (const tile of row) {
        if (tile.x > 0 && tile.y > 0 && tile.x < level.width - 1 && tile.y < level.height - 1) tile.type = TileType.Floor;
        tile.visibility = VisibilityState.Explored;
    }
    return level;
}
