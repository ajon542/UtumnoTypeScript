export interface ArmorDefinition {
    name: string;
    minDepth: number;
    maxDepth: number;
    minDefense: number;
    maxDefense: number;
    basePrice: number;
}

export const ARMOR_DEFINITIONS: ArmorDefinition[] = [
    {
        name: "Rusty Armor",
        minDepth: 1,
        maxDepth: 5,
        minDefense: 1,
        maxDefense: 2,
        basePrice: 5
    },
    {
        name: "Iron Armor",
        minDepth: 1,
        maxDepth: 15,
        minDefense: 2,
        maxDefense: 4,
        basePrice: 20
    },
    {
        name: "Steel Armor",
        minDepth: 6,
        maxDepth: 30,
        minDefense: 4,
        maxDefense: 7,
        basePrice: 50
    },
    {
        name: "Mithril Armor",
        minDepth: 16,
        maxDepth: 50,
        minDefense: 7,
        maxDefense: 11,
        basePrice: 150
    },
    {
        name: "Adamantine Armor",
        minDepth: 31,
        maxDepth: Number.POSITIVE_INFINITY,
        minDefense: 11,
        maxDefense: 16,
        basePrice: 400
    }
];

// Individually wearable armour. These are separate from legacy whole-outfit
// definitions above, retained for backward compatibility and item valuation.
import { ArmorSlot, EquipmentSlot } from "../items/EquipmentSlot";

export interface WearableArmorDefinition {
    name: string;
    slot: ArmorSlot;
    minDepth: number;
    maxDepth: number;
    defense: number;
    basePrice: number;
}

export const WEARABLE_ARMOR_DEFINITIONS: WearableArmorDefinition[] = [
    { name: "Cloth Hood", slot: EquipmentSlot.Head, minDepth: 1, maxDepth: 8, defense: 1, basePrice: 8 },
    { name: "Leather Cap", slot: EquipmentSlot.Head, minDepth: 1, maxDepth: 14, defense: 2, basePrice: 25 },
    { name: "Chainmail Coif", slot: EquipmentSlot.Head, minDepth: 5, maxDepth: 26, defense: 3, basePrice: 55 },
    { name: "Iron Helmet", slot: EquipmentSlot.Head, minDepth: 8, maxDepth: 34, defense: 4, basePrice: 75 },
    { name: "Steel Helmet", slot: EquipmentSlot.Head, minDepth: 15, maxDepth: Infinity, defense: 5, basePrice: 110 },
    { name: "Ragged Tunic", slot: EquipmentSlot.Chest, minDepth: 1, maxDepth: 8, defense: 1, basePrice: 5 },
    { name: "Leather Vest", slot: EquipmentSlot.Chest, minDepth: 1, maxDepth: 16, defense: 3, basePrice: 35 },
    { name: "Chainmail Shirt", slot: EquipmentSlot.Chest, minDepth: 5, maxDepth: 27, defense: 5, basePrice: 90 },
    { name: "Iron Cuirass", slot: EquipmentSlot.Chest, minDepth: 9, maxDepth: 36, defense: 7, basePrice: 145 },
    { name: "Steel Breastplate", slot: EquipmentSlot.Chest, minDepth: 16, maxDepth: Infinity, defense: 9, basePrice: 220 },
    { name: "Cloth Gloves", slot: EquipmentSlot.Hands, minDepth: 1, maxDepth: 8, defense: 1, basePrice: 7 },
    { name: "Leather Gloves", slot: EquipmentSlot.Hands, minDepth: 1, maxDepth: 16, defense: 2, basePrice: 18 },
    { name: "Chainmail Gloves", slot: EquipmentSlot.Hands, minDepth: 6, maxDepth: 28, defense: 3, basePrice: 45 },
    { name: "Iron Gauntlets", slot: EquipmentSlot.Hands, minDepth: 10, maxDepth: 36, defense: 4, basePrice: 80 },
    { name: "Steel Gauntlets", slot: EquipmentSlot.Hands, minDepth: 16, maxDepth: Infinity, defense: 5, basePrice: 120 },
    { name: "Cloth Trousers", slot: EquipmentSlot.Legs, minDepth: 1, maxDepth: 8, defense: 1, basePrice: 8 },
    { name: "Leather Leggings", slot: EquipmentSlot.Legs, minDepth: 1, maxDepth: 16, defense: 2, basePrice: 28 },
    { name: "Chainmail Leggings", slot: EquipmentSlot.Legs, minDepth: 6, maxDepth: 28, defense: 4, basePrice: 60 },
    { name: "Iron Greaves", slot: EquipmentSlot.Legs, minDepth: 10, maxDepth: 36, defense: 5, basePrice: 95 },
    { name: "Steel Greaves", slot: EquipmentSlot.Legs, minDepth: 16, maxDepth: Infinity, defense: 7, basePrice: 150 },
    { name: "Worn Boots", slot: EquipmentSlot.Feet, minDepth: 1, maxDepth: 8, defense: 1, basePrice: 8 },
    { name: "Leather Boots", slot: EquipmentSlot.Feet, minDepth: 1, maxDepth: 16, defense: 2, basePrice: 20 },
    { name: "Chainmail Boots", slot: EquipmentSlot.Feet, minDepth: 6, maxDepth: 28, defense: 3, basePrice: 48 },
    { name: "Iron-shod Boots", slot: EquipmentSlot.Feet, minDepth: 10, maxDepth: 36, defense: 4, basePrice: 85 },
    { name: "Steel-plated Boots", slot: EquipmentSlot.Feet, minDepth: 16, maxDepth: Infinity, defense: 5, basePrice: 125 }
];
