/** Equipment slots are stable IDs, independent of material or item name. */
export enum EquipmentSlot {
    Head = "head",
    Chest = "chest",
    Hands = "hands",
    Legs = "legs",
    Feet = "feet",
    MainHand = "mainHand",
    OffHand = "offHand",
    RingLeft = "ringLeft",
    RingRight = "ringRight",
    Amulet = "amulet",
    Cloak = "cloak",
    Light = "light"
}

export const ARMOR_SLOTS = [
    EquipmentSlot.Head,
    EquipmentSlot.Chest,
    EquipmentSlot.Hands,
    EquipmentSlot.Legs,
    EquipmentSlot.Feet
] as const;

export type ArmorSlot = typeof ARMOR_SLOTS[number];

/** Non-armour slots are reserved for later gameplay work. */
export const EQUIPMENT_SLOTS = Object.values(EquipmentSlot);
