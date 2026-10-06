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

    test("places stairs down", () => {
        const generator = new DungeonGenerator();

        const level = generator.generate(
            60,
            40,
            1
        );

        const stairsDown = level.tiles
            .flat()
            .filter(
                tile =>
                    tile.type === TileType.StairsDown
            );

        expect(stairsDown).toHaveLength(1);
    });

    test("does not place stairs up on depth one", () => {
        const generator = new DungeonGenerator();

        const level = generator.generate(
            60,
            40,
            1
        );

        const stairsUp = level.tiles
            .flat()
            .filter(
                tile =>
                    tile.type === TileType.StairsUp
            );

        expect(stairsUp).toHaveLength(0);
    });

    test("places stairs up below depth one", () => {
        const generator = new DungeonGenerator();

        const level = generator.generate(
            60,
            40,
            2
        );

        const stairsUp = level.tiles
            .flat()
            .filter(
                tile =>
                    tile.type === TileType.StairsUp
            );

        expect(stairsUp).toHaveLength(1);
    });
});