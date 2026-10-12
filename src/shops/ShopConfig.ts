
import { Item, ItemType, ConsumableEffect } from "../items/Item";
import { Shop } from "./Shop";
import { TownShopType } from "../dungeon/TownGenerator";

export interface ShopDefinition {
    name: string;
    acceptedTypes: ItemType[];
    inventory: Item[];
}

export const SHOP_DEFINITIONS: ShopDefinition[] = [
    {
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
        name: "Armoury",
        acceptedTypes: [ItemType.Armor],
        inventory: [
            new Item("Iron Armor", ItemType.Armor, {
                defense: 2
            }),
            new Item("Steel Armor", ItemType.Armor, {
                defense: 5
            }),
            new Item("Mithril Armor", ItemType.Armor, {
                defense: 8
            })
        ]
    },
    {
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
            new Item("Rusty Armor", ItemType.Armor, {
                defense: 1
            })
        ]
    },
    {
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

export function createTownShops(): Map<TownShopType, Shop> {
    const shops = new Map<TownShopType, Shop>();

    const shopTypes = [
        TownShopType.Weaponsmith,
        TownShopType.Armoury,
        TownShopType.GeneralStore,
        TownShopType.Alchemist
    ];

    SHOP_DEFINITIONS.forEach((definition, index) => {
        const inventory = definition.inventory.map(item =>
            new Item(item.name, item.type, {
                effect: item.effect,
                baseValue: item.baseValue,
                damage: item.damage ? { ...item.damage } : undefined,
                defense: item.defense,
                strength: item.strength
            })
        );

        shops.set(
            shopTypes[index],
            new Shop(
                definition.name,
                [...definition.acceptedTypes],
                inventory
            )
        );
    });

    return shops;
}