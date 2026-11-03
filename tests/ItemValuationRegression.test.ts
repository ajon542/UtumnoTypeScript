import { Item, ItemType, ConsumableEffect } from "../src/items/Item";
import { cloneStockItem, cloneSoldConsumable } from "../src/items/ItemFactory";
import { EquipmentSlot } from "../src/items/EquipmentSlot";
import { WEAPON_DEFINITIONS } from "../src/data/WeaponConfig";
import { ARMOR_DEFINITIONS, WEARABLE_ARMOR_DEFINITIONS } from "../src/data/ArmorConfig";
import { DiceSystem } from "../src/systems/DiceSystem";

describe("M2.29 valuation and copy regressions", () => {
    test("all weapon definitions and damage options retain original valuation", () => {
        for (const definition of WEAPON_DEFINITIONS) {
            for (const damage of definition.damageOptions) {
                const item = new Item(definition.name, ItemType.Weapon, { damage });
                const expected = Math.max(1, Math.round(definition.basePrice + DiceSystem.average(damage) * 10));
                expect(item.value).toBe(expected);
                expect(item.sellValue).toBe(Math.max(1, Math.floor(expected / 2)));
            }
        }
    });

    test("legacy and wearable armor retain original valuation", () => {
        for (const def of ARMOR_DEFINITIONS) {
            for (const defense of [def.minDefense, def.maxDefense]) {
                expect(new Item(def.name, ItemType.Armor, { defense }).value)
                    .toBe(Math.max(1, def.basePrice + defense * 10));
            }
        }
        for (const def of WEARABLE_ARMOR_DEFINITIONS) {
            expect(new Item(def.name, ItemType.Armor, { defense: def.defense, equipmentSlot: def.slot }).value)
                .toBe(Math.max(1, def.basePrice + def.defense * 10));
        }
    });

    test("explicit value, unknown items, and minimum sell price remain unchanged", () => {
        expect(new Item("Any", ItemType.Consumable, { baseValue: 0 }).value).toBe(0);
        expect(new Item("Any", ItemType.Consumable, { baseValue: 0 }).sellValue).toBe(1);
        expect(new Item("Unknown", ItemType.Weapon, { damage: { count: 1, sides: 2, bonus: 0 } }).value).toBe(15);
        expect(new Item("Unknown", ItemType.Armor, { defense: 5 }).value).toBe(1);
        expect(new Item("Unknown", ItemType.Consumable).value).toBe(1);
    });

    test("stock cloning retains metadata and independent dice", () => {
        const item = new Item("Test", ItemType.Weapon, {
            damage: { count: 2, sides: 6, bonus: 1 }, baseValue: 42,
            equipmentSlot: EquipmentSlot.MainHand, visualId: "sprite"
        });
        const copy = cloneStockItem(item);
        expect(copy).not.toBe(item);
        expect(copy.damage).toEqual(item.damage);
        expect(copy.damage).not.toBe(item.damage);
        expect(copy.visualId).toBe("sprite");
        expect(copy.value).toBe(42);
    });

    test("consumable sale copy retains historical option selection", () => {
        const item = new Item("Potion", ItemType.Consumable, {
            effect: ConsumableEffect.Heal, strength: 25, baseValue: 250,
            visualId: "special"
        });
        const copy = cloneSoldConsumable(item);
        expect(copy).not.toBe(item);
        expect(copy.effect).toBe(ConsumableEffect.Heal);
        expect(copy.strength).toBe(25);
        expect(copy.baseValue).toBe(250);
        expect(copy.visualId).toBeUndefined();
    });
});
