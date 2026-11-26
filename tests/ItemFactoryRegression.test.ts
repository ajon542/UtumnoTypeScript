import { SHOP_DEFINITIONS, createTownShops, generateShopInventory } from "../src/shops/ShopConfig";
import { TownShopType } from "../src/dungeon/TownGenerator";
import { ItemType, ConsumableEffect } from "../src/items/Item";
import { EquipmentSlot } from "../src/items/EquipmentSlot";
import {
    createWeaponItem, createWearableArmorItem, createConsumableItem,
    findWeaponDefinition, findWearableArmorDefinition, findConsumableDefinition
} from "../src/items/ItemFactory";

describe("M2.28 shared item definitions and constructors", () => {
    test("shop stock comes from original kinds, not the historical manufactured stock", () => {
        for(const definition of SHOP_DEFINITIONS){
            const stock=generateShopInventory(definition);
            expect(stock.length).toBeGreaterThan(0);
            expect(stock.every(i=>i.originalKindId!==undefined)).toBe(true);
            expect(stock.every(i=>!i.originalArtifact)).toBe(true);
            for(const id of definition.stapleIds)expect(stock.some(i=>i.originalKindId===id)).toBe(true);
        }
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

    test("original shops have four typed definitions, owners and independent stock", () => {
        const shops = createTownShops(()=>0.99);
        expect(shops.size).toBe(4);
        for(const shop of shops.values()){
            expect(shop.ownerName).toBeDefined();
            expect(shop.inventory.length).toBeGreaterThan(0);
            expect(new Set(shop.inventory).size).toBe(shop.inventory.length);
        }
    });

});
