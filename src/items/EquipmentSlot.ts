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
    Light = "light",
    Launcher = "launcher",
    Ammunition = "ammunition"
}

export const ARMOR_SLOTS = [
    EquipmentSlot.Head,
    EquipmentSlot.Chest,
    EquipmentSlot.Hands,
    EquipmentSlot.Legs,
    EquipmentSlot.Feet
] as const;

/** Equippable protection includes original shields and cloaks; legacy wearable definitions retain five slots. */
export const JEWELLERY_SLOTS = [EquipmentSlot.RingLeft, EquipmentSlot.RingRight, EquipmentSlot.Amulet] as const;
export function isRingSlot(slot: EquipmentSlot | undefined): boolean {
    return slot === EquipmentSlot.RingLeft || slot === EquipmentSlot.RingRight;
}
export function isJewellerySlot(slot: EquipmentSlot | undefined): boolean {
    return isRingSlot(slot) || slot === EquipmentSlot.Amulet;
}
// Historical name: includes all non-weapon wearable slots used by the player and arena profile.
export const EQUIPPABLE_ARMOR_SLOTS = [...ARMOR_SLOTS, EquipmentSlot.OffHand, EquipmentSlot.Cloak, ...JEWELLERY_SLOTS, EquipmentSlot.Light, EquipmentSlot.Launcher, EquipmentSlot.Ammunition] as const;

export type ArmorSlot = typeof EQUIPPABLE_ARMOR_SLOTS[number];

/** All equipment slots including ranged equipment. */
export const EQUIPMENT_SLOTS = Object.values(EquipmentSlot);
