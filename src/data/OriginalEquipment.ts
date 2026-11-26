import { rollOriginalEgo, rollEgoBonuses, ORIGINAL_EGO_BY_ID, originalEgoTickets, isOriginalEgoSupported, type OriginalEgoKind } from "./OriginalEgos";
import { OriginalLootQuality, originalQualityBonus, resolveOriginalQuality, rollEquipmentPower, rollEquipmentBonuses } from "./OriginalLootQuality";
import { ORIGINAL_ITEM_ALLOCATIONS } from "./OriginalPopulationData";
/** Source-derived equipment kinds from Matt Craighead Utumno v1.0a6 dat/k_info.txt.
 * Weapon dice P: and base AC P: are source values. Spawn/quality formulas are adaptations.
 * Ordinary armour, crowns, shields and cloaks; magical base properties and ranged gear deferred.
 */
import { EquipmentSlot } from "../items/EquipmentSlot";
import { Item, ItemType } from "../items/Item";
export interface OriginalWeaponKind {properties?:EquipmentProperties;sourceId:number;name:string;depth:number;value:number;weight:number;dice:[number,number];toHit:number;toDamage:number;}
import type { EquipmentProperties } from "../items/EquipmentProperties";
export interface OriginalArmorKind {properties?:EquipmentProperties;sourceId:number;name:string;slot:string;depth:number;value:number;armor:number;toHit:number;baseAC:number;toAC:number;}
export const ORIGINAL_WEAPON_KINDS: readonly OriginalWeaponKind[] = [{"sourceId": 30, "name": "Broken Dagger", "depth": 0, "value": 1, "weight": 5, "dice": [1, 1], "toHit": -2, "toDamage": -4}, {"sourceId": 31, "name": "Bastard Sword", "depth": 15, "value": 350, "weight": 140, "dice": [3, 4], "toHit": 0, "toDamage": 0}, {"sourceId": 32, "name": "Scimitar", "depth": 10, "value": 250, "weight": 130, "dice": [2, 5], "toHit": 0, "toDamage": 0}, {"sourceId": 33, "name": "Tulwar", "depth": 5, "value": 200, "weight": 100, "dice": [2, 4], "toHit": 0, "toDamage": 0}, {"sourceId": 34, "name": "Broadsword", "depth": 10, "value": 255, "weight": 150, "dice": [2, 5], "toHit": 0, "toDamage": 0}, {"sourceId": 35, "name": "Shortsword", "depth": 5, "value": 90, "weight": 80, "dice": [1, 7], "toHit": 0, "toDamage": 0}, {"sourceId": 36, "name": "Blade Of Chaos", "depth": 70, "value": 4000, "weight": 180, "dice": [6, 5], "toHit": 0, "toDamage": 0}, {"sourceId": 37, "name": "Two-Handed Sword", "depth": 30, "value": 775, "weight": 200, "dice": [3, 6], "toHit": 0, "toDamage": 0}, {"sourceId": 38, "name": "Main Gauche", "depth": 3, "value": 25, "weight": 30, "dice": [1, 5], "toHit": 0, "toDamage": 0}, {"sourceId": 39, "name": "Cutlass", "depth": 5, "value": 85, "weight": 110, "dice": [1, 7], "toHit": 0, "toDamage": 0}, {"sourceId": 40, "name": "Executioner'S Sword", "depth": 40, "value": 850, "weight": 260, "dice": [4, 5], "toHit": 0, "toDamage": 0}, {"sourceId": 41, "name": "Katana", "depth": 20, "value": 400, "weight": 120, "dice": [3, 4], "toHit": 0, "toDamage": 0}, {"sourceId": 42, "name": "Longsword", "depth": 10, "value": 300, "weight": 130, "dice": [2, 5], "toHit": 0, "toDamage": 0}, {"sourceId": 43, "name": "Dagger", "depth": 0, "value": 10, "weight": 12, "dice": [1, 4], "toHit": 0, "toDamage": 0}, {"sourceId": 44, "name": "Rapier", "depth": 5, "value": 42, "weight": 40, "dice": [1, 6], "toHit": 0, "toDamage": 0}, {"sourceId": 45, "name": "Sabre", "depth": 5, "value": 50, "weight": 50, "dice": [1, 7], "toHit": 0, "toDamage": 0}, {"sourceId": 46, "name": "Smallsword", "depth": 5, "value": 48, "weight": 75, "dice": [1, 6], "toHit": 0, "toDamage": 0}, {"sourceId": 47, "name": "Broken Sword", "depth": 0, "value": 2, "weight": 30, "dice": [1, 2], "toHit": -2, "toDamage": -4}, {"sourceId": 48, "name": "Ball-And-Chain", "depth": 20, "value": 200, "weight": 150, "dice": [2, 4], "toHit": 0, "toDamage": 0}, {"sourceId": 49, "name": "Whip", "depth": 3, "value": 30, "weight": 30, "dice": [1, 6], "toHit": 0, "toDamage": 0}, {"sourceId": 50, "name": "Flail", "depth": 10, "value": 353, "weight": 150, "dice": [2, 6], "toHit": 0, "toDamage": 0}, {"sourceId": 51, "name": "Two-Handed Flail", "depth": 45, "value": 590, "weight": 280, "dice": [3, 6], "toHit": 0, "toDamage": 0}, {"sourceId": 52, "name": "Morningstar", "depth": 10, "value": 396, "weight": 150, "dice": [2, 6], "toHit": 0, "toDamage": 0}, {"sourceId": 53, "name": "Mace", "depth": 5, "value": 130, "weight": 120, "dice": [2, 4], "toHit": 0, "toDamage": 0}, {"sourceId": 54, "name": "Quarterstaff", "depth": 10, "value": 200, "weight": 150, "dice": [1, 9], "toHit": 0, "toDamage": 0}, {"sourceId": 55, "name": "War Hammer", "depth": 5, "value": 225, "weight": 120, "dice": [3, 3], "toHit": 0, "toDamage": 0}, {"sourceId": 56, "name": "Lead-Filled Mace", "depth": 15, "value": 502, "weight": 180, "dice": [3, 4], "toHit": 0, "toDamage": 0}, {"sourceId": 57, "name": "Mace Of Disruption", "properties": {"flags":["SLAY_UNDEAD"]}, "depth": 80, "value": 4300, "weight": 400, "dice": [5, 8], "toHit": 0, "toDamage": 0}, {"sourceId": 58, "name": "Lucerne Hammer", "depth": 10, "value": 376, "weight": 120, "dice": [2, 5], "toHit": 0, "toDamage": 0}, {"sourceId": 59, "name": "Beaked Axe", "depth": 15, "value": 408, "weight": 180, "dice": [2, 6], "toHit": 0, "toDamage": 0}, {"sourceId": 60, "name": "Glaive", "depth": 20, "value": 363, "weight": 190, "dice": [2, 6], "toHit": 0, "toDamage": 0}, {"sourceId": 61, "name": "Halberd", "depth": 25, "value": 430, "weight": 190, "dice": [3, 5], "toHit": 0, "toDamage": 0}, {"sourceId": 62, "name": "Awl-Pike", "depth": 10, "value": 340, "weight": 160, "dice": [1, 8], "toHit": 0, "toDamage": 0}, {"sourceId": 63, "name": "Pike", "depth": 15, "value": 358, "weight": 160, "dice": [2, 5], "toHit": 0, "toDamage": 0}, {"sourceId": 64, "name": "Spear", "depth": 5, "value": 36, "weight": 50, "dice": [1, 6], "toHit": 0, "toDamage": 0}, {"sourceId": 65, "name": "Trident", "depth": 5, "value": 120, "weight": 70, "dice": [1, 8], "toHit": 0, "toDamage": 0}, {"sourceId": 66, "name": "Lance", "depth": 10, "value": 230, "weight": 300, "dice": [2, 8], "toHit": 0, "toDamage": 0}, {"sourceId": 67, "name": "Great Axe", "depth": 40, "value": 500, "weight": 230, "dice": [4, 4], "toHit": 0, "toDamage": 0}, {"sourceId": 68, "name": "Battleaxe", "depth": 15, "value": 334, "weight": 170, "dice": [2, 8], "toHit": 0, "toDamage": 0}, {"sourceId": 69, "name": "Lochaber Axe", "depth": 45, "value": 750, "weight": 250, "dice": [3, 8], "toHit": 0, "toDamage": 0}, {"sourceId": 70, "name": "Broad Axe", "depth": 15, "value": 304, "weight": 160, "dice": [2, 6], "toHit": 0, "toDamage": 0}, {"sourceId": 71, "name": "Scythe", "depth": 45, "value": 800, "weight": 250, "dice": [5, 3], "toHit": 0, "toDamage": 0}, {"sourceId": 72, "name": "Scythe Of Slicing", "depth": 60, "value": 3500, "weight": 250, "dice": [8, 4], "toHit": 0, "toDamage": 0}];
export const ORIGINAL_ARMOR_KINDS: readonly OriginalArmorKind[] = [
    {"sourceId": 90, "name": "Dragon-Helm", "slot": "Head", "depth": 60, "value": 1000, "armor": 13, "toHit": 0, "baseAC": 8, "toAC": 5},
    {"sourceId": 91, "name": "Pair Of Soft Leather Boots", "slot": "Feet", "depth": 3, "value": 7, "armor": 2, "toHit": 0, "baseAC": 2, "toAC": 0},
    {"sourceId": 92, "name": "Pair Of Hard Leather Boots", "slot": "Feet", "depth": 5, "value": 12, "armor": 3, "toHit": 0, "baseAC": 3, "toAC": 0},
    {"sourceId": 93, "name": "Pair Of Metal-Shod Boots", "slot": "Feet", "depth": 20, "value": 50, "armor": 6, "toHit": 0, "baseAC": 6, "toAC": 0},
    {"sourceId": 94, "name": "Hard Leather Cap", "slot": "Head", "depth": 3, "value": 12, "armor": 2, "toHit": 0, "baseAC": 2, "toAC": 0},
    {"sourceId": 95, "name": "Metal Cap", "slot": "Head", "depth": 10, "value": 30, "armor": 3, "toHit": 0, "baseAC": 3, "toAC": 0},
    {"sourceId": 96, "name": "Iron Helm", "slot": "Head", "depth": 20, "value": 75, "armor": 5, "toHit": 0, "baseAC": 5, "toAC": 0},
    {"sourceId": 97, "name": "Steel Helm", "slot": "Head", "depth": 40, "value": 200, "armor": 6, "toHit": 0, "baseAC": 6, "toAC": 0},
    {"sourceId": 101, "name": "Robe", "slot": "Chest", "depth": 1, "value": 4, "armor": 2, "toHit": 0, "baseAC": 2, "toAC": 0},
    {"sourceId": 102, "name": "Filthy Rag", "slot": "Chest", "depth": 0, "value": 1, "armor": 0, "toHit": 0, "baseAC": 1, "toAC": -1},
    {"sourceId": 103, "name": "Suit Of Soft Leather Armor", "slot": "Chest", "depth": 3, "value": 18, "armor": 4, "toHit": 0, "baseAC": 4, "toAC": 0},
    {"sourceId": 104, "name": "Suit Of Soft Studded Leather Armor", "slot": "Chest", "depth": 3, "value": 35, "armor": 5, "toHit": 0, "baseAC": 5, "toAC": 0},
    {"sourceId": 105, "name": "Suit Of Hard Leather Armor", "slot": "Chest", "depth": 5, "value": 150, "armor": 6, "toHit": -1, "baseAC": 6, "toAC": 0},
    {"sourceId": 106, "name": "Suit Of Hard Studded Leather", "slot": "Chest", "depth": 10, "value": 200, "armor": 7, "toHit": -1, "baseAC": 7, "toAC": 0},
    {"sourceId": 107, "name": "Suit Of Leather Scale Mail", "slot": "Chest", "depth": 15, "value": 450, "armor": 11, "toHit": -1, "baseAC": 11, "toAC": 0},
    {"sourceId": 108, "name": "Suit Of Metal Scale Mail", "slot": "Chest", "depth": 25, "value": 550, "armor": 13, "toHit": -2, "baseAC": 13, "toAC": 0},
    {"sourceId": 109, "name": "Chain Mail", "slot": "Chest", "depth": 25, "value": 750, "armor": 14, "toHit": -2, "baseAC": 14, "toAC": 0},
    {"sourceId": 110, "name": "Suit Of Rusty Chainmail", "slot": "Chest", "depth": 25, "value": 550, "armor": 6, "toHit": -5, "baseAC": 14, "toAC": -8},
    {"sourceId": 111, "name": "Suit Of Augmented Chainmail", "slot": "Chest", "depth": 30, "value": 900, "armor": 16, "toHit": -2, "baseAC": 16, "toAC": 0},
    {"sourceId": 112, "name": "Suit Of Bar Chainmail", "slot": "Chest", "depth": 35, "value": 950, "armor": 18, "toHit": -2, "baseAC": 18, "toAC": 0},
    {"sourceId": 113, "name": "Suit Of Metal Brigandine Armor", "slot": "Chest", "depth": 35, "value": 1100, "armor": 19, "toHit": -3, "baseAC": 19, "toAC": 0},
    {"sourceId": 114, "name": "Suit Of Partial Plate Armor", "slot": "Chest", "depth": 45, "value": 1200, "armor": 22, "toHit": -3, "baseAC": 22, "toAC": 0},
    {"sourceId": 115, "name": "Suit Of Metal Lamellar Armor", "slot": "Chest", "depth": 45, "value": 1250, "armor": 23, "toHit": -3, "baseAC": 23, "toAC": 0},
    {"sourceId": 116, "name": "Suit Of Full Plate Armor", "slot": "Chest", "depth": 45, "value": 1350, "armor": 25, "toHit": -3, "baseAC": 25, "toAC": 0},
    {"sourceId": 117, "name": "Suit Of Ribbed Plate Armor", "slot": "Chest", "depth": 50, "value": 1500, "armor": 28, "toHit": -3, "baseAC": 28, "toAC": 0},
    {"sourceId": 118, "name": "Suit Of Adamantite Plate Mail", "slot": "Chest", "depth": 75, "value": 20000, "armor": 50, "toHit": -4, "baseAC": 40, "toAC": 10},
    {"sourceId": 119, "name": "Suit Of Mithril Plate Mail", "slot": "Chest", "depth": 60, "value": 15000, "armor": 45, "toHit": -3, "baseAC": 35, "toAC": 10},
    {"sourceId": 120, "name": "Suit Of Mithril Chainmail", "slot": "Chest", "depth": 55, "value": 7000, "armor": 38, "toHit": -1, "baseAC": 28, "toAC": 10},
    {"sourceId": 121, "name": "Suit Of Double Chainmail", "slot": "Chest", "depth": 30, "value": 850, "armor": 16, "toHit": -2, "baseAC": 16, "toAC": 0},
    {"sourceId": 125, "name": "Set Of Leather Gloves", "slot": "Hands", "depth": 1, "value": 3, "armor": 1, "toHit": 0, "baseAC": 1, "toAC": 0},
    {"sourceId": 126, "name": "Set Of Gauntlets", "slot": "Hands", "depth": 10, "value": 35, "armor": 2, "toHit": 0, "baseAC": 2, "toAC": 0},
    {"sourceId": 127, "name": "Set Of Cesti", "slot": "Hands", "depth": 50, "value": 100, "armor": 5, "toHit": 0, "baseAC": 5, "toAC": 0},
    {"sourceId": 98, "name": "Iron Crown", "slot": "Head", "depth": 45, "value": 500, "armor": 0, "toHit": 0, "baseAC": 0, "toAC": 0},
    {"sourceId": 99, "name": "Golden Crown", "slot": "Head", "depth": 45, "value": 1000, "armor": 0, "toHit": 0, "baseAC": 0, "toAC": 0},
    {"sourceId": 100, "name": "Jewel-Encrusted Crown", "slot": "Head", "depth": 50, "value": 2000, "armor": 0, "toHit": 0, "baseAC": 0, "toAC": 0},
    {"sourceId": 122, "name": "Mithril Shield", "slot": "OffHand", "depth": 70, "value": 10000, "armor": 20, "toHit": 0, "baseAC": 10, "toAC": 10},
    {"sourceId": 124, "name": "Elven Cloak", "slot": "Cloak", "depth": 60, "value": 4000, "armor": 10, "toHit": 0, "baseAC": 6, "toAC": 4, "properties": {"flags":["RES_DARK"]}},
    {"sourceId": 123, "name": "Cloak", "slot": "Cloak", "depth": 1, "value": 3, "armor": 1, "toHit": 0, "baseAC": 1, "toAC": 0},
    {"sourceId": 128, "name": "Small Leather Shield", "slot": "OffHand", "depth": 3, "value": 30, "armor": 2, "toHit": 0, "baseAC": 2, "toAC": 0},
    {"sourceId": 129, "name": "Large Leather Shield", "slot": "OffHand", "depth": 15, "value": 120, "armor": 4, "toHit": 0, "baseAC": 4, "toAC": 0},
    {"sourceId": 130, "name": "Small Metal Shield", "slot": "OffHand", "depth": 10, "value": 50, "armor": 3, "toHit": 0, "baseAC": 3, "toAC": 0},
    {"sourceId": 131, "name": "Large Metal Shield", "slot": "OffHand", "depth": 30, "value": 200, "armor": 5, "toHit": 0, "baseAC": 5, "toAC": 0}
];
/** Depth cap and weighting are adaptations: depth 1 still offers basic usable equipment. */
export function eligibleOriginalKinds<T extends {depth:number}>(kinds:readonly T[], depth:number): T[] {
 const candidates=kinds.filter(k=>k.depth<=Math.max(1,depth)+2);
 return candidates.length?candidates:[...kinds.filter(k=>k.depth===Math.min(...kinds.map(x=>x.depth)))];
}
export function chooseOriginalKind<T extends {depth:number;sourceId?:number}>(kinds:readonly T[], depth:number, rng:()=>number=Math.random): T {
 const pool=kinds.filter(k=>{
  const allocations=k.sourceId === undefined ? undefined : ORIGINAL_ITEM_ALLOCATIONS[k.sourceId];
  return allocations ? allocations.some(([level])=>level<=Math.max(1,depth)) : k.depth<=depth;
 });
 const eligible=pool.length?pool:eligibleOriginalKinds(kinds,depth);
 // Angband's allocation table uses inverse chance. Multiple allocation entries add weight.
 const weights=eligible.map(k=>{
  const entries=k.sourceId===undefined?undefined:ORIGINAL_ITEM_ALLOCATIONS[k.sourceId];
  return entries?entries.filter(([level])=>level<=Math.max(1,depth)).reduce((sum,[,chance])=>sum+1/Math.max(1,chance),0):1;
 });
 const total=weights.reduce((a,b)=>a+b,0);
 let ticket=rng()*total;
 for(let i=0;i<eligible.length;i++){ticket-=weights[i];if(ticket<0)return eligible[i];}
 return eligible[eligible.length-1];
}
/** Legacy positive-only fixture factory. Production loot uses createMysteryOriginal* below. */
export function rollOriginalBonus(depth:number,rng:()=>number=Math.random):number {
 if(rng()>=Math.min(.35,.06+depth*.008))return 0;
 return 1+Math.floor(rng()*Math.min(3,1+Math.floor(depth/15)));
}
export function createOriginalWeaponKind(k:OriginalWeaponKind,depth:number,rng:()=>number=Math.random,quality:OriginalLootQuality="normal"):Item {
 const actual=quality==="normal"?quality:resolveOriginalQuality(depth,quality,rng);
 const hit=actual==="normal"?rollOriginalBonus(depth,rng):originalQualityBonus(depth,actual,rng);
 const damage=actual==="normal"?hit:originalQualityBonus(depth,actual,rng);
 return buildOriginalWeapon(k,hit,damage);
}
/** Deterministic unenchanted factory for starting gear, shops and developer tools. */
export function createBaseOriginalWeapon(k:OriginalWeaponKind):Item { return buildOriginalWeapon(k,0,0); }
function buildOriginalWeapon(k:OriginalWeaponKind,hit:number,damage:number):Item {
 const bonus=Math.max(hit,damage);
 return new Item(k.name+(bonus?(hit===damage?` (+${bonus})`:` (+${hit},+${damage})`):''),ItemType.Weapon,{
  damage:{count:k.dice[0],sides:k.dice[1],bonus:k.toDamage+damage},
  toHit:k.toHit+hit,attackIntervalMs:Math.max(350,500+Math.floor(k.weight/30)),
  baseValue:k.value+bonus*bonus*30,originalKindId:k.sourceId,
  originalBaseToHit:k.toHit,originalBaseToDamage:k.toDamage,equipmentProperties:k.properties
 });
}
export function createOriginalArmorKind(k:OriginalArmorKind,depth:number,rng:()=>number=Math.random,quality:OriginalLootQuality="normal"):Item {
 const bonus=quality==="normal"?rollOriginalBonus(depth,rng):originalQualityBonus(depth,resolveOriginalQuality(depth,quality,rng),rng);
 return buildOriginalArmor(k,bonus);
}
export function createBaseOriginalArmor(k:OriginalArmorKind):Item { return buildOriginalArmor(k,0); }
function buildOriginalArmor(k:OriginalArmorKind,bonus:number):Item {
 const slot=EquipmentSlot[k.slot as keyof typeof EquipmentSlot];
 return new Item(k.name+(bonus?` (+${bonus})`:''),ItemType.Armor,{
  equipmentSlot:slot,defense:Math.max(0,k.armor+bonus),toHit:k.toHit,
  baseValue:k.value+bonus*bonus*30,originalKindId:k.sourceId,originalBaseDefense:k.baseAC,originalBaseToHit:k.toHit,equipmentProperties:k.properties
 });
}

export function createMysteryOriginalWeapon(k:OriginalWeaponKind,depth:number,rng:()=>number=Math.random,quality:OriginalLootQuality="normal",power?:number):Item {
 return buildMysteryWeapon(k,depth,rng,power??rollEquipmentPower(depth,quality,rng));
}
function buildMysteryWeapon(k:OriginalWeaponKind,depth:number,rng:()=>number,power:number,forcedEgo?:OriginalEgoKind):Item {
 const [hit,damage]=rollEquipmentBonuses(depth,power,2,rng);
 const cursed=power<0 && k.toHit+hit+k.toDamage+damage<0;
 const ego=forcedEgo??rollOriginalEgo(k.sourceId,depth,power,rng);
 const extra=ego?rollEgoBonuses(ego,rng,cursed,k.properties):undefined;
 return new Item(k.name,ItemType.Weapon,{damage:{count:k.dice[0],sides:k.dice[1],bonus:k.toDamage+damage+(extra?.damage??0)},toHit:k.toHit+hit+(extra?.hit??0),attackIntervalMs:Math.max(350,500+Math.floor(k.weight/30)),baseValue:k.value,originalMagicBaseValue:k.value,originalKindId:k.sourceId,originalBaseToHit:k.toHit,originalBaseToDamage:k.toDamage,equipmentProperties:extra?.properties??k.properties,equipmentKnown:false,cursed:cursed||ego?.cost===0,originalEgoId:ego?.id});
}
export function createMysteryOriginalArmor(k:OriginalArmorKind,depth:number,rng:()=>number=Math.random,quality:OriginalLootQuality="normal",power?:number):Item {
 return buildMysteryArmor(k,depth,rng,power??rollEquipmentPower(depth,quality,rng));
}
function buildMysteryArmor(k:OriginalArmorKind,depth:number,rng:()=>number,power:number,forcedEgo?:OriginalEgoKind):Item {
 const [bonus]=rollEquipmentBonuses(depth,power,1,rng);
 const cursed=power<0 && k.toAC+bonus<0;
 const ego=forcedEgo??rollOriginalEgo(k.sourceId,depth,power,rng);
 const extra=ego?rollEgoBonuses(ego,rng,cursed,k.properties):undefined;
 return new Item(k.name,ItemType.Armor,{equipmentSlot:EquipmentSlot[k.slot as keyof typeof EquipmentSlot],defense:k.armor+bonus+(extra?.ac??0),toHit:k.toHit+(extra?.hit??0),additionalDamage:extra?.damage,baseValue:k.value,originalMagicBaseValue:k.value,originalKindId:k.sourceId,originalBaseDefense:k.baseAC,originalBaseToHit:k.toHit,equipmentProperties:extra?.properties??k.properties,equipmentKnown:false,cursed:cursed||ego?.cost===0,originalEgoId:ego?.id});
}
/** Deterministic, identified example for the developer item browser only.
 * Uses the same numeric and property builders as natural loot. */
export function createOriginalEgoExample(kindId:number,egoId:number):Item {
 const ego=ORIGINAL_EGO_BY_ID.get(egoId);
 const power=ego?.cost===0?-2:2;
 if(!ego||!isOriginalEgoSupported(ego)||!originalEgoTickets(kindId,power).includes(egoId))throw new Error("Unsupported ego example.");
 const w=ORIGINAL_WEAPON_KINDS.find(k=>k.sourceId===kindId), a=ORIGINAL_ARMOR_KINDS.find(k=>k.sourceId===kindId);
 const item=w?buildMysteryWeapon(w,20,()=>.5,power,ego):a?buildMysteryArmor(a,20,()=>.5,power,ego):undefined;
 if(!item)throw new Error("Unsupported ego base kind.");
 item.equipmentKnown=true;
 return item;
}
export function generateMysteryOriginalEquipment(depth:number,weapon:boolean,rng:()=>number=Math.random):Item {
 return weapon?createMysteryOriginalWeapon(chooseOriginalKind(ORIGINAL_WEAPON_KINDS,depth,rng),depth,rng):createMysteryOriginalArmor(chooseOriginalKind(ORIGINAL_ARMOR_KINDS,depth,rng),depth,rng);
}

export function generateOriginalWeapon(depth:number,rng:()=>number=Math.random):Item {
 return createOriginalWeaponKind(chooseOriginalKind(ORIGINAL_WEAPON_KINDS,depth,rng),depth,rng);
}
export function generateOriginalArmor(depth:number,rng:()=>number=Math.random):Item {
 return createOriginalArmorKind(chooseOriginalKind(ORIGINAL_ARMOR_KINDS,depth,rng),depth,rng);
}
