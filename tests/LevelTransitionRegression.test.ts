import { DungeonGenerator } from "../src/dungeon/DungeonGenerator";
import { TownGenerator } from "../src/dungeon/TownGenerator";
import { TileType } from "../src/dungeon/Tile";
import { Player } from "../src/entities/Player";
import { LevelGenerationSystem } from "../src/systems/LevelGenerationSystem";
import { getStairTransition } from "../src/systems/StairInteractionSystem";
import { stairAtEntrance } from "../src/systems/StairFootprint";

describe("level transition regression", () => {
    const createSystem = () => new LevelGenerationSystem(new DungeonGenerator(), new TownGenerator());

    test("descending into a dungeon places the player beside usable upward stairs", () => {
        const system = createSystem();
        const player = new Player(0, 0);

        const result = system.generate(1, "up", player);

        expect(result.player).toBe(player);
        expect(result.level.getTile(player.x, player.y)?.type).toBe(TileType.Floor);
        expect(stairAtEntrance(result.level, player.x, player.y, 1)).toBe("up");
    });

    test("ascending from a deeper floor places the player beside usable downward stairs", () => {
        const system = createSystem();
        const player = new Player(0, 0);

        const result = system.generate(2, "down", player);

        expect(result.player).toBe(player);
        expect(result.level.getTile(player.x, player.y)?.type).toBe(TileType.Floor);
        expect(stairAtEntrance(result.level, player.x, player.y, 2)).toBe("down");
    });

    test("revisiting a depth generates a new level rather than restoring the previous instance", () => {
        const system = createSystem();
        const player = new Player(0, 0);

        const first = system.generate(3, "up", player);
        system.generate(2, "down", player);
        const second = system.generate(3, "up", player);

        expect(second.level).not.toBe(first.level);
        expect(second.level.tiles).not.toBe(first.level.tiles);
        expect(second.player).toBe(player);
    });

    test("level changes preserve player progression, health, gold and inventory", () => {
        const system = createSystem();
        const player = new Player(0, 0);
        player.addGold(275);
        player.gainExperience(12);
        player.takeDamage(3);
        const expected = {
            gold: player.gold,
            experience: player.experience,
            level: player.level,
            health: player.health,
            maxHealth: player.maxHealth,
            inventory: player.inventory
        };

        system.generate(1, "up", player);
        system.generate(2, "up", player);
        system.generate(1, "down", player);
        system.generate(0, "down", player);

        expect(player.gold).toBe(expected.gold);
        expect(player.experience).toBe(expected.experience);
        expect(player.level).toBe(expected.level);
        expect(player.health).toBe(expected.health);
        expect(player.maxHealth).toBe(expected.maxHealth);
        expect(player.inventory).toBe(expected.inventory);
    });

    test("ordinary tiles do not request a stair transition", () => {
        expect(getStairTransition(TileType.Floor, 1)).toBeNull();
        expect(getStairTransition(undefined, 1)).toBeNull();
    });
});
