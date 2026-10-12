import { ItemType } from "../src/items/Item";
import { LootSystem } from "../src/systems/LootSystem";
import { DiceSystem } from "../src/systems/DiceSystem";

describe("LootSystem", () => {
    test("generates a weapon or armor item", () => {
        const lootSystem = new LootSystem();
        const item = lootSystem.generateItem(1);

        expect([ItemType.Weapon, ItemType.Armor]).toContain(item.type);
    });

    test("generated equipment has positive stats", () => {
        const lootSystem = new LootSystem();

        const weapon = (lootSystem as any).generateWeapon(1);
        const armor = (lootSystem as any).generateArmor(1);

        expect(weapon.type).toBe(ItemType.Weapon);
        expect(weapon.damage).toBeDefined();
        expect(DiceSystem.average(weapon.damage!)).toBeGreaterThan(0);

        expect(armor.type).toBe(ItemType.Armor);
        expect(armor.defense).toBeGreaterThan(0);
    });

    test("deeper dungeon unlocks stronger weapon materials", () => {
        const lootSystem = new LootSystem();

        const shallowWeapon = (lootSystem as any).generateWeapon(1);
        const deepWeapon = (lootSystem as any).generateWeapon(100);

        expect(shallowWeapon.damage).toBeDefined();
        expect(deepWeapon.damage).toBeDefined();

        expect(DiceSystem.average(deepWeapon.damage!))
            .toBeGreaterThan(DiceSystem.average(shallowWeapon.damage!));
    });

    test("deeper dungeon unlocks stronger armor materials", () => {
        const lootSystem = new LootSystem();

        const shallowArmor = (lootSystem as any).generateArmor(1);
        const deepArmor = (lootSystem as any).generateArmor(100);

        expect(deepArmor.defense).toBeGreaterThan(shallowArmor.defense);
    });
});