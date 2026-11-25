import { SHOP_DEFINITIONS, createTownShops } from "../src/shops/ShopConfig";
import { TownShopType } from "../src/dungeon/TownGenerator";
import { ItemType, ConsumableEffect } from "../src/items/Item";
import { EquipmentSlot } from "../src/items/EquipmentSlot";
import { WEARABLE_ARMOR_DEFINITIONS } from "../src/data/ArmorConfig";
import { LootSystem } from "../src/systems/LootSystem";
import {
    createWeaponItem, createWearableArmorItem, createConsumableItem,
    findWeaponDefinition, findWearableArmorDefinition, findConsumableDefinition
} from "../src/items/ItemFactory";

describe("M2.28 shared item definitions and constructors", () => {
    test("shop stock remains in original order, including repeated consumables", () => {
        const weapons = SHOP_DEFINITIONS.find(d => d.type === TownShopType.Weaponsmith)!.inventory;
        expect(weapons.map(i => [i.name, i.damage])).toEqual([
            ["Iron Sword", { count: 1, sides: 8, bonus: 0 }],
            ["Steel Sword", { count: 2, sides: 6, bonus: 0 }],
            ["Mithril Sword", { count: 2, sides: 8, bonus: 2 }]
        ]);
        const general = SHOP_DEFINITIONS.find(d => d.type === TownShopType.GeneralStore)!.inventory;
        expect(general.map(i => i.name)).toEqual(["Rusty Sword", "Ragged Tunic"]);
        expect(general[1].equipmentSlot).toBe(EquipmentSlot.Chest);
        expect(general[1].baseValue).toBe(5);
        const alchemist = SHOP_DEFINITIONS.find(d => d.type === TownShopType.Alchemist)!.inventory;
        expect(alchemist.map(i => i.name)).toEqual([
            ...Array(4).fill("Health Potion"), ...Array(3).fill("Town Portal Scroll")
        ]);
        expect(alchemist[0].effect).toBe(ConsumableEffect.Heal);
        expect(alchemist[0].strength).toBe(25);
        expect(alchemist[0].baseValue).toBe(250);
        expect(alchemist[4].effect).toBe(ConsumableEffect.TownPortal);
        expect(alchemist[4].baseValue).toBe(100);
        const armor = SHOP_DEFINITIONS.find(d => d.type === TownShopType.Armoury)!.inventory;
        expect(armor.map(i => i.name)).toEqual(
            WEARABLE_ARMOR_DEFINITIONS.filter(d => d.minDepth <= 10 && d.maxDepth >= 1).map(d => d.name)
        );
    });

    test("factories preserve item options and allocate independent damage objects", () => {
        const damage = { count: 2, sides: 6, bonus: 0 };
        const weapon = createWeaponItem(findWeaponDefinition("Steel Sword"), damage);
        expect(weapon.type).toBe(ItemType.Weapon);
        expect(weapon.damage).toEqual(damage);
        expect(weapon.damage).not.toBe(damage);
        const armor = createWearableArmorItem(findWearableArmorDefinition("Ragged Tunic"));
        expect([armor.type, armor.defense, armor.baseValue, armor.equipmentSlot]).toEqual([
            ItemType.Armor, 1, 5, EquipmentSlot.Chest
        ]);
        const potion = createConsumableItem(findConsumableDefinition("Health Potion"));
        expect([potion.effect, potion.strength, potion.baseValue]).toEqual([
            ConsumableEffect.Heal, 25, 250
        ]);
    });

    test("original equipment shops randomly sample distinct imported kinds", () => {
        const random = jest.spyOn(Math, "random").mockReturnValue(0);
        try {
            const shops = createTownShops();
            expect(shops.size).toBe(4);
            // Four weapons and one additional armour kind are sampled;
            // staples and consumables no longer consume random draws.
            expect(random).toHaveBeenCalledTimes(5);
            const weapons = shops.get(TownShopType.Weaponsmith)!.inventory;
            const armour = shops.get(TownShopType.Armoury)!.inventory;
            expect(weapons.length).toBeGreaterThanOrEqual(4);
            expect(armour.length).toBeGreaterThanOrEqual(4);
            expect(weapons.every(item => item.originalKindId !== undefined)).toBe(true);
            expect(armour.every(item => item.originalKindId !== undefined)).toBe(true);
            expect(new Set(weapons.map(item => item.originalKindId)).size).toBe(weapons.length);
        } finally {
            random.mockRestore();
        }
    });

});
