import { ORIGINAL_DEVICE_KINDS } from "../data/OriginalDeviceData";
import { createOriginalDevice } from "../data/OriginalDevices";
import { isOriginalDeviceUsable } from "../data/OriginalDeviceCapabilities";
import { ORIGINAL_RANGED_KINDS, createOriginalRangedItem, createMysteryOriginalRanged } from "../data/OriginalRangedKinds";
import { BACKPACK_CAPACITY, MAX_BACKPACK_STACK, validPackStack } from "../items/BackpackRules";
import { createOriginalLight, ORIGINAL_LIGHT_KINDS } from "../data/OriginalLight";
import { ORIGINAL_JEWELLERY_KINDS, createOriginalJewellery } from "../data/OriginalJewellery";
import { normalizeEquipmentProperties, type EquipmentProperties } from "../items/EquipmentProperties";
import { Item, ItemType, ConsumableEffect, type ItemOptions } from "../items/Item";
import { EQUIPPABLE_ARMOR_SLOTS, EquipmentSlot } from "../items/EquipmentSlot";
import { ORIGINAL_WEAPON_KINDS, ORIGINAL_ARMOR_KINDS, createBaseOriginalWeapon, createBaseOriginalArmor, createOriginalEgoExample } from "../data/OriginalEquipment";
import { ORIGINAL_CONSUMABLE_KINDS, createOriginalConsumable } from "../data/OriginalConsumables";
import { CONSUMABLE_DEFINITIONS, createConsumableItem, createWeaponItem } from "../items/ItemFactory";
import { WEAPON_DEFINITIONS } from "../data/WeaponConfig";
import { WEARABLE_ARMOR_DEFINITIONS } from "../data/ArmorConfig";
import { createWearableArmorItem } from "../items/ItemFactory";
import type { Player } from "../entities/Player";
import type { ItemIdentification } from "../systems/ItemIdentification";
import { statIndex } from "../systems/WarriorStartingAttributes";

import { ORIGINAL_ARTIFACT_KINDS, ORIGINAL_ARTIFACT_BY_ID } from "../data/OriginalArtifactCatalog";
import { createOriginalArtifact, isOriginalArtifactSupported } from "../data/OriginalArtifacts";
import { ORIGINAL_EGO_KINDS, originalEgoTickets, isOriginalEgoSupported } from "../data/OriginalEgos";
// One representative original base kind per supported ego ID. No catalogue
// enumeration consumes the gameplay RNG or changes production allocation.
const egoExamples=ORIGINAL_EGO_KINDS.flatMap(ego=>{
    if(!isOriginalEgoSupported(ego))return [];
    const power=ego.cost===0?-2:2;
    const kindId=[43,103,130,125,91,98,95,123,73,78].find(id=>originalEgoTickets(id,power).includes(ego.id));
    if(kindId===undefined)return [];
    const create=()=>{if(kindId>=73&&kindId<=83){const item=createMysteryOriginalRanged(kindId,20,()=>.5,"normal",power,ego);item.equipmentKnown=true;return item;}return createOriginalEgoExample(kindId,ego.id);};
    return [{id:`ego:${kindId}:${ego.id}`,label:`Ego — ${create().equipmentLabel}`,create}];
});
/** Stable developer catalogue, no random enchantments. Actual Item factories. */
export const ARENA_ITEMS = [
    ...egoExamples,
    ...ORIGINAL_DEVICE_KINDS.filter(k=>isOriginalDeviceUsable(k.id)).map(k=>({id:`original:${k.id}`,label:`Device — ${k.name}`,create:()=>createOriginalDevice(k.id,()=>0.5,true)!})),
    ...ORIGINAL_ARTIFACT_KINDS.filter(isOriginalArtifactSupported).map(a=>({id:`artifact:${a.id}`,label:`Artifact — ${createOriginalArtifact(a,true).equipmentLabel}`,create:()=>createOriginalArtifact(a,true)})),
    ...ORIGINAL_RANGED_KINDS.map(k=>({id:`original:${k.id}`,label:`${k.multiplier ? "Launcher" : "Ammunition"} — ${k.name}`,create:()=>createOriginalRangedItem(k.id)!})),
    ...ORIGINAL_WEAPON_KINDS.map(k=>({id:`original:${k.sourceId}`,label:`Weapon — ${k.name}`,create:()=>createBaseOriginalWeapon(k)})),
    ...ORIGINAL_ARMOR_KINDS.map(k=>({id:`original:${k.sourceId}`,label:`Armour — ${k.name}`,create:()=>createBaseOriginalArmor(k)})),
    ...WEAPON_DEFINITIONS.map((k,i)=>({id:`weapon:${i}`,label:`Weapon — ${k.name} (adapter)`,create:()=>createWeaponItem(k,k.damageOptions[0])})),
    {id:"starting:shield",label:"Armour — Small Metal Shield (legacy alias)",create:()=>createBaseOriginalArmor(ORIGINAL_ARMOR_KINDS.find(k=>k.sourceId===130)!)},
    ...WEARABLE_ARMOR_DEFINITIONS.map((k,i)=>({id:`wearable:${i}`,label:`Armour — ${k.name} (adapter)`,create:()=>createWearableArmorItem(k)})),
    ...ORIGINAL_JEWELLERY_KINDS.map(k=>({id:`original:${k.id}`,label:`Jewellery — ${k.name}`,create:()=>createOriginalJewellery(k,k.depth,()=>0.5,true)})),
    ...ORIGINAL_CONSUMABLE_KINDS.map(k=>({id:`original:${k.id}`,label:`Consumable — ${k.name}`,create:()=>createOriginalConsumable(k)})),
    ...CONSUMABLE_DEFINITIONS.map((k,i)=>({id:`consumable:${i}`,label:`Consumable — ${k.name}`,create:()=>createConsumableItem(k)})),
    {id:"starting:food",label:"Supply — Ration of Food",create:()=>new Item("Ration of Food",ItemType.Consumable,{baseValue:5,originalKindId:21})},
    ...ORIGINAL_LIGHT_KINDS.map(k=>({id:`original:${k.id}`,label:`Light — ${k.name}`,create:()=>createOriginalLight(k.id)!})),
    {id:"original:348",label:"Supply — Flask of Oil",create:()=>createOriginalLight(348)!},
    {id:"starting:torch",label:"Light — Torch (legacy alias)",create:()=>createOriginalLight(346)!}
].filter(k=>k.create()!=null);

export interface ArenaGearOptions { toHit:number; toDamage:number; toAC:number; known:boolean; cursed:boolean; equipmentProperties?:EquipmentProperties; }

interface ItemSnapshot extends ItemOptions { deviceAware?:boolean; name:string; type:ItemType; quantity:number; knowledge:"known"|"tried"|"unknown"; }
const itemSnapshot=(item:Item, knowledge:ItemIdentification):ItemSnapshot=>({
    name:item.name,type:item.type,quantity:item.quantity,knowledge:knowledge.isKnown(item)?"known":knowledge.wasTried(item)?"tried":"unknown",
    ...(item.type===ItemType.Device?{devicePval:item.devicePval,deviceAware:knowledge.isDeviceAware(item)}:{}),
    ...(item.fuel!==undefined?{fuel:item.fuel}:{}),effect:item.effect,baseValue:item.baseValue,damage:item.damage?{...item.damage}:undefined,defense:item.defense,strength:item.strength,equipmentSlot:item.equipmentSlot,
    ...(item.additionalDamage?{additionalDamage:item.additionalDamage}:{}),visualId:item.visualId,toHit:item.toHit,attackIntervalMs:item.attackIntervalMs,originalKindId:item.originalKindId,originalBaseToHit:item.originalBaseToHit,
    originalBaseToDamage:item.originalBaseToDamage,originalBaseDefense:item.originalBaseDefense,originalArtifact:item.originalArtifact,
    ...(item.originalArtifactId!==undefined?{originalArtifactId:item.originalArtifactId}:{}),
    ...(item.activationTimeout!==undefined?{activationTimeout:item.activationTimeout}:{}),
    ...(item.originalEgoId!==undefined?{originalEgoId:item.originalEgoId}:{}),
    ...(item.type===ItemType.Consumable?{}:{equipmentKnown:item.equipmentKnown,cursed:item.cursed,equipmentSensed:item.equipmentSensed,originalMagicBaseValue:item.originalMagicBaseValue,equipmentProperties:item.equipmentProperties})
});
export function exportArenaProfile(p:Player, knowledge:ItemIdentification) {
    return {version:1,level:p.level,hp:Math.min(p.health,p.maxHealth-p.temporaryMaxHealthBonus),hpProgression:Array.from({length:50},(_,i)=>p.maxHealthAtLevel(i+1)),
        xp:p.experience,xpFraction:p.experienceFraction,gold:p.gold,stats:{...p.currentStats},defenses:{...p.statusDefenses},
        inventory:p.inventory.map(i=>itemSnapshot(i,knowledge)),weapon:p.equippedWeapon?itemSnapshot(p.equippedWeapon,knowledge):null,
        armour:EQUIPPABLE_ARMOR_SLOTS.flatMap(slot=>{const i=p.equippedArmorSlots[slot];return i?[itemSnapshot(i,knowledge)]:[];})};
}
export type ArenaProfile=ReturnType<typeof exportArenaProfile>;
function checkInt(v:unknown,min:number,max:number,label:string):number {
    if(typeof v!=="number"||!Number.isSafeInteger(v)||v<min||v>max) throw new Error(`Invalid ${label}.`);return v;
}
function parseItem(raw:ItemSnapshot):{item:Item; knowledge:ItemSnapshot["knowledge"];deviceAware?:boolean} {
    if(!raw||typeof raw.name!=="string"||!raw.name.trim()||raw.name.length>200||![ItemType.Weapon,ItemType.Armor,ItemType.Consumable,ItemType.Launcher,ItemType.Ammunition,ItemType.Device].includes(raw.type)) throw new Error("Invalid item.");
    if(raw.deviceAware!==undefined&&(raw.type!==ItemType.Device||typeof raw.deviceAware!=="boolean"||(!raw.deviceAware&&raw.knowledge==="known")))throw new Error("Invalid device awareness.");
    const quantity=checkInt(raw.quantity,1,MAX_BACKPACK_STACK,"quantity");
    if(!["known","tried","unknown"].includes(raw.knowledge))throw new Error("Invalid item knowledge.");
    if((raw.type===ItemType.Weapon||raw.type===ItemType.Ammunition)&&!raw.damage)throw new Error("Missing weapon dice.");
    if(raw.damage){checkInt(raw.damage.count,1,100,"dice count");checkInt(raw.damage.sides,1,1000,"dice sides");checkInt(raw.damage.bonus,-1000,1000,"damage bonus");}
    if(raw.type===ItemType.Armor&&!EQUIPPABLE_ARMOR_SLOTS.includes(raw.equipmentSlot as typeof EQUIPPABLE_ARMOR_SLOTS[number]))throw new Error("Unsupported armour slot.");
    if(raw.type===ItemType.Consumable&&raw.effect!==undefined&&(typeof raw.effect!=="number"||typeof ConsumableEffect[raw.effect]!=="string"))throw new Error("Unsupported consumable effect.");
    for(const field of ["baseValue","defense","strength","toHit","attackIntervalMs","originalKindId","originalBaseToHit","originalBaseToDamage","originalBaseDefense"] as const)if(raw[field]!==undefined)checkInt(raw[field],-1000,1000000,field);
    if(raw.additionalDamage!==undefined)checkInt(raw.additionalDamage,-1000,1000,"additional damage");
    if(raw.visualId!==undefined&&typeof raw.visualId!=="string")throw new Error("Invalid visual ID.");
    if(raw.originalArtifact!==undefined&&typeof raw.originalArtifact!=="boolean")throw new Error("Invalid artifact flag.");
    if(raw.originalArtifactId!==undefined){
        const a=ORIGINAL_ARTIFACT_BY_ID.get(raw.originalArtifactId);
        if(!a||!isOriginalArtifactSupported(a))throw new Error("Unsupported artifact ID.");
        const expected=createOriginalArtifact(a,true);
        const normalized=normalizeEquipmentProperties(raw.equipmentProperties);
        // Disenchantment can lower bonuses; identity, base dice and properties are fixed.
        if(raw.type!==expected.type||raw.name!==expected.name||raw.equipmentSlot!==expected.equipmentSlot||
           raw.originalKindId!==expected.originalKindId||raw.originalBaseDefense!==expected.originalBaseDefense||
           raw.originalBaseToHit!==expected.originalBaseToHit||raw.originalBaseToDamage!==expected.originalBaseToDamage||
           raw.originalMagicBaseValue!==expected.originalMagicBaseValue||raw.baseValue!==expected.baseValue||raw.cursed!==expected.cursed||
           raw.damage?.count!==expected.damage?.count||raw.damage?.sides!==expected.damage?.sides||
           (expected.type===ItemType.Launcher?((raw.additionalDamage??0)<0||(raw.additionalDamage??0)>expected.additionalDamage):(raw.additionalDamage??0)!==expected.additionalDamage)||JSON.stringify(normalized)!==JSON.stringify(expected.equipmentProperties)||
           (raw.toHit??0)<0||(raw.toHit??0)>expected.toHit||(raw.defense??0)<expected.originalBaseDefense||(raw.defense??0)>expected.defense||
           (raw.damage?.bonus??0)<0||(raw.damage?.bonus??0)>(expected.damage?.bonus??0))throw new Error("Invalid artifact properties.");
    }
    for(const field of ["equipmentKnown","cursed","equipmentSensed"] as const)if(raw[field]!==undefined&&typeof raw[field]!=="boolean")throw new Error(`Invalid ${field}.`);
    if(raw.originalMagicBaseValue!==undefined)checkInt(raw.originalMagicBaseValue,0,1000000,"magic base value");
    const item=new Item(raw.name,raw.type,{...raw,equipmentKnown:raw.type===ItemType.Consumable||raw.knowledge==="known",damage:raw.damage?{...raw.damage}:undefined});item.quantity=quantity;if(!validPackStack(item))throw new Error("Invalid backpack stack.");return {item,knowledge:raw.knowledge,deviceAware:raw.deviceAware};
}
/** Validate and reconstruct before mutating the active test character. This is a
 * loadout, not a save game: timers, movement and in-progress combat are excluded. */
export function applyArenaProfile(p:Player, knowledge:ItemIdentification, raw:ArenaProfile):void {
    if(!raw||raw.version!==1||!Array.isArray(raw.inventory)||raw.inventory.length>BACKPACK_CAPACITY||!Array.isArray(raw.armour)||raw.armour.length>EQUIPPABLE_ARMOR_SLOTS.length||!Array.isArray(raw.hpProgression)||raw.hpProgression.length!==50||!raw.stats||!raw.defenses)throw new Error("Invalid arena profile.");
    const level=checkInt(raw.level,1,50,"level"),gold=checkInt(raw.gold,0,1000000000,"gold"),xp=checkInt(raw.xp,0,1000000000,"XP"),fraction=checkInt(raw.xpFraction,0,65535,"XP fraction");
    const progression=raw.hpProgression.map((v,i)=>checkInt(v,i?raw.hpProgression[i-1]+1:19,i?raw.hpProgression[i-1]+19:19,"HP progression"));
    const hp=checkInt(raw.hp,1,progression[level-1],"HP");
    const stats={...p.currentStats},defenses={...p.statusDefenses};
    for(const k of Object.keys(stats) as Array<keyof typeof stats>)stats[k]=checkInt(raw.stats[k],3,238,k);
    for(const k of Object.keys(defenses) as Array<keyof typeof defenses>){const v=raw.defenses[k];if(k==="savingThrowPercent")defenses[k]=checkInt(v,0,100,k);else{if(typeof v!=="boolean")throw new Error(`Invalid ${k}.`);defenses[k]=v;}}
    const inv=raw.inventory.map(parseItem),weapon=raw.weapon===null?null:parseItem(raw.weapon),armor=raw.armour.map(parseItem);
    const artifactIds=[...inv,...armor,...(weapon?[weapon]:[])].map(a=>a.item.originalArtifactId).filter(id=>id!==undefined);
    if(new Set(artifactIds).size!==artifactIds.length)throw new Error("Duplicate original artifact in profile.");
    if(weapon&&(weapon.item.type!==ItemType.Weapon||weapon.item.quantity!==1))throw new Error("Invalid weapon slot.");
    if(armor.some(a=>![ItemType.Armor,ItemType.Launcher,ItemType.Ammunition].includes(a.item.type)||(a.item.type!==ItemType.Ammunition&&a.item.quantity!==1))||new Set(armor.map(a=>a.item.equipmentSlot)).size!==armor.length)throw new Error("Invalid armour slots.");
    p.debugRestoreHitPointProgression(progression);p.debugSetLevel(level);p.health=hp;p.gold=gold;p.experience=xp;p.experienceFraction=fraction;
    Object.assign(p.currentStats,stats);p.strengthIndex=statIndex(stats.str);p.dexterityIndex=statIndex(stats.dex);Object.assign(p.statusDefenses,defenses);
    p.inventory.splice(0,p.inventory.length,...inv.map(a=>a.item));p.equippedWeapon=weapon?.item;
    for(const slot of EQUIPPABLE_ARMOR_SLOTS)delete p.equippedArmorSlots[slot];
    for(const a of armor)p.equippedArmorSlots[a.item.equipmentSlot as typeof EQUIPPABLE_ARMOR_SLOTS[number]]=a.item;
    knowledge.resetKnowledge();for(const a of [...inv,...armor,...(weapon?[weapon]:[])]){if(a.knowledge==="known")knowledge.identify(a.item);else if(a.deviceAware)knowledge.discoverDevice(a.item);else if(a.knowledge==="tried")knowledge.markTried(a.item);}
}
