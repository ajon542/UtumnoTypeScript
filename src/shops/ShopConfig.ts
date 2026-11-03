import { isOriginalMonsterMode } from "../data/OriginalMonsterMode";
import { ORIGINAL_WEAPON_KINDS, ORIGINAL_ARMOR_KINDS } from "../data/OriginalEquipment";
import { EquipmentSlot } from "../items/EquipmentSlot";
import { wearableArmorOverlappingDepthRange } from "../data/EquipmentEligibility";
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
        inventory: wearableArmorOverlappingDepthRange(1, 10)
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
    if(isOriginalMonsterMode() && definition.type === TownShopType.Weaponsmith) {
        const eligible = ORIGINAL_WEAPON_KINDS.filter(k => k.depth <= 5 && k.value >= 10 && k.value <= 225);
        // Every restock offers a stable basic dagger plus four varied, affordable weapons.
        const basic = ORIGINAL_WEAPON_KINDS.find(k => k.sourceId === 43)!;
        const pool = eligible.filter(k => k.sourceId !== basic.sourceId);
        const selected = [basic, ...Array.from({length:4}, () => pool[Math.floor(Math.random()*pool.length)])];
        return selected.map(k => new Item(k.name, ItemType.Weapon, {
            damage:{count:k.dice[0],sides:k.dice[1],bonus:k.toDamage},
            toHit:k.toHit, attackIntervalMs:Math.max(350,500+Math.floor(k.weight/30)),
            baseValue:k.value, originalKindId:k.sourceId
        }));
    }
    if(isOriginalMonsterMode() && definition.type === TownShopType.Armoury) {
        const eligible = ORIGINAL_ARMOR_KINDS.filter(k => k.depth <= 5 && k.value <= 150);
        const fixed = [91,94,101,103,125].map(id => ORIGINAL_ARMOR_KINDS.find(k => k.sourceId === id)!);
        const selected = fixed.map((k, i) => i < 2 ? k : eligible[Math.floor(Math.random()*eligible.length)]);
        return selected.map(k => new Item(k.name, ItemType.Armor, {
            equipmentSlot:EquipmentSlot[k.slot as keyof typeof EquipmentSlot],
            defense:k.armor,toHit:k.toHit,baseValue:k.value,originalKindId:k.sourceId
        }));
    }
    if(isOriginalMonsterMode() && definition.type === TownShopType.GeneralStore) {
        const k=ORIGINAL_WEAPON_KINDS.find(x=>x.sourceId===43)!;
        return [new Item(k.name,ItemType.Weapon,{damage:{count:k.dice[0],sides:k.dice[1],bonus:k.toDamage},baseValue:k.value,toHit:k.toHit,attackIntervalMs:Math.max(350,500+Math.floor(k.weight/30)),originalKindId:k.sourceId})];
    }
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
