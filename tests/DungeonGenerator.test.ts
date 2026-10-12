
import { DungeonGenerator } from "../src/dungeon/DungeonGenerator";
import { TileType } from "../src/dungeon/Tile";

describe("DungeonGenerator", () => {
    test("generates rooms", () => {
        const generator = new DungeonGenerator();

        const level = generator.generate(
            60,
            40,
            1
        );

        expect(level.rooms.length).toBeGreaterThan(0);
    });

    test("places stairs down on depth one", () => {
        const generator = new DungeonGenerator();

        const level = generator.generate(
            60,
            40,
            1
        );

        const stairsDown = level.tiles
            .flat()
            .filter(tile => tile.type === TileType.StairsDown);

        expect(stairsDown).toHaveLength(1);
    });

    test("places stairs up to town on depth one", () => {
        const generator = new DungeonGenerator();

        const level = generator.generate(
            60,
            40,
            1
        );

        const stairsUp = level.tiles
            .flat()
            .filter(tile => tile.type === TileType.StairsUp);

        expect(stairsUp).toHaveLength(1);
    });

    test.each([2, 3, 5, 10])(
        "places stairs up and down on depth %i",
        depth => {
            const generator = new DungeonGenerator();

            const level = generator.generate(
                60,
                40,
                depth
            );

            const stairsUp = level.tiles
                .flat()
                .filter(tile => tile.type === TileType.StairsUp);

            const stairsDown = level.tiles
                .flat()
                .filter(tile => tile.type === TileType.StairsDown);

            expect(stairsUp).toHaveLength(1);
            expect(stairsDown).toHaveLength(1);
        }
    );

    test("places stairs at the centers of the first and last rooms", () => {
        const generator = new DungeonGenerator();

        const level = generator.generate(
            60,
            40,
            1
        );

        expect(level.rooms.length).toBeGreaterThanOrEqual(2);

        const firstRoom = level.rooms[0];
        const lastRoom = level.rooms[level.rooms.length - 1];

        expect(
            level.tiles[firstRoom.centerY][firstRoom.centerX].type
        ).toBe(TileType.StairsUp);

        expect(
            level.tiles[lastRoom.centerY][lastRoom.centerX].type
        ).toBe(TileType.StairsDown);
    });
});
