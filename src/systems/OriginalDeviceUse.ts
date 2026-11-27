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
/** Browser selects an exact carried instance, unlike the original kind scan.
 * Empty selected staves/wands reject before a turn; charging rods retain the
 * original paid skill-check/failure path. No effect runs before this check. */
export function checkOriginalDeviceUse(player:Player,item:Item,rng:()=>number=Math.random):
    {outcome:"ready";spendsAction:true}|DeviceUseResult {
    const kind=originalDeviceKind(item.originalKindId);
    if(item.type!==ItemType.Device||!kind||!player.inventory.includes(item)||player.isDead||player.isParalyzed)return {outcome:"invalid",spendsAction:false};
    if(kind.category!=="rod"&&item.devicePval===0)return {outcome:"empty",spendsAction:false};
    const skill=warriorDeviceSkill(statIndex(player.effectiveStat("int")),player.level);
    if(!originalDeviceUseSucceeds(skill,kind.level,player.isConfused,rng))return {outcome:"failed",spendsAction:true};
    if(kind.category==="rod"&&item.devicePval!==0)return {outcome:"charging",spendsAction:true};
    return {outcome:"ready",spendsAction:true};
}
/** Commit a successful check exactly once, including a paid identify cancellation. */
export function finishOriginalDeviceUse(player:Player,item:Item,knowledge:ItemIdentification,
    result:DeviceEffectResult,overflow:(item:Item)=>void,beforeConsume?:()=>void):DeviceUseResult {
    const kind=originalDeviceKind(item.originalKindId);
    if(item.type!==ItemType.Device||!kind||!player.inventory.includes(item))return {outcome:"invalid",spendsAction:false};
    knowledge.markTried(item);
    if(result.observed&&knowledge.discoverDevice(item))player.gainExperience(originalDeviceDiscoveryExperience(kind,player.level));
    if(!result.consume)return {outcome:"cancelled",spendsAction:true};
    beforeConsume?.();
    const pval=kind.category==="rod"?kind.recharge!:item.devicePval!-1;
    if(item.quantity===1){item.devicePval=pval;player.combineDeviceStacks();return {outcome:"used",spendsAction:true,usedItem:item};}
    const used=cloneStockItem(item); used.devicePval=pval;
    player.removeItem(item,1);
    const carried=player.addItem(used); if(!carried)overflow(used);
    return {outcome:"used",spendsAction:true,usedItem:carried??used};
}
/** Synchronous adapter for effects not requiring a second selection. */
export function attemptOriginalDevice(
    player:Player,item:Item,knowledge:ItemIdentification,
    effect:(kind:OriginalDeviceKind)=>DeviceEffectResult,
    overflow:(item:Item)=>void,rng:()=>number=Math.random
):DeviceUseResult {
    const check=checkOriginalDeviceUse(player,item,rng);
    if(check.outcome!=="ready")return check;
    return finishOriginalDeviceUse(player,item,knowledge,effect(originalDeviceKind(item.originalKindId)!),overflow);
}
