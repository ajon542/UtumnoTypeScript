import { DungeonLevel } from "../dungeon/DungeonLevel";
import { TileType } from "../dungeon/Tile";
import { getStairTransition } from "./StairInteractionSystem";

export const STAIR_HALF_WIDTH = 1;
export const STAIR_APPROACH_TILES = 2;

/**
 * The dungeon stair artwork occupies a solid 3x3 footprint. Interaction is
 * allowed from any walkable tile immediately bordering that footprint.
 * Town stairs can be used from their own tile or an adjacent walkable tile.
 */
export function stairAtEntrance(level: DungeonLevel, x: number, y: number, depth: number) {
    const standing = level.getTile(x, y);
    if (!standing?.isWalkable) return null;

    if (depth === 0) {
        const onStair = getStairTransition(standing.type, depth);
        if (onStair) return onStair;
        for (let dy = -1; dy <= 1; dy++) {
            for (let dx = -1; dx <= 1; dx++) {
                if (dx === 0 && dy === 0) continue;
                const nearby = level.getTile(x + dx, y + dy);
                const transition = getStairTransition(nearby?.type, depth);
                if (transition) return transition;
            }
        }
        return null;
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
