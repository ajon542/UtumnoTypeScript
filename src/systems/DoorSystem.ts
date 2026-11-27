import { DungeonLevel } from "../dungeon/DungeonLevel";
import { TileType } from "../dungeon/Tile";
import { canWalkAt } from "./StairCollision";

type Position = { x: number; y: number };

/** Ordinary doors only. No locked, secret or jammed doors, tunnelling or digging. */
export function canPlanPlayerStep(level: DungeonLevel, x: number, y: number): boolean {
    return canWalkAt(level, x, y) || (level.depth > 0 && level.terrainStyle === "standard" &&
        level.getTile(x, y)?.type === TileType.DoorClosed);
}

/** Door state changes do not move the actor or clear lighting/fog metadata. */
export function changeAdjacentDoor(level: DungeonLevel, actor: Position, target: Position,
    open: boolean, occupied: (x: number, y: number) => boolean): boolean {
    if (level.depth <= 0 || level.terrainStyle !== "standard") return false;
    if (Math.max(Math.abs(target.x - actor.x), Math.abs(target.y - actor.y)) !== 1 ||
        !Number.isInteger(target.x) || !Number.isInteger(target.y)) return false;
    const tile = level.getTile(target.x, target.y);
    if (!tile || tile.type !== (open ? TileType.DoorClosed : TileType.DoorOpen) || occupied(target.x, target.y)) return false;
    tile.type = open ? TileType.DoorOpen : TileType.DoorClosed;
    return true;
}
