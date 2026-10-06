import { Player } from "../src/entities/Player";
import { Item, ItemRarity, ItemType } from "../src/items/Item";
import { PLAYER_REGENERATION_INTERVAL } from "../src/core/GameConfig";

describe("Player", () => {
    test("starts at level one with zero experience", () => {
        const player = new Player(0, 0);

        expect(player.level).toBe(1);
        expect(player.experience).toBe(0);
        expect(player.experienceToNextLevel).toBe(10);
    });

    test("gains experience", () => {
        const player = new Player(0, 0);

        player.gainExperience(5);

        expect(player.level).toBe(1);
        expect(player.experience).toBe(5);
    });

    test("levels up when enough experience is gained", () => {
        const player = new Player(0, 0);

        player.gainExperience(10);

        expect(player.level).toBe(2);
        expect(player.experience).toBe(0);
        expect(player.experienceToNextLevel).toBe(20);
    });

    test("carries excess experience into the next level", () => {
        const player = new Player(0, 0);

        player.gainExperience(15);

        expect(player.level).toBe(2);
        expect(player.experience).toBe(5);
    });

    test("increases max health and heals on level up", () => {
        const player = new Player(0, 0);

        player.takeDamage(5);

        expect(player.health).toBe(5);

        player.gainExperience(10);

        expect(player.maxHealth).toBe(12);
        expect(player.health).toBe(12);
    });

    test("can gain multiple levels from one experience reward", () => {
        const player = new Player(0, 0);

        player.gainExperience(35);

        expect(player.level).toBe(3);
        expect(player.experience).toBe(5);
        expect(player.maxHealth).toBe(14);
    });

    test("can equip a weapon from inventory", () => {
        const player = new Player(0, 0);
        const sword = new Item("Common Sword", ItemType.Weapon, ItemRarity.Common, 2);

        player.addItem(sword);
        player.equipItem(sword);

        expect(player.equippedWeapon).toBe(sword);
    });

    test("can equip armor from inventory", () => {
        const player = new Player(0, 0);
        const armor = new Item("Common Armor", ItemType.Armor, ItemRarity.Common, 2);

        player.addItem(armor);
        player.equipItem(armor);

        expect(player.equippedArmor).toBe(armor);
    });

    test("cannot equip an item that is not in inventory", () => {
        const player = new Player(0, 0);
        const sword = new Item("Common Sword", ItemType.Weapon, ItemRarity.Common, 2);

        player.equipItem(sword);

        expect(player.equippedWeapon).toBeUndefined();
    });

    test("regenerates one health after the regeneration interval", () => {
        const player = new Player(0, 0);

        player.takeDamage(5);

        for (let i = 0; i < PLAYER_REGENERATION_INTERVAL; i++) {
            player.completeTurn();
        }

        expect(player.health).toBe(6);
    });

    test("does not regenerate before the regeneration interval", () => {
        const player = new Player(0, 0);

        player.takeDamage(5);

        for (let i = 0; i < PLAYER_REGENERATION_INTERVAL - 1; i++) {
            player.completeTurn();
        }

        expect(player.health).toBe(5);
    });

    test("taking damage resets regeneration progress", () => {
        const player = new Player(0, 0);

        player.takeDamage(5);

        for (let i = 0; i < PLAYER_REGENERATION_INTERVAL - 1; i++) {
            player.completeTurn();
        }

        player.takeDamage(1);

        for (let i = 0; i < PLAYER_REGENERATION_INTERVAL - 1; i++) {
            player.completeTurn();
        }

        expect(player.health).toBe(4);

        player.completeTurn();

        expect(player.health).toBe(5);
    });

    test("does not regenerate above maximum health", () => {
        const player = new Player(0, 0);

        for (let i = 0; i < PLAYER_REGENERATION_INTERVAL * 2; i++) {
            player.completeTurn();
        }

        expect(player.health).toBe(player.maxHealth);
    });

    test("weapon increases player attack power", () => {
        const player = new Player(0, 0);
        const sword = new Item("Sword", ItemType.Weapon, ItemRarity.Common, 3);

        player.addItem(sword);
        player.equipItem(sword);

        expect(player.attackPower).toBe(4);
    });

    test("armor increases player defense power", () => {
        const player = new Player(0, 0);
        const armor = new Item("Armor", ItemType.Armor, ItemRarity.Common, 2);

        player.addItem(armor);
        player.equipItem(armor);

        expect(player.defensePower).toBe(2);
    });

    test("armor reduces incoming damage", () => {
        const player = new Player(0, 0);
        const armor = new Item("Armor", ItemType.Armor, ItemRarity.Common, 10);

        player.addItem(armor);
        player.equipItem(armor);
        player.takeDamage(6);

        expect(player.health).toBe(7);
    });

    test("armor cannot reduce damage below one", () => {
        const player = new Player(0, 0);
        const armor = new Item("Armor", ItemType.Armor, ItemRarity.Epic, 10);

        player.addItem(armor);
        player.equipItem(armor);
        player.takeDamage(2);

        expect(player.health).toBe(9);
    });

    test("automatically equips first weapon", () => {
        const player = new Player(0, 0);
        const sword = new Item("Sword", ItemType.Weapon, ItemRarity.Common, 2);

        player.addItem(sword);
        player.equipIfBetter(sword);

        expect(player.equippedWeapon).toBe(sword);
    });

    test("automatically equips a better weapon", () => {
        const player = new Player(0, 0);
        const weakSword = new Item("Weak Sword", ItemType.Weapon, ItemRarity.Common, 1);
        const strongSword = new Item("Strong Sword", ItemType.Weapon, ItemRarity.Rare, 3);

        player.addItem(weakSword);
        player.equipIfBetter(weakSword);

        player.addItem(strongSword);
        player.equipIfBetter(strongSword);

        expect(player.equippedWeapon).toBe(strongSword);
    });

    test("does not replace weapon with a weaker weapon", () => {
        const player = new Player(0, 0);
        const strongSword = new Item("Strong Sword", ItemType.Weapon, ItemRarity.Rare, 3);
        const weakSword = new Item("Weak Sword", ItemType.Weapon, ItemRarity.Common, 1);

        player.addItem(strongSword);
        player.equipIfBetter(strongSword);

        player.addItem(weakSword);
        player.equipIfBetter(weakSword);

        expect(player.equippedWeapon).toBe(strongSword);
    });

    test("automatically equips better armor", () => {
        const player = new Player(0, 0);
        const weakArmor = new Item("Weak Armor", ItemType.Armor, ItemRarity.Common, 1);
        const strongArmor = new Item("Strong Armor", ItemType.Armor, ItemRarity.Rare, 3);

        player.addItem(weakArmor);
        player.equipIfBetter(weakArmor);

        player.addItem(strongArmor);
        player.equipIfBetter(strongArmor);

        expect(player.equippedArmor).toBe(strongArmor);
    });
});