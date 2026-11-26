import { Item, ItemType, ConsumableEffect } from "../items/Item";
import { EquipmentSlot } from "../items/EquipmentSlot";

// AngbandPlus dat/k_info.txt IDs 346–348; object.cpp half-capacity for generated lights.
export const ORIGINAL_LIGHT_KINDS = [
    { id: 346, name: "Torch", depth: 1, value: 2, initialFuel: 2500, capacity: 5000, radius: 4 },
    { id: 347, name: "Brass Lantern", depth: 3, value: 35, initialFuel: 7500, capacity: 15000, radius: 6 }
] as const;
export const OIL_KIND_ID = 348;
// Source calc_torch: artifact light radius 3 versus torch 1 and lantern 2.
// Utumno's established real-time radius adapter is 4/6/8 tiles.
const PHIAL_LIGHT = {id:500,name:"Phial",depth:1,value:10000,initialFuel:0,capacity:0,radius:8} as const;
export function isPermanentLight(item?:Item):boolean {
    return item?.equipmentSlot===EquipmentSlot.Light&&item.originalKindId===500&&item.originalArtifactId===1&&item.originalArtifact;
}
export function lightKind(item?: Item) {
    return isPermanentLight(item)?PHIAL_LIGHT:item?.equipmentSlot === EquipmentSlot.Light ? ORIGINAL_LIGHT_KINDS.find(k => k.id === item.originalKindId) : undefined;
}
export function createOriginalLight(id: number): Item | null {
    if (id === OIL_KIND_ID) return new Item("Flask of Oil", ItemType.Consumable, {baseValue:3, originalKindId:id, effect:ConsumableEffect.RefuelLight});
    const kind = ORIGINAL_LIGHT_KINDS.find(k => k.id === id);
    return kind ? new Item(kind.name, ItemType.Armor, {baseValue:kind.value, equipmentSlot:EquipmentSlot.Light, originalKindId:id, fuel:kind.initialFuel}) : null;
}
export function lightDescription(item: Item): string | undefined {
    const kind = lightKind(item);
    if(isPermanentLight(item))return `Permanent light | Radius: ${kind!.radius}`;
    return kind ? `Fuel: ${item.fuel ?? 0}/${kind.capacity} | Radius: ${(item.fuel ?? 0)>0 ? kind.radius : 0}` : item.originalKindId === OIL_KIND_ID ? "Refuels a brass lantern (+7500 fuel)" : undefined;
}
