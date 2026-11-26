import { Item, ItemType } from "../items/Item";
import { EquipmentSlot } from "../items/EquipmentSlot";

import { originalRangedKind } from "./OriginalRangedData";
export * from "./OriginalRangedData";
export function createOriginalRangedItem(id: number): Item | undefined {
    const k=originalRangedKind(id); if(!k)return undefined;
    return new Item(k.name,k.multiplier?ItemType.Launcher:ItemType.Ammunition,{originalKindId:id,baseValue:k.value,
        equipmentSlot:k.multiplier?EquipmentSlot.Launcher:EquipmentSlot.Ammunition,
        ...(k.dice?{damage:{count:k.dice[0],sides:k.dice[1],bonus:0}}:{})});
}
export function compatibleRangedEquipment(launcher?:Item,ammo?:Item):boolean {
    return launcher?.type===ItemType.Launcher && ammo?.type===ItemType.Ammunition &&
        originalRangedKind(launcher.originalKindId)?.family===originalRangedKind(ammo.originalKindId)?.family;
}
export function originalRangedDescription(item:Item):string|undefined {
    const k=originalRangedKind(item.originalKindId);
    if(item.type===ItemType.Launcher&&k?.multiplier)return `×${k.multiplier} ${k.family}`+(item.equipmentKnown?` | Hit ${item.toHit}, Dam ${item.additionalDamage}`:" | Magic unknown");
    if(item.type===ItemType.Ammunition&&item.damage&&k?.dice)return (item.equipmentKnown?`${item.damage.count}d${item.damage.sides} | Hit ${item.toHit}, Dam ${item.damage.bonus}`:`${k.dice[0]}d${k.dice[1]} | Magic unknown`);
    return undefined;
}
