
import { Item, ItemType } from "../src/items/Item";

describe("Armor pricing", () => {
    test("calculates price from material and defense", () => {
        const armor = new Item("Steel Armor", ItemType.Armor, {
            defense: 5
        });

        expect(armor.value).toBe(100);
        expect(armor.sellValue).toBe(50);
    });

    test("higher defense increases price for the same material", () => {
        const weaker = new Item("Steel Armor", ItemType.Armor, {
            defense: 4
        });

        const stronger = new Item("Steel Armor", ItemType.Armor, {
            defense: 7
        });

        expect(stronger.value).toBeGreaterThan(weaker.value);
    });

    test("explicit base value overrides calculated pricing", () => {
        const armor = new Item("Steel Armor", ItemType.Armor, {
            defense: 5,
            baseValue: 250
        });

        expect(armor.value).toBe(250);
    });
});
