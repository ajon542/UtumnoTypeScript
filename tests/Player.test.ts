
import { Player } from "../src/entities/Player";
import { Item, ItemType } from "../src/items/Item";
import {
    PLAYER_BASE_ATTACK,
    PLAYER_REGENERATION_INTERVAL_MS
} from "../src/core/GameConfig";

describe("Player", () => {
    test("starts at level one with zero experience", () => {
        const player = new Player(0, 0);

        expect(player.level).toBe(1);
        expect(player.experience).toBe(0);
        expect(player.experienceToNextLevel).toBe(10);
    });

    test("starts with Human Warrior health", () => {
        const player = new Player(0, 0);
        expect(player.maxHealth).toBe(19);
        expect(player.health).toBe(19);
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
        expect(player.experience).toBe(10);
        expect(player.experienceToNextLevel).toBe(25);
    });

    test("carries excess experience into the next level", () => {
        const player = new Player(0, 0);

        player.gainExperience(15);

        expect(player.level).toBe(2);
        expect(player.experience).toBe(15);
    });

    test("increases max health without healing on level up", () => {
        const player = new Player(0, 0);

        const initialMaxHealth = player.maxHealth;
        player.takeDamage(5);
        const healthBeforeLevel = player.health;
        expect(healthBeforeLevel).toBe(initialMaxHealth - 5);

        player.gainExperience(10);

        expect(player.maxHealth).toBeGreaterThan(initialMaxHealth);
        expect(player.maxHealth).toBeLessThanOrEqual(initialMaxHealth + 19);
        expect(player.health).toBe(healthBeforeLevel);
    });

    test("can gain multiple levels from one experience reward", () => {
        const player = new Player(0, 0);

        player.gainExperience(35);

        expect(player.level).toBe(3);
        expect(player.experience).toBe(35);
        expect(player.maxHealth).toBeGreaterThan(19);
        expect(player.maxHealth).toBeLessThanOrEqual(57);
    });

    test("can equip a weapon from inventory", () => {
        const player = new Player(0, 0);
        const sword = new Item("Common Sword", ItemType.Weapon, {
            damage: { count: 1, sides: 6, bonus: 0 }
        });

        player.addItem(sword);
        player.equipItem(sword);

        expect(player.equippedWeapon).toBe(sword);
    });

    test("can equip armor from inventory", () => {
        const player = new Player(0, 0);
        const armor = new Item("Common Armor", ItemType.Armor, {
            defense: 2
        });

        player.addItem(armor);
        player.equipItem(armor);

        expect(player.equippedArmor).toBe(armor);
    });

    test("cannot equip an item that is not in inventory", () => {
        const player = new Player(0, 0);
        const sword = new Item("Common Sword", ItemType.Weapon, {
            damage: { count: 1, sides: 6, bonus: 0 }
        });

        player.equipItem(sword);

        expect(player.equippedWeapon).toBeUndefined();
    });

    test("regenerates one health after the regeneration interval", () => {
        const player = new Player(0, 0);

        player.takeDamage(5);
        player.updateRegeneration(PLAYER_REGENERATION_INTERVAL_MS);

        expect(player.health).toBe(player.maxHealth - 4);
    });

    test("does not regenerate before the regeneration interval", () => {
        const player = new Player(0, 0);

        player.takeDamage(5);
        player.updateRegeneration(PLAYER_REGENERATION_INTERVAL_MS - 1);

        expect(player.health).toBe(player.maxHealth - 5);
    });

    test("taking damage resets regeneration progress", () => {
        const player = new Player(0, 0);

        player.takeDamage(5);
        player.updateRegeneration(PLAYER_REGENERATION_INTERVAL_MS - 1);

        player.takeDamage(1);
        player.updateRegeneration(PLAYER_REGENERATION_INTERVAL_MS - 1);

        expect(player.health).toBe(player.maxHealth - 6);

        player.updateRegeneration(1);

        expect(player.health).toBe(player.maxHealth - 5);
    });

    test("does not regenerate above maximum health", () => {
        const player = new Player(0, 0);

        player.updateRegeneration(PLAYER_REGENERATION_INTERVAL_MS * 2);

        expect(player.health).toBe(player.maxHealth);
    });

    test("equipping a weapon does not change base attack power", () => {
        const player = new Player(0, 0);
        const sword = new Item("Sword", ItemType.Weapon, {
            damage: { count: 1, sides: 6, bonus: 0 }
        });

        player.addItem(sword);
        player.equipItem(sword);

        expect(player.attackPower).toBe(PLAYER_BASE_ATTACK);
        expect(player.equippedWeapon?.damage).toEqual({
            count: 1,
            sides: 6,
            bonus: 0
        });
    });

    test("armor increases player defense power", () => {
        const player = new Player(0, 0);
        const armor = new Item("Armor", ItemType.Armor, {
            defense: 2
        });

        player.addItem(armor);
        player.equipItem(armor);

        expect(player.defensePower).toBe(2);
    });

    test("armor reduces incoming damage", () => {
        const player = new Player(0, 0);
        const armor = new Item("Armor", ItemType.Armor, {
            defense: 10
        });

        player.addItem(armor);
        player.equipItem(armor);
        player.takeDamage(6);

        expect(player.health).toBe(player.maxHealth - 3);
    });

    test("armor cannot reduce damage below one", () => {
        const player = new Player(0, 0);
        const armor = new Item("Armor", ItemType.Armor, {
            defense: 10
        });

        player.addItem(armor);
        player.equipItem(armor);
        player.takeDamage(2);

        expect(player.health).toBe(player.maxHealth - 1);
    });

    test("automatically equips first weapon", () => {
        const player = new Player(0, 0);
        const sword = new Item("Sword", ItemType.Weapon, {
            damage: { count: 1, sides: 6, bonus: 0 }
        });

        player.addItem(sword);
        player.equipIfBetter(sword);

        expect(player.equippedWeapon).toBe(sword);
    });

    test("automatically equips a better weapon", () => {
        const player = new Player(0, 0);

        const weakSword = new Item("Weak Sword", ItemType.Weapon, {
            damage: { count: 1, sides: 4, bonus: 0 }
        });

        const strongSword = new Item("Strong Sword", ItemType.Weapon, {
            damage: { count: 2, sides: 6, bonus: 0 }
        });

        player.addItem(weakSword);
        player.equipIfBetter(weakSword);

        player.addItem(strongSword);
        player.equipIfBetter(strongSword);

        expect(player.equippedWeapon).toBe(strongSword);
    });

    test("does not replace weapon with a weaker weapon", () => {
        const player = new Player(0, 0);

        const strongSword = new Item("Strong Sword", ItemType.Weapon, {
            damage: { count: 2, sides: 6, bonus: 0 }
        });

        const weakSword = new Item("Weak Sword", ItemType.Weapon, {
            damage: { count: 1, sides: 4, bonus: 0 }
        });

        player.addItem(strongSword);
        player.equipIfBetter(strongSword);

        player.addItem(weakSword);
        player.equipIfBetter(weakSword);

        expect(player.equippedWeapon).toBe(strongSword);
    });

    test("automatically equips better armor", () => {
        const player = new Player(0, 0);

        const weakArmor = new Item("Weak Armor", ItemType.Armor, {
            defense: 1
        });

        const strongArmor = new Item("Strong Armor", ItemType.Armor, {
            defense: 3
        });

        player.addItem(weakArmor);
        player.equipIfBetter(weakArmor);

        player.addItem(strongArmor);
        player.equipIfBetter(strongArmor);

        expect(player.equippedArmor).toBe(strongArmor);
    });

    test("equips the weapon with higher average dice damage", () => {
        const player = new Player(0, 0);

        const first = new Item("Steel Sword", ItemType.Weapon, {
            damage: { count: 2, sides: 6, bonus: 0 }
        });

        const second = new Item("Steel Sword", ItemType.Weapon, {
            damage: { count: 1, sides: 12, bonus: 2 }
        });

        player.addItem(first);
        player.addItem(second);

        player.equipIfBetter(first);
        expect(player.equippedWeapon).toBe(first);

        player.equipIfBetter(second);
        expect(player.equippedWeapon).toBe(second);
    });
});
