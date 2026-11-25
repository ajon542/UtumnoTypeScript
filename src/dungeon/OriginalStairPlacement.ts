import { DungeonLevel } from "./DungeonLevel";
import { Tile, TileType, StairFacing, STAIR_DIRECTIONS } from "./Tile";

export const ORIGINAL_STAIR_MIN = 4;
export const ORIGINAL_STAIR_MAX = 6;
type Position = { x: number; y: number };
type StairType = TileType.StairsUp | TileType.StairsDown;
const facings = Object.keys(STAIR_DIRECTIONS) as StairFacing[];

/** Only a wall with exactly one cardinal floor neighbor may become a stair.
 * This preserves all original floor tiles, even in a one-tile corridor, and
 * gives each staircase a single unambiguous entrance. All four orientations
 * are available in both directions, by design. The outer border remains wall. */
export function placeOriginalStairs(level: DungeonLevel, random: () => number): boolean {
    const candidates: {tile: Tile; facing: StairFacing; approach: Position}[] = [];
    for (let y = 1; y < level.height - 1; y++) for (let x = 1; x < level.width - 1; x++) {
        const tile = level.getTile(x, y)!;
        if (tile.type !== TileType.Wall) continue;
        const faces = facings.filter(facing => {
            const [dx, dy] = STAIR_DIRECTIONS[facing];
            return level.getTile(x + dx, y + dy)?.type === TileType.Floor;
        });
        if (faces.length !== 1) continue;
        const facing = faces[0], [dx,dy] = STAIR_DIRECTIONS[facing];
        candidates.push({tile, facing, approach: {x:x+dx, y:y+dy}});
    }
    const draw = (n: number): number => Math.min(n-1, Math.max(0, Math.floor(random()*n)));
    const used = new Set<number>();
    const selected: {tile: Tile; facing: StairFacing; type: StairType}[] = [];
    for (const type of [TileType.StairsDown, TileType.StairsUp] as const) {
        const target = ORIGINAL_STAIR_MIN + draw(ORIGINAL_STAIR_MAX-ORIGINAL_STAIR_MIN+1);
        let count = 0;
        while (candidates.length && count < target) {
            const i = draw(candidates.length), {tile,facing,approach} = candidates[i];
            candidates[i] = candidates[candidates.length-1]; candidates.pop();
            const key = approach.y*level.width + approach.x;
            if (used.has(key)) continue;
            used.add(key); selected.push({tile,facing,type}); count++;
        }
        if (count !== target) return false;
    }
    // Commit only when both allocations succeed.
    for (const {tile,facing,type} of selected) {
        level.setTileType(tile.x,tile.y,type);
        tile.stairFacing = facing;
    }
    return true;
}

export function stairApproach(level: DungeonLevel, tile: Tile): Position | undefined {
    if (tile.type !== TileType.StairsUp && tile.type !== TileType.StairsDown) return undefined;
    if (!tile.stairFacing) return undefined;
    const [dx,dy] = STAIR_DIRECTIONS[tile.stairFacing];
    const x = tile.x+dx, y = tile.y+dy;
    return level.getTile(x,y)?.isWalkable ? {x,y} : undefined;
}

/** Shared by live level generation and the headless dungeon bot. */
export function originalStairArrival(level: DungeonLevel, enteringFrom: "up" | "down",
    random = Math.random): Position {
    const type = enteringFrom === "up" ? TileType.StairsUp : TileType.StairsDown;
    const approaches: Position[] = [];
    for (const row of level.tiles) for (const tile of row) {
        if (tile.type !== type) continue;
        const approach = stairApproach(level, tile);
        if (approach) approaches.push(approach);
    }
    if (!approaches.length) throw new Error(`No usable ${enteringFrom} staircase on depth ${level.depth}`);
    return approaches[Math.min(approaches.length-1, Math.max(0, Math.floor(random()*approaches.length)))];
}
