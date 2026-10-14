import { TileType } from "../src/dungeon/Tile";
import { getStairTransition } from "../src/systems/StairInteractionSystem";

describe("StairInteractionSystem", () => {
    test("allows descending on downward stairs", () => {
        expect(getStairTransition(TileType.StairsDown, 1)).toBe("down");
        expect(getStairTransition(TileType.StairsDown, 0)).toBe("down");
    });

    test("allows ascending to town from dungeon depth one", () => {
        expect(getStairTransition(TileType.StairsUp, 1)).toBe("up");
    });

    test("allows ascending from deeper dungeon levels", () => {
        expect(getStairTransition(TileType.StairsUp, 5)).toBe("up");
    });

    test("does not activate stairs while standing on ordinary floor", () => {
        expect(getStairTransition(TileType.Floor, 1)).toBeNull();
        expect(getStairTransition(undefined, 1)).toBeNull();
    });

    test("does not ascend from town", () => {
        expect(getStairTransition(TileType.StairsUp, 0)).toBeNull();
    });
});
