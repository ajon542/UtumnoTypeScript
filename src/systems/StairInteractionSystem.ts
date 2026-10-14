import { TileType } from "../dungeon/Tile";

export type StairTransition = "up" | "down" | null;

export function getStairTransition(
    tileType: TileType | undefined,
    depth: number
): StairTransition {
    if (tileType === TileType.StairsDown) {
        return "down";
    }

    if (tileType === TileType.StairsUp && depth > 0) {
        return "up";
    }

    return null;
}
