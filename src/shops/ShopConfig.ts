import { isOriginalMonsterMode } from "../data/OriginalMonsterMode";
import { createOriginalConsumable, originalConsumableKind } from "../data/OriginalConsumables";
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

/** Convert source equipment kinds without changing their combat stats or shop prices. */
function originalWeaponStock(kind: typeof ORIGINAL_WEAPON_KINDS[number]): Item {
    return new Item(kind.name, ItemType.Weapon, {
        damage: { count: kind.dice[0], sides: kind.dice[1], bonus: kind.toDamage },
        toHit: kind.toHit,
        baseValue: kind.value,
        originalKindId: kind.sourceId
    });
}

function originalArmorStock(kind: typeof ORIGINAL_ARMOR_KINDS[number]): Item {
    const slot = EquipmentSlot[kind.slot as keyof typeof EquipmentSlot];
    if (!slot) throw new Error(`Unsupported original armour slot: ${kind.slot}`);
    return new Item(kind.name, ItemType.Armor, {
        equipmentSlot: slot, defense: kind.armor, toHit: kind.toHit,
        baseValue: kind.value, originalKindId: kind.sourceId
    });
}

/** Random selection without duplicate equipment kinds within a single restock. */
function sampleDistinct<T>(pool: readonly T[], count: number): T[] {
    const remaining = [...pool];
    const selected: T[] = [];
    while (selected.length < count && remaining.length > 0) {
        const index = Math.floor(Math.random() * remaining.length);
        selected.push(remaining.splice(index, 1)[0]);
    }
    return selected;
}

/** Early town stocks original, affordable kinds; these ranges are shop adaptations,
 * not a claim to reproduce AngbandPlus's complete store generation algorithm. */
export function generateShopInventory(definition: ShopDefinition): Item[] {
    if (isOriginalMonsterMode()) {
        switch (definition.type) {
            case TownShopType.Alchemist: {
                const staple = definition.inventory.map(cloneStockItem);
                // Actual original item types, sold identified by the shopkeeper.
                const special = [237, 240, 176, 176, 185].map(id =>
                    createOriginalConsumable(originalConsumableKind(id)!)!);
                return [...staple, ...special];
            }
            case TownShopType.Weaponsmith: {
                const basic = ORIGINAL_WEAPON_KINDS.find(k => k.sourceId === 43)!;
                const pool = ORIGINAL_WEAPON_KINDS.filter(k =>
                    k.sourceId !== basic.sourceId && k.depth <= 5 && k.value >= 10 && k.value <= 225
                );
                return [basic, ...sampleDistinct(pool, 4)].map(originalWeaponStock);
            }
            case TownShopType.Armoury: {
                // At least one affordable option per represented armour slot.
                // The imported catalogue has no leg armour; don't invent any.
                const pool = ORIGINAL_ARMOR_KINDS.filter(k =>
                    k.depth <= 5 && k.value > 0 && k.value <= 150 &&
                    EquipmentSlot[k.slot as keyof typeof EquipmentSlot] !== undefined
                );
                const slots = ["Feet", "Head", "Chest", "Hands"];
                const staple = slots.map(slot =>
                    pool.filter(k => k.slot === slot).sort((a, b) => a.value - b.value)[0]
                ).filter((kind): kind is typeof pool[number] => kind !== undefined);
                const extra = sampleDistinct(pool.filter(k =>
                    !staple.some(s => s.sourceId === k.sourceId)), 1);
                return [...staple, ...extra].map(originalArmorStock);
            }
            case TownShopType.GeneralStore: {
                const basic = ORIGINAL_WEAPON_KINDS.find(k => k.sourceId === 43)!;
                const basics = [101, 125].map(id => ORIGINAL_ARMOR_KINDS.find(k => k.sourceId === id)!)
                    .map(originalArmorStock);
                return [
                    originalWeaponStock(basic), ...basics,
                    createConsumableItem(findConsumableDefinition("Health Potion")),
                    createConsumableItem(findConsumableDefinition("Town Portal Scroll"))
                ];
            }
        }
    }
    const pool = definition.inventory;
    if (pool.length === 0) return [];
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
