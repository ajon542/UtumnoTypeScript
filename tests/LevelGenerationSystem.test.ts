import { DungeonGenerator } from "../src/dungeon/DungeonGenerator";
import { TownGenerator } from "../src/dungeon/TownGenerator";
import { TileType } from "../src/dungeon/Tile";
import { Player } from "../src/entities/Player";
import { LevelGenerationSystem } from "../src/systems/LevelGenerationSystem";

describe("LevelGenerationSystem", () => {
    test("ascending from dungeon depth one places the player on the town stairs", () => {
        const system = new LevelGenerationSystem(new DungeonGenerator(), new TownGenerator());
        const player = new Player(0, 0);

        const result = system.generate(0, "down", player);
        const tile = result.level.getTile(result.player.x, result.player.y);

        expect(result.player).toBe(player);
        expect(tile?.type).toBe(TileType.StairsDown);
    });

    test("arriving in town by portal retains the existing town spawn", () => {
        const system = new LevelGenerationSystem(new DungeonGenerator(), new TownGenerator());
        const player = new Player(0, 0);

        const result = system.generate(0, "up", player);

        expect(result.player.x).toBe(20);
        expect(result.player.y).toBe(19);
    });
});
