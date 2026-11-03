import { WEARABLE_ARMOR_DEFINITIONS } from "../data/ArmorConfig";
import { EquipmentSlot } from "../items/EquipmentSlot";

import { Item, ItemType, ConsumableEffect } from "../items/Item";
import { Shop } from "./Shop";
import { TownShopType } from "../dungeon/TownGenerator";

export interface ShopDefinition {
    type: TownShopType;
    name: string;
    acceptedTypes: ItemType[];
    inventory: Item[];
}

export const SHOP_DEFINITIONS: ShopDefinition[] = [
    {
        type: TownShopType.Weaponsmith,
        name: "Weaponsmith",
        acceptedTypes: [ItemType.Weapon],
        inventory: [
            new Item("Iron Sword", ItemType.Weapon, {
                damage: { count: 1, sides: 8, bonus: 0 }
            }),
            new Item("Steel Sword", ItemType.Weapon, {
                damage: { count: 2, sides: 6, bonus: 0 }
            }),
            new Item("Mithril Sword", ItemType.Weapon, {
                damage: { count: 2, sides: 8, bonus: 2 }
            })
        ]
    },
    {
        type: TownShopType.Armoury,
        name: "Armoury",
        acceptedTypes: [ItemType.Armor],
        inventory: WEARABLE_ARMOR_DEFINITIONS
            .filter(definition => definition.minDepth <= 10 && definition.maxDepth >= 1)
            .map(definition => new Item(definition.name, ItemType.Armor, {
                equipmentSlot: definition.slot,
                defense: definition.defense,
                baseValue: definition.basePrice
            }))
    },
    {
        type: TownShopType.GeneralStore,
        name: "General Store",
        acceptedTypes: [
            ItemType.Weapon,
            ItemType.Armor,
            ItemType.Consumable
        ],
        inventory: [
            new Item("Rusty Sword", ItemType.Weapon, {
                damage: { count: 1, sides: 4, bonus: 0 }
            }),
            new Item("Ragged Tunic", ItemType.Armor, {
                equipmentSlot: EquipmentSlot.Chest,
                defense: 1, baseValue: 5
            })
        ]
    },
    {
        type: TownShopType.Alchemist,
        name: "Alchemist",
        acceptedTypes: [ItemType.Consumable],
        inventory: [
            new Item("Health Potion", ItemType.Consumable, {
                effect: ConsumableEffect.Heal,
                strength: 25,
                baseValue: 250
            }),
            new Item("Health Potion", ItemType.Consumable, {
                effect: ConsumableEffect.Heal,
                strength: 25,
                baseValue: 250
            }),
            new Item("Health Potion", ItemType.Consumable, {
                effect: ConsumableEffect.Heal,
                strength: 25,
                baseValue: 250
            }),
            new Item("Health Potion", ItemType.Consumable, {
                effect: ConsumableEffect.Heal,
                strength: 25,
                baseValue: 250
            }),
            new Item("Town Portal Scroll", ItemType.Consumable, {
                effect: ConsumableEffect.TownPortal,
                baseValue: 100
            }),
            new Item("Town Portal Scroll", ItemType.Consumable, {
                effect: ConsumableEffect.TownPortal,
                baseValue: 100
            }),
            new Item("Town Portal Scroll", ItemType.Consumable, {
                effect: ConsumableEffect.TownPortal,
                baseValue: 100
            })
        ]
    }
];

export function cloneItem(item: Item): Item {
    return new Item(item.name, item.type, {
        effect: item.effect,
        baseValue: item.baseValue,
        damage: item.damage ? { ...item.damage } : undefined,
        defense: item.defense,
        strength: item.strength,
        equipmentSlot: item.equipmentSlot,
        visualId: item.visualId
    });
}

export function generateShopInventory(definition: ShopDefinition): Item[] {
    const pool = definition.inventory;
    if (pool.length === 0) return [];
    // Preserve the original stock size, but randomize which items appear.
    return Array.from({ length: pool.length }, () =>
        cloneItem(pool[Math.floor(Math.random() * pool.length)])
    );
}

export function createTownShops(): Map<TownShopType, Shop> {
    const shops = new Map<TownShopType, Shop>();
    SHOP_DEFINITIONS.forEach(definition => {
        shops.set(
            definition.type,
            new Shop(definition.name, [...definition.acceptedTypes],
                generateShopInventory(definition))
        );
    });

    return shops;
}
