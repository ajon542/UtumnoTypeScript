import { WEARABLE_ARMOR_DEFINITIONS } from "../data/ArmorConfig";
import {
    createWeaponItem, createWearableArmorItem, createConsumableItem,
    findWeaponDefinition, findWearableArmorDefinition, findConsumableDefinition, cloneStockItem
} from "../items/ItemFactory";


import { Item, ItemType } from "../items/Item";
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
            createWeaponItem(findWeaponDefinition("Iron Sword"), { count: 1, sides: 8, bonus: 0 }),
            createWeaponItem(findWeaponDefinition("Steel Sword"), { count: 2, sides: 6, bonus: 0 }),
            createWeaponItem(findWeaponDefinition("Mithril Sword"), { count: 2, sides: 8, bonus: 2 })
        ]
    },
    {
        type: TownShopType.Armoury,
        name: "Armoury",
        acceptedTypes: [ItemType.Armor],
        inventory: WEARABLE_ARMOR_DEFINITIONS
            .filter(definition => definition.minDepth <= 10 && definition.maxDepth >= 1)
            .map(createWearableArmorItem)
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
            createWeaponItem(findWeaponDefinition("Rusty Sword"), { count: 1, sides: 4, bonus: 0 }),
            createWearableArmorItem(findWearableArmorDefinition("Ragged Tunic"))
        ]
    },
    {
        type: TownShopType.Alchemist,
        name: "Alchemist",
        acceptedTypes: [ItemType.Consumable],
        inventory: [
            ...Array.from({ length: 4 }, () => createConsumableItem(findConsumableDefinition("Health Potion"))),
            ...Array.from({ length: 3 }, () => createConsumableItem(findConsumableDefinition("Town Portal Scroll")))
        ]
    }
];

/** Kept as a public compatibility alias for existing callers. */
export const cloneItem = cloneStockItem;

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
