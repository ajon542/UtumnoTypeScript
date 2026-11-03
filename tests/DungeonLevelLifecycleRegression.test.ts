import { DungeonLevelLifecycle } from "../src/systems/DungeonLevelLifecycle";
import { DungeonLevel } from "../src/dungeon/DungeonLevel";
import { Player } from "../src/entities/Player";
import { Monster } from "../src/entities/Monster";
import { TileType, VisibilityState } from "../src/dungeon/Tile";

describe("DungeonLevelLifecycle", () => {
    const player = { x: 3, y: 4 } as Player;
    const monsters = [{ x: 5, y: 6 }] as Monster[];
    const level = (depth: number) => {
        const result = new DungeonLevel(8, 8, depth);
        for (const row of result.tiles) for (const tile of row) tile.type = TileType.Floor;
        return result;
    };

    it("delegates generation without spawning monsters", () => {
        const generated = { level: level(3), player };
        const generate = jest.fn(() => generated);
        const createMonsters = jest.fn(() => monsters);
        const lifecycle = new DungeonLevelLifecycle({ generate }, { createMonsters });
        expect(lifecycle.generate(3, "down", player)).toBe(generated);
        expect(generate).toHaveBeenCalledWith(3, "down", player);
        expect(createMonsters).not.toHaveBeenCalled();
    });

    it("preserves monster array identity and initializes systems for the same level", () => {
        const dungeon = level(5);
        const createMonsters = jest.fn(() => monsters);
        const lifecycle = new DungeonLevelLifecycle({ generate: jest.fn() }, { createMonsters });
        const result = lifecycle.initialize(dungeon, player);
        expect(result.monsters).toBe(monsters);
        expect(createMonsters).toHaveBeenCalledWith(dungeon, player);
        expect(result.movement).toBeDefined();
        expect(result.navigation).toBeDefined();
        expect(result.monsterSystem).toBeDefined();
        expect(result.visibility).toBeDefined();
    });

    it("reveals town tiles after visibility update and before debug reveal", () => {
        const town = level(0);
        const lifecycle = new DungeonLevelLifecycle({ generate: jest.fn() }, { createMonsters: jest.fn(() => []) });
        const reveal = jest.fn(() => {
            expect(town.tiles[0][0].visibility).toBe(VisibilityState.Visible);
            expect(town.tiles[0][1].visibility).toBe(VisibilityState.Visible);
        });
        lifecycle.initialize(town, player, reveal);
        expect(reveal).toHaveBeenCalledWith(town);
    });
});
