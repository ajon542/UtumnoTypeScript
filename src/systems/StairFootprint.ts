import { DungeonLevel } from "../dungeon/DungeonLevel";
import { TileType } from "../dungeon/Tile";
import { getStairTransition } from "./StairInteractionSystem";

export const STAIR_HALF_WIDTH = 1;
export const STAIR_APPROACH_TILES = 2;

/**
 * One shared footprint for both the E hint and the E action.
 * The three-column entrance includes the stair row and the two rows
 * immediately in front (north on the top-down map). Walking alongside
 * or behind the staircase does not trigger a prompt.
 */
export function stairAtEntrance(level: DungeonLevel, x: number, y: number, depth: number) {
    const standing = level.getTile(x, y);
    if (!standing || (standing.type !== TileType.Floor &&
        standing.type !== TileType.StairsDown && standing.type !== TileType.StairsUp)) return null;

    for (let forward = 0; forward <= STAIR_APPROACH_TILES; forward++) {
        for (let dx = -STAIR_HALF_WIDTH; dx <= STAIR_HALF_WIDTH; dx++) {
            const stair = level.getTile(x + dx, y + forward);
            const transition = getStairTransition(stair?.type, depth);
            if (transition) return transition;
        }
    }
    return null;
}
