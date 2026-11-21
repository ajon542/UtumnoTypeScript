import { Player } from "../src/entities/Player";
import { Monster, MonsterType } from "../src/entities/Monster";
import { MonsterSystem } from "../src/systems/MonsterSystem";
import { DungeonLevel } from "../src/dungeon/DungeonLevel";
import { TileType } from "../src/dungeon/Tile";
import { setOriginalMonsterMode } from "../src/data/OriginalMonsterMode";
import { ORIGINAL_ENERGY_STEP_MS } from "../src/systems/OriginalEnergy";

describe("M2.39.29 original awareness and HP regeneration", () => {
    afterEach(() => setOriginalMonsterMode(false));

    test("HP regeneration retains the AngbandPlus fixed-point remainder", () => {
        setOriginalMonsterMode(true);
        const player = new Player(1, 1);
        // Apply an exact 5 HP loss: this test measures regeneration, not armour mitigation.
        player.takeDamage(5, true);
        expect(player.health).toBe(14);
        // 10 world processes: each receives maxHP*197+1442 fixed point.
        for (let i = 0; i < 10; i++) player.updateRegeneration(10 * ORIGINAL_ENERGY_STEP_MS);
        expect(player.health).toBe(14); // 10 * (19*197+1442) < 65536.
        for (let i = 0; i < 4; i++) player.updateRegeneration(10 * ORIGINAL_ENERGY_STEP_MS);
        expect(player.health).toBe(15);
    });

    test("original regeneration scales with maximum health, not current HP", () => {
        setOriginalMonsterMode(true);
        const low = new Player(1, 1);
        const high = new Player(1, 1);
        high.debugSetLevel(30);
        high.heal(high.maxHealth);
        low.takeDamage(10);
        high.takeDamage(10);
        for (let i = 0; i < 12; i++) {
            low.updateRegeneration(10 * ORIGINAL_ENERGY_STEP_MS);
            high.updateRegeneration(10 * ORIGINAL_ENERGY_STEP_MS);
        }
        expect(high.health - (high.maxHealth - 10)).toBeGreaterThan(low.health - (low.maxHealth - 10));
    });

    test("a monster outside both awareness and sight does not pursue the player", () => {
        setOriginalMonsterMode(true);
        const dungeon = new DungeonLevel(32, 5, 1);
        for (let x = 1; x < 31; x++) dungeon.setTileType(x, 2, TileType.Floor);
        const player = new Player(25, 2);
        const monster = new Monster(2, 2, MonsterType.RockLizard, 1);
        const system = new MonsterSystem(dungeon);
        // The production AI intentionally allows occasional local wandering.
        // Disable that random branch here so this test isolates awareness/pursuit,
        // rather than occasionally failing when an unaware monster wanders.
        const random = jest.spyOn(Math, "random").mockReturnValue(0.99);
        try {
            for (let i = 0; i < 30; i++) system.update([monster], player, "original");
            expect([monster.x, monster.y]).toEqual([2, 2]);
        } finally {
            random.mockRestore();
        }
    });

    test("a monster within original sight can pursue without invented wandering", () => {
        setOriginalMonsterMode(true);
        const dungeon = new DungeonLevel(20, 5, 1);
        for (let x = 1; x < 19; x++) dungeon.setTileType(x, 2, TileType.Floor);
        const player = new Player(11, 2);
        const monster = new Monster(2, 2, MonsterType.RockLizard, 1);
        const system = new MonsterSystem(dungeon);
        for (let i = 0; i < 10; i++) system.update([monster], player, "original");
        expect(monster.x).toBeGreaterThan(2);
    });
});
