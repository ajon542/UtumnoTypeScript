import { DungeonLevel } from "../src/dungeon/DungeonLevel";
import { TileType } from "../src/dungeon/Tile";
import { PathfindingSystem } from "../src/systems/PathfindingSystem";

describe("PathfindingSystem", () => {
    test("finds the next step toward a target", () => {
        const level = createFloorLevel(5, 5);

        const pathfinding =
            new PathfindingSystem(level);

        const nextStep = pathfinding.findNextStep(
            { x: 1, y: 2 },
            { x: 3, y: 2 }
        );

        expect(nextStep).toEqual({
            x: 2,
            y: 2
        });
    });

    test("finds a route around a wall", () => {
        const level = createFloorLevel(5, 5);

        level.setTileType(
            2,
            2,
            TileType.Wall
        );

        const pathfinding =
            new PathfindingSystem(level);

        const nextStep = pathfinding.findNextStep(
            { x: 1, y: 2 },
            { x: 3, y: 2 }
        );

        expect(nextStep).toBeDefined();

        expect(nextStep).not.toEqual({
            x: 2,
            y: 2
        });
    });

    test("returns undefined when no path exists", () => {
        const level = createFloorLevel(5, 5);

        level.setTileType(2, 1, TileType.Wall);
        level.setTileType(1, 2, TileType.Wall);
        level.setTileType(3, 2, TileType.Wall);
        level.setTileType(2, 3, TileType.Wall);

        const pathfinding =
            new PathfindingSystem(level);

        const nextStep = pathfinding.findNextStep(
            { x: 2, y: 2 },
            { x: 4, y: 4 }
        );

        expect(nextStep).toBeUndefined();
    });
});

function createFloorLevel(
    width: number,
    height: number
): DungeonLevel {
    const level =
        new DungeonLevel(width, height, 1);

    for (let y = 0; y < height; y++) {
        for (let x = 0; x < width; x++) {
            level.setTileType(
                x,
                y,
                TileType.Floor
            );
        }
    }

    return level;
}