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

    test("town shop inventory generation retains one random call per stock item", () => {
        const random = jest.spyOn(Math, "random").mockReturnValue(0);
        try {
            const shops = createTownShops();
            const stockCount = SHOP_DEFINITIONS.reduce((n, d) => n + d.inventory.length, 0);
            expect(random).toHaveBeenCalledTimes(stockCount);
            expect(shops.size).toBe(4);
        } finally {
            random.mockRestore();
        }
    });

    test("loot generation keeps weapon selection then damage-option selection RNG calls", () => {
        const random = jest.spyOn(Math, "random").mockReturnValue(0);
        try {
            const item = new LootSystem().generateItem(1);
            expect(item.name).toBe("Rusty Sword");
            expect(item.damage).toEqual({ count: 1, sides: 4, bonus: 0 });
            expect(random).toHaveBeenCalledTimes(3);
        } finally {
            random.mockRestore();
        }
    });

    test("loot generation keeps armor selection RNG calls", () => {
        const random = jest.spyOn(Math, "random").mockReturnValue(0.75);
        try {
            const item = new LootSystem().generateItem(1);
            expect(item.type).toBe(ItemType.Armor);
            expect(random).toHaveBeenCalledTimes(2);
        } finally {
            random.mockRestore();
        }
    });
});
