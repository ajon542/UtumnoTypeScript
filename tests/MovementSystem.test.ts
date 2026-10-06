import { DungeonLevel } from "../src/dungeon/DungeonLevel";
import { TileType } from "../src/dungeon/Tile";
import { Player } from "../src/entities/Player";
import { MovementSystem } from "../src/systems/MovementSystem";

describe("MovementSystem", () => {
    test("moves an entity onto a walkable tile", () => {
        const level = new DungeonLevel(3, 3, 1);

        level.setTileType(1, 1, TileType.Floor);
        level.setTileType(2, 1, TileType.Floor);

        const player = new Player(1, 1);
        const movement = new MovementSystem(level);

        const moved = movement.move(player, 1, 0);

        expect(moved).toBe(true);
        expect(player.x).toBe(2);
        expect(player.y).toBe(1);
    });

    test("does not move an entity into a wall", () => {
        const level = new DungeonLevel(3, 3, 1);

        level.setTileType(1, 1, TileType.Floor);

        const player = new Player(1, 1);
        const movement = new MovementSystem(level);

        const moved = movement.move(player, 1, 0);

        expect(moved).toBe(false);
        expect(player.x).toBe(1);
        expect(player.y).toBe(1);
    });
});