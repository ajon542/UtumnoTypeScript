
import { Item, ItemType } from "../src/items/Item";

describe("Item defense", () => {
    test("armor exposes its defense value", () => {
        const armor = new Item("Steel Armor", ItemType.Armor, {
            defense: 5
        });

        expect(armor.defense).toBe(5);
    });

    test("weapons have no defense", () => {
        const weapon = new Item("Steel Sword", ItemType.Weapon, {
            damage: { count: 2, sides: 6, bonus: 0 }
        });

        expect(weapon.defense).toBe(0);
    });

    test("consumables have no defense", () => {
        const potion = new Item("Health Potion", ItemType.Consumable, {
            strength: 25
        });

        expect(potion.defense).toBe(0);
    });
});
