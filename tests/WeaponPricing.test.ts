
import { Item, ItemType } from "../src/items/Item";

describe("Weapon pricing", () => {
    test("calculates price from material and average damage", () => {
        const weapon = new Item("Steel Sword", ItemType.Weapon, {
            damage: { count: 2, sides: 6, bonus: 0 }
        });

        expect(weapon.value).toBe(120);
        expect(weapon.sellValue).toBe(60);
    });

    test("stronger weapons of the same material cost more", () => {
        const weaker = new Item("Steel Sword", ItemType.Weapon, {
            damage: { count: 2, sides: 6, bonus: 0 }
        });

        const stronger = new Item("Steel Sword", ItemType.Weapon, {
            damage: { count: 1, sides: 12, bonus: 2 }
        });

        expect(stronger.value).toBeGreaterThan(weaker.value);
    });

    test("explicit base value overrides calculated pricing", () => {
        const weapon = new Item("Steel Sword", ItemType.Weapon, {
            damage: { count: 2, sides: 6, bonus: 0 },
            baseValue: 250
        });

        expect(weapon.value).toBe(250);
    });
});
