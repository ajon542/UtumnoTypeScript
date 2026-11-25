import { Item, ItemType } from "../items/Item";
import { EquipmentSlot } from "../items/EquipmentSlot";
import type { EquipmentFlag, EquipmentStat } from "../items/EquipmentProperties";
import { originalMagicBonus, rollEquipmentPower, type OriginalLootQuality } from "./OriginalLootQuality";

export interface OriginalJewelleryKind {
    id: number; name: string; slot: "ringLeft" | "amulet"; depth: number; value: number;
    flags: readonly EquipmentFlag[]; stat?: EquipmentStat;
}
/** Supported original k_info kinds. Effects requiring speed, search, hunger,
 * teleportation, aggravation or telepathy are not allocated until implemented. */
export const ORIGINAL_JEWELLERY_KINDS: readonly OriginalJewelleryKind[] = [
    {"id":132,"name":"Ring of Strength","slot":"ringLeft","depth":30,"value":500,"flags":[],"stat":"str"},
    {"id":133,"name":"Ring of Dexterity","slot":"ringLeft","depth":30,"value":500,"flags":[],"stat":"dex"},
    {"id":134,"name":"Ring of Constitution","slot":"ringLeft","depth":30,"value":500,"flags":[],"stat":"con"},
    {"id":135,"name":"Ring of Intelligence","slot":"ringLeft","depth":30,"value":500,"flags":[],"stat":"int"},
    {"id":140,"name":"Ring of Resist Fire","slot":"ringLeft","depth":10,"value":250,"flags":["RES_FIRE"]},
    {"id":141,"name":"Ring of Resist Cold","slot":"ringLeft","depth":10,"value":250,"flags":["RES_COLD"]},
    {"id":142,"name":"Ring of Feather Falling","slot":"ringLeft","depth":5,"value":200,"flags":["FEATHER"]},
    {"id":143,"name":"Ring of Poison Resistance","slot":"ringLeft","depth":50,"value":16000,"flags":["RES_POIS"]},
    {"id":144,"name":"Ring of Free Action","slot":"ringLeft","depth":20,"value":1500,"flags":["FREE_ACT"]},
    {"id":150,"name":"Ring of Sustaining","slot":"ringLeft","depth":50,"value":5000,"flags":["SUST_STR","SUST_INT","SUST_WIS","SUST_CON","SUST_DEX","SUST_CHR"]},
    {"id":151,"name":"Ring of Damage","slot":"ringLeft","depth":20,"value":500,"flags":[]},
    {"id":152,"name":"Ring of Accuracy","slot":"ringLeft","depth":20,"value":500,"flags":[]},
    {"id":153,"name":"Ring of Protection","slot":"ringLeft","depth":10,"value":500,"flags":[]},
    {"id":155,"name":"Ring of See Invisible","slot":"ringLeft","depth":30,"value":340,"flags":["SEE_INVIS"]},
    {"id":156,"name":"Ring of Sustain Strength","slot":"ringLeft","depth":30,"value":750,"flags":["SUST_STR"]},
    {"id":157,"name":"Ring of Sustain Intelligence","slot":"ringLeft","depth":30,"value":600,"flags":["SUST_INT"]},
    {"id":158,"name":"Ring of Sustain Wisdom","slot":"ringLeft","depth":30,"value":600,"flags":["SUST_WIS"]},
    {"id":159,"name":"Ring of Sustain Constitution","slot":"ringLeft","depth":30,"value":750,"flags":["SUST_CON"]},
    {"id":160,"name":"Ring of Sustain Dexterity","slot":"ringLeft","depth":30,"value":750,"flags":["SUST_DEX"]},
    {"id":161,"name":"Ring of Sustain Charisma","slot":"ringLeft","depth":30,"value":500,"flags":["SUST_CHR"]},
    {"id":162,"name":"Ring of Slaying","slot":"ringLeft","depth":40,"value":1000,"flags":[]},
    {"id":163,"name":"Amulet of Wisdom","slot":"amulet","depth":20,"value":500,"flags":[],"stat":"wis"},
    {"id":164,"name":"Amulet of Charisma","slot":"amulet","depth":20,"value":500,"flags":[],"stat":"chr"},
    {"id":168,"name":"Amulet of Resist Acid","slot":"amulet","depth":20,"value":300,"flags":["RES_ACID"]},
    {"id":169,"name":"Amulet of Adornment","slot":"amulet","depth":15,"value":20,"flags":[]},
    {"id":172,"name":"Amulet of Doom","slot":"amulet","depth":50,"value":0,"flags":[]},
];
const stats = ["str","dex","con","int","wis","chr"] as const;
/** object.cpp a_m_aux_3. Fixed properties do not acquire random curses. */
export function createOriginalJewellery(kind: OriginalJewelleryKind, depth: number, rng:()=>number=Math.random, known=false, quality:OriginalLootQuality="normal"): Item {
    const power = known ? 0 : rollEquipmentPower(depth,quality,rng);
    const roll = (max:number) => known ? 1 : 1+Math.floor(rng()*max);
    const bonus = (max:number) => known ? 0 : originalMagicBonus(max,depth,rng);
    let cursed = false, defense = 0, toHit = 0, additionalDamage = 0;
    const statBonuses: Partial<Record<EquipmentStat,number>> = {};
    if(kind.stat){cursed=power<0;statBonuses[kind.stat]=(cursed?-1:1)*(1+bonus(5));}
    if([151,152,153,162].includes(kind.id)){
        cursed=power<0; const sign=cursed?-1:1;
        if(kind.id===151||kind.id===162)additionalDamage=sign*(5+roll(5)+bonus(6));
        if(kind.id===152||kind.id===162)toHit=sign*(5+roll(5)+bonus(6));
        if(kind.id===153)defense=sign*(5+roll(5)+bonus(10));
    }
    if(kind.id===172){cursed=true;const penalty=-roll(5)-bonus(5);for(const s of stats)statBonuses[s]=penalty;defense=-roll(5)-bonus(5);}
    return new Item(kind.name,ItemType.Armor,{equipmentSlot:kind.slot==="ringLeft"?EquipmentSlot.RingLeft:EquipmentSlot.Amulet,
        originalKindId:kind.id,baseValue:kind.value,originalBaseDefense:0,defense,toHit,additionalDamage,equipmentKnown:known,cursed,
        equipmentProperties:{flags:kind.flags,statBonuses}});
}
