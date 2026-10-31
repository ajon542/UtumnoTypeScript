import { DungeonLevel } from "../dungeon/DungeonLevel";
import { TileType } from "../dungeon/Tile";
import { getStairTransition } from "./StairInteractionSystem";

export const STAIR_HALF_WIDTH = 1;
export const STAIR_APPROACH_TILES = 2;

/**
 * The dungeon stair artwork occupies a solid 3x3 footprint. Interaction is
 * allowed from any walkable tile immediately bordering that footprint.
 * Town stairs retain their existing walk-on interaction.
 */
export function stairAtEntrance(level: DungeonLevel, x: number, y: number, depth: number) {
    const standing = level.getTile(x, y);
    if (!standing?.isWalkable) return null;

    if (depth === 0) {
        return getStairTransition(standing.type, depth);
    }

    for (let dy = -2; dy <= 2; dy++) {
        for (let dx = -2; dx <= 2; dx++) {
            // Adjacent to the 3x3 artwork, but not inside its blocked footprint.
            if (Math.max(Math.abs(dx), Math.abs(dy)) !== 2) continue;
            const stair = level.getTile(x + dx, y + dy);
            const transition = getStairTransition(stair?.type, depth);
            if (transition) return transition;
        }
    }
    return null;
}
