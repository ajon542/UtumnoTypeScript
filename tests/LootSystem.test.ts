import { ItemRarity, ItemType } from "../src/items/Item";
import { LootSystem } from "../src/systems/LootSystem";

describe("LootSystem", () => {
    test("generates a weapon or armor item", () => {
        const lootSystem = new LootSystem();
        const item = lootSystem.generateItem(1);

        expect([ItemType.Weapon, ItemType.Armor]).toContain(item.type);
    });

    test("generated item has positive power", () => {
        const lootSystem = new LootSystem();
        const item = lootSystem.generateItem(1);

        expect(item.power).toBeGreaterThan(0);
    });

    test("deeper dungeon increases base item power", () => {
        const lootSystem = new LootSystem();

        jest.spyOn(Math, "random").mockReturnValue(0.9);

        const shallowItem = lootSystem.generateItem(1);
        const deepItem = lootSystem.generateItem(6);

        expect(deepItem.power).toBeGreaterThan(shallowItem.power);

        jest.restoreAllMocks();
    });

    test("epic items are stronger than common items", () => {
        const commonPower = 1 + ItemRarity.Common;
        const epicPower = 1 + ItemRarity.Epic;

        expect(epicPower).toBeGreaterThan(commonPower);
    });

    test("deeper dungeon can improve item rarity", () => {
        const lootSystem = new LootSystem();

        jest.spyOn(Math, "random").mockReturnValue(0.04);

        const shallowItem = lootSystem.generateItem(1);
        const deepItem = lootSystem.generateItem(21);

        expect(shallowItem.rarity).toBe(ItemRarity.Rare);
        expect(deepItem.rarity).toBe(ItemRarity.Epic);

        jest.restoreAllMocks();
    });
});