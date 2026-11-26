import { originalDeviceKind, type OriginalDeviceKind } from "../data/OriginalDeviceData";
import { Player } from "../entities/Player";
import { Item, ItemType } from "../items/Item";
import { cloneStockItem } from "../items/ItemFactory";
import { ItemIdentification } from "./ItemIdentification";
import { originalDeviceDiscoveryExperience, originalDeviceUseSucceeds, warriorDeviceSkill } from "./OriginalDeviceRules";
import { statIndex } from "./WarriorStartingAttributes";

export interface DeviceEffectResult { observed:boolean; consume:boolean; }
export type DeviceUseOutcome = "invalid" | "failed" | "empty" | "charging" | "cancelled" | "used";
export interface DeviceUseResult { outcome:DeviceUseOutcome; spendsAction:boolean; usedItem?:Item; }
/** Source cmd6.cpp do_zap: caller supplies the effect implementation and action clock.
 * No device effect is connected to live input until it has been implemented.
 * Overflow uses the same floor sink as equipment removal, preserving every unit. */
export function attemptOriginalDevice(
    player:Player,item:Item,knowledge:ItemIdentification,
    effect:(kind:OriginalDeviceKind)=>DeviceEffectResult,
    overflow:(item:Item)=>void,rng:()=>number=Math.random
):DeviceUseResult {
    const kind=originalDeviceKind(item.originalKindId);
    if(item.type!==ItemType.Device||!kind||!player.inventory.includes(item))return {outcome:"invalid",spendsAction:false};
    const skill=warriorDeviceSkill(statIndex(player.effectiveStat("int")),player.level);
    if(!originalDeviceUseSucceeds(skill,kind.level,player.isConfused,rng))return {outcome:"failed",spendsAction:true};
    if(kind.category==="rod"?item.devicePval!==0:item.devicePval===0)return {outcome:kind.category==="rod"?"charging":"empty",spendsAction:true};
    const result=effect(kind);
    knowledge.markTried(item);
    if(result.observed&&knowledge.discoverDevice(item))player.gainExperience(originalDeviceDiscoveryExperience(kind,player.level));
    if(!result.consume)return {outcome:"cancelled",spendsAction:true};
    const pval=kind.category==="rod"?kind.recharge!:item.devicePval!-1;
    if(item.quantity===1){item.devicePval=pval;player.combineDeviceStacks();return {outcome:"used",spendsAction:true,usedItem:item};}
    const used=cloneStockItem(item); used.devicePval=pval;
    player.removeItem(item,1);
    const carried=player.addItem(used); if(!carried)overflow(used);
    return {outcome:"used",spendsAction:true,usedItem:carried??used};
}
