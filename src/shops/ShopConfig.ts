import { TownShopType } from "../dungeon/TownGenerator";
import { Item, ItemType, ItemRarity, ConsumableEffect } from "../items/Item";
import { Shop } from "./Shop";

export function createTownShops(): Map<TownShopType, Shop> {
    return new Map<TownShopType, Shop>([
        [
            TownShopType.Weaponsmith,
            new Shop(
                "Weaponsmith",
                [ItemType.Weapon],
                [
                    new Item("Iron Sword", ItemType.Weapon, ItemRarity.Common, 3),
                    new Item("Steel Sword", ItemType.Weapon, ItemRarity.Uncommon, 5),
                    new Item("Knight's Blade", ItemType.Weapon, ItemRarity.Rare, 8)
                ]
            )
        ],
        [
            TownShopType.Armoury,
            new Shop(
                "Armoury",
                [ItemType.Armor],
                [
                    new Item("Leather Armour", ItemType.Armor, ItemRarity.Common, 2),
                    new Item("Chainmail", ItemType.Armor, ItemRarity.Uncommon, 4),
                    new Item("Plate Armour", ItemType.Armor, ItemRarity.Rare, 7)
                ]
            )
        ],
        [
            TownShopType.GeneralStore,
            new Shop(
                "General Store",
                [ItemType.Weapon, ItemType.Armor],
                [
                    new Item("Wooden Club", ItemType.Weapon, ItemRarity.Common, 1),
                    new Item("Wooden Club", ItemType.Weapon, ItemRarity.Common, 1),
                    new Item("Wooden Club", ItemType.Weapon, ItemRarity.Common, 1),
                    new Item("Wooden Club", ItemType.Weapon, ItemRarity.Common, 1),
                    new Item("Wooden Club", ItemType.Weapon, ItemRarity.Common, 1),
                    new Item("Wooden Club", ItemType.Weapon, ItemRarity.Common, 1),
                    new Item("Wooden Club", ItemType.Weapon, ItemRarity.Common, 1),
                    new Item("Wooden Club", ItemType.Weapon, ItemRarity.Common, 1),
                    new Item("Wooden Club", ItemType.Weapon, ItemRarity.Common, 1),
                    new Item("Wooden Club", ItemType.Weapon, ItemRarity.Common, 1),
                    new Item("Wooden Club", ItemType.Weapon, ItemRarity.Common, 1),
                    new Item("Wooden Club", ItemType.Weapon, ItemRarity.Common, 1),
                    new Item("Wooden Club", ItemType.Weapon, ItemRarity.Common, 1),
                    new Item("Wooden Club", ItemType.Weapon, ItemRarity.Common, 1),
                    new Item("Wooden Club", ItemType.Weapon, ItemRarity.Common, 1),
                    new Item("Padded Armour", ItemType.Armor, ItemRarity.Common, 1)
                ]
            )
        ],
        [
            TownShopType.Alchemist,
            new Shop(
                "Alchemist",
                [ItemType.Consumable],
                [
                    new Item("Health Potion", ItemType.Consumable, ItemRarity.Common, 25, ConsumableEffect.Heal),
                    new Item("Health Potion", ItemType.Consumable, ItemRarity.Common, 25, ConsumableEffect.Heal),
                    new Item("Health Potion", ItemType.Consumable, ItemRarity.Common, 25, ConsumableEffect.Heal),
                    new Item("Health Potion", ItemType.Consumable, ItemRarity.Common, 25, ConsumableEffect.Heal),
                    new Item("Town Portal Scroll", ItemType.Consumable, ItemRarity.Common, 0, ConsumableEffect.TownPortal, 100),
                    new Item("Town Portal Scroll", ItemType.Consumable, ItemRarity.Common, 0, ConsumableEffect.TownPortal, 100),
                    new Item("Town Portal Scroll", ItemType.Consumable, ItemRarity.Common, 0, ConsumableEffect.TownPortal, 100)
                ]
            )
        ]
    ]);
}