import { Item, ItemType } from "../items/Item";
import { EquipmentSlot } from "../items/EquipmentSlot";

import { rollEquipmentPower, rollEquipmentBonuses, type OriginalLootQuality } from "./OriginalLootQuality";
import { rollOriginalEgo, rollEgoBonuses, type OriginalEgoKind } from "./OriginalEgos";
import { originalRangedKind } from "./OriginalRangedData";
export * from "./OriginalRangedData";
export function createOriginalRangedItem(id: number): Item | undefined {
    const k=originalRangedKind(id); if(!k)return undefined;
    return new Item(k.name,k.multiplier?ItemType.Launcher:ItemType.Ammunition,{originalKindId:id,baseValue:k.value,
        equipmentSlot:k.multiplier?EquipmentSlot.Launcher:EquipmentSlot.Ammunition,
        ...(k.dice?{damage:{count:k.dice[0],sides:k.dice[1],bonus:0}}:{})});
}
/** object.cpp a_m_aux_1; floor and monster drops share place_object's 6d7 pile. */
export function originalMissilePile(rng:()=>number):number {
    let count=0;for(let n=0;n<6;n++)count+=1+Math.floor(rng()*7);return count;
}
export function createMysteryOriginalRanged(id:number,depth:number,rng:()=>number=Math.random,quality:OriginalLootQuality="normal",power=rollEquipmentPower(depth,quality,rng),forcedEgo?:OriginalEgoKind):Item {
    const k=originalRangedKind(id);if(!k)throw new Error("Unknown ranged kind.");
    const [hit,damage]=rollEquipmentBonuses(depth,power,2,rng);
    const cursed=power<0&&hit+damage<0;
    const ego=forcedEgo??rollOriginalEgo(id,depth,power,rng);
    let count=k.dice?.[0]??0;
    // Original keeps rolling until failure, then caps at nine dice. Stop at
    // the cap here to avoid an unbounded loop for degenerate injected RNGs.
    if(k.dice&&power>1)while(count<9&&Math.floor(rng()*4*count*k.dice[1])===0)count++;
    const extra=ego?rollEgoBonuses(ego,rng,cursed):undefined;
    const bonus=damage+(extra?.damage??0);
    return new Item(k.name,k.multiplier?ItemType.Launcher:ItemType.Ammunition,{originalKindId:id,baseValue:k.value,originalMagicBaseValue:k.value,
        equipmentSlot:k.multiplier?EquipmentSlot.Launcher:EquipmentSlot.Ammunition,toHit:hit+(extra?.hit??0),equipmentKnown:false,cursed:cursed||ego?.cost===0,
        originalEgoId:ego?.id,equipmentProperties:extra?.properties,
        ...(k.dice?{damage:{count,sides:k.dice[1],bonus}}:{additionalDamage:bonus})});
}
export function compatibleRangedEquipment(launcher?:Item,ammo?:Item):boolean {
    return launcher?.type===ItemType.Launcher && ammo?.type===ItemType.Ammunition &&
        originalRangedKind(launcher.originalKindId)?.family===originalRangedKind(ammo.originalKindId)?.family;
}
export function originalRangedDescription(item:Item):string|undefined {
    const k=originalRangedKind(item.originalKindId);
    if(item.type===ItemType.Launcher&&k?.multiplier)return `×${k.multiplier+(item.equipmentKnown&&item.equipmentProperties?.flags?.includes("XTRA_MIGHT")?1:0)} ${k.family}`+(item.equipmentKnown?` | Hit ${item.toHit}, Dam ${item.additionalDamage}`:" | Magic unknown");
    if(item.type===ItemType.Ammunition&&item.damage&&k?.dice)return (item.equipmentKnown?`${item.damage.count}d${item.damage.sides} | Hit ${item.toHit}, Dam ${item.damage.bonus}`:`${k.dice[0]}d${k.dice[1]} | Magic unknown`);
    return undefined;
}
