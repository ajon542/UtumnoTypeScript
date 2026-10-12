
import { CombatSystem } from "../src/systems/CombatSystem";
import { Player } from "../src/entities/Player";
import { Monster, MonsterType } from "../src/entities/Monster";
import { Item, ItemType } from "../src/items/Item";
import { PLAYER_BASE_ATTACK } from "../src/core/GameConfig";

describe("Dice-based combat", () => {
    let combat: CombatSystem;
    let player: Player;
    let monster: Monster;

    beforeEach(() => {
        combat = new CombatSystem();
        player = new Player(0, 0);
        monster = new Monster(1, 0, MonsterType.Orc, 10);
    });

    afterEach(() => {
        jest.restoreAllMocks();
    });

    test("unarmed attacks use base attack damage", () => {
        const healthBefore = monster.health;

        combat.attack(player, monster);

        expect(healthBefore - monster.health).toBe(PLAYER_BASE_ATTACK);
    });

    test("weapons without damage dice use base attack damage", () => {
        const weapon = new Item("Old Sword", ItemType.Weapon);

        player.addItem(weapon);
        player.equipItem(weapon);

        const healthBefore = monster.health;

        combat.attack(player, monster);

        expect(healthBefore - monster.health).toBe(PLAYER_BASE_ATTACK);
    });

    test("dice-based weapons roll damage", () => {
        const weapon = new Item("Steel Sword", ItemType.Weapon, {
            damage: { count: 2, sides: 6, bonus: 2 }
        });

        player.addItem(weapon);
        player.equipItem(weapon);

        jest.spyOn(Math, "random").mockReturnValue(0);

        const healthBefore = monster.health;

        combat.attack(player, monster);

        expect(healthBefore - monster.health).toBe(PLAYER_BASE_ATTACK + 4);
    });

    test("dice rolls can produce different damage values", () => {
        const weapon = new Item("Steel Sword", ItemType.Weapon, {
            damage: { count: 1, sides: 6, bonus: 0 }
        });

        player.addItem(weapon);
        player.equipItem(weapon);

        const random = jest.spyOn(Math, "random");

        random.mockReturnValueOnce(0);
        random.mockReturnValueOnce(0.99);

        const firstMonster = new Monster(1, 0, MonsterType.Orc, 10);
        const secondMonster = new Monster(1, 0, MonsterType.Orc, 10);

        combat.attack(player, firstMonster);
        combat.attack(player, secondMonster);

        const firstDamage = firstMonster.maxHealth - firstMonster.health;
        const secondDamage = secondMonster.maxHealth - secondMonster.health;

        expect(firstDamage).toBe(PLAYER_BASE_ATTACK + 1);
        expect(secondDamage).toBe(PLAYER_BASE_ATTACK + 6);
    });
});
