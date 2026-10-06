import {
    Monster,
    MonsterType
} from "../src/entities/Monster";
import { CombatSystem } from "../src/systems/CombatSystem";
import { Player } from "../src/entities/Player";
import { Item, ItemRarity, ItemType } from "../src/items/Item";

describe("CombatSystem", () => {
    test("damages a monster", () => {
        const player = new Player(0, 0);
        const monster = new Monster(
            1,
            1,
            MonsterType.Rat
        );

        const combat = new CombatSystem();

        combat.attack(player, monster);

        expect(monster.health).toBe(2);
        expect(monster.isDead).toBe(false);
    });

    test("kills a monster when health reaches zero", () => {
        const player = new Player(0, 0);
        const monster = new Monster(
            1,
            1,
            MonsterType.Rat
        );

        const combat = new CombatSystem();

        combat.attack(player, monster);
        combat.attack(player, monster);
        combat.attack(player, monster);

        expect(monster.health).toBe(0);
        expect(monster.isDead).toBe(true);
    });

    test("equipped weapon increases damage", () => {
        const combatSystem = new CombatSystem();
        const player = new Player(0, 0);
        const monster = new Monster(0, 0, MonsterType.Rat);
        const sword = new Item("Sword", ItemType.Weapon, ItemRarity.Common, 2);

        player.addItem(sword);
        player.equipItem(sword);

        combatSystem.attack(player, monster);

        expect(monster.isDead).toBe(true);
    });
});