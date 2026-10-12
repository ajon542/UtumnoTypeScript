
import { Item, ItemType } from "../src/items/Item";

describe("Item weapon damage", () => {
    test("supports dice-based weapon damage", () => {
        const sword = new Item("Steel Sword", ItemType.Weapon, {
            damage: { count: 2, sides: 6, bonus: 2 }
        });

        expect(sword.hasDamageDice).toBe(true);
        expect(sword.damage).toEqual({
            count: 2,
            sides: 6,
            bonus: 2
        });
    });

    test("supports weapons without damage dice", () => {
        const sword = new Item("Common Sword", ItemType.Weapon);

        expect(sword.hasDamageDice).toBe(false);
        expect(sword.damage).toBeUndefined();
    });

    test("allows identical weapons to have different damage", () => {
        const first = new Item("Steel Sword", ItemType.Weapon, {
            damage: { count: 2, sides: 6, bonus: 0 }
        });

        const second = new Item("Steel Sword", ItemType.Weapon, {
            damage: { count: 1, sides: 12, bonus: 2 }
        });

        expect(first.name).toBe(second.name);
        expect(first.damage).not.toEqual(second.damage);
    });
});
