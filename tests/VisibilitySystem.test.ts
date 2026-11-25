import { DungeonLevel } from "../src/dungeon/DungeonLevel";
import {
    TileType,
    VisibilityState
} from "../src/dungeon/Tile";
import { createOriginalLight } from "../src/data/OriginalLight";
import { Player } from "../src/entities/Player";
import { VisibilitySystem } from "../src/systems/VisibilitySystem";

describe("VisibilitySystem", () => {
    test("makes nearby tiles visible", () => {
        const level = createFloorLevel(10, 10);
        const player = new Player(5, 5);

        const visibility =
            new VisibilitySystem(level);

        visibility.update(player);

        expect(
            level.getTile(6, 5)?.visibility
        ).toBe(VisibilityState.Visible);
    });

    test("does not reveal tiles outside vision radius", () => {
        const level = createFloorLevel(20, 20);
        const player = new Player(10, 10);

        const visibility =
            new VisibilitySystem(level);

        visibility.update(player);

        expect(
            level.getTile(17, 10)?.visibility
        ).toBe(VisibilityState.Unexplored);
    });

    test("keeps previously visible tiles explored", () => {
        const level = createFloorLevel(20, 20);
        const player = new Player(5, 5);

        const visibility =
            new VisibilitySystem(level);

        visibility.update(player);

        expect(
            level.getTile(5, 5)?.visibility
        ).toBe(VisibilityState.Visible);

        player.x = 15;
        player.y = 15;

        visibility.update(player);

        expect(
            level.getTile(5, 5)?.visibility
        ).toBe(VisibilityState.Explored);
    });

    test("walls block line of sight", () => {
        const level = createFloorLevel(10, 10);

        const player = new Player(2, 5);
        const light = createOriginalLight(346)!; player.addItem(light); player.equipItem(light);

        level.setTileType(
            4,
            5,
            TileType.Wall
        );

        const visibility =
            new VisibilitySystem(level);

        visibility.update(player);

        // The wall itself should be visible.
        expect(
            level.getTile(4, 5)?.visibility
        ).toBe(VisibilityState.Visible);

        // But the tile directly behind it should not be.
        expect(
            level.getTile(5, 5)?.visibility
        ).toBe(VisibilityState.Unexplored);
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