import { PLAYER_STARTING_GOLD, PLAYER_BASE_HEALTH } from "../src/core/GameConfig";
import { Player } from "../src/entities/Player";
import { Item, ItemType } from "../src/items/Item";
import { TownGenerator } from "../src/dungeon/TownGenerator";
import { LevelGenerationSystem } from "../src/systems/LevelGenerationSystem";
import { createStartingPlayer } from "../src/systems/PlayerCreationSystem";

describe("new character and restart state", () => {
    test("new characters start with exactly 100 gold", () => {
        const player = createStartingPlayer(0, 0);
        expect(PLAYER_STARTING_GOLD).toBe(100);
        expect(player.gold).toBe(100);
    });

    test("a fresh character resets progression, health, equipment and inventory", () => {
        const previous = createStartingPlayer(0, 0);
        const weapon = new Item("Sword", ItemType.Weapon, {
            damage: { count: 1, sides: 6, bonus: 0 }
        });
        previous.addItem(weapon);
        previous.equipItem(weapon);
        previous.addGold(500);
        previous.gainExperience(15);
        previous.takeDamage(3);

        const restarted = createStartingPlayer(0, 0);
        expect(restarted).not.toBe(previous);
        expect(restarted.gold).toBe(100);
        expect(restarted.level).toBe(1);
        expect(restarted.experience).toBe(0);
        expect(restarted.health).toBe(PLAYER_BASE_HEALTH);
        expect(restarted.maxHealth).toBe(PLAYER_BASE_HEALTH);
        expect(restarted.inventory.map(item=>item.name)).toEqual(expect.arrayContaining(["Broadsword","Chain Mail","Small Metal Shield","Ration of Food","Torch"]));
        expect(restarted.equippedWeapon).toBeUndefined();
        expect(restarted.equippedArmor).toBeUndefined();
    });

    test("initial level generation grants starting gold only once", () => {
        const system = new LevelGenerationSystem(new TownGenerator());
        const initial = system.generate(1, "up");
        expect(initial.player.gold).toBe(100);

        const next = system.generate(2, "up", initial.player);
        expect(next.player).toBe(initial.player);
        expect(next.player.gold).toBe(100);
    });

    test("generating a level with a restarted player does not add extra gold", () => {
        const system = new LevelGenerationSystem(new TownGenerator());
        const restarted = createStartingPlayer(0, 0);
        const result = system.generate(1, "up", restarted);
        expect(result.player).toBe(restarted);
        expect(result.player.gold).toBe(100);
    });
});
