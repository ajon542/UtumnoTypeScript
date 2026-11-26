import { EQUIPMENT_FLAGS, EQUIPMENT_STATS, type EquipmentFlag, type EquipmentProperties, type EquipmentStat } from "../items/EquipmentProperties";

/** AngbandPlus v1.0a6 dat/e_info.txt: N/W/C/F records. Keep unsupported definitions for auditing. */
export interface OriginalEgoKind {
    readonly id: number;
    readonly suffix: string;
    readonly cost: number;
    readonly maxima: readonly [number,number,number,number]; // hit, damage, AC, pval
    readonly flags: readonly string[];
}
export const ORIGINAL_EGO_KINDS: readonly OriginalEgoKind[] = [
    {"id":4,"suffix":"of resist acid","cost":1000,"maxima":[0,0,0,0],"flags":["RES_ACID","IGNORE_ACID"]},
    {"id":5,"suffix":"of resist lightning","cost":400,"maxima":[0,0,0,0],"flags":["RES_ELEC","IGNORE_ELEC"]},
    {"id":6,"suffix":"of resist fire","cost":800,"maxima":[0,0,0,0],"flags":["RES_FIRE","IGNORE_FIRE"]},
    {"id":7,"suffix":"of resist cold","cost":600,"maxima":[0,0,0,0],"flags":["RES_COLD","IGNORE_COLD"]},
    {"id":8,"suffix":"of resistance","cost":12500,"maxima":[0,0,10,0],"flags":["RES_ACID","RES_ELEC","RES_FIRE","RES_COLD","IGNORE_ACID","IGNORE_ELEC","IGNORE_FIRE","IGNORE_COLD"]},
    {"id":9,"suffix":"of Elvenkind","cost":15000,"maxima":[0,0,10,3],"flags":["STEALTH","RES_ACID","RES_ELEC","RES_FIRE","RES_COLD","IGNORE_ACID","IGNORE_ELEC","IGNORE_FIRE","IGNORE_COLD"]},
    {"id":11,"suffix":"of permanence","cost":30000,"maxima":[0,0,10,0],"flags":["SUST_STR","SUST_DEX","SUST_CON","SUST_INT","SUST_WIS","SUST_CHR","HOLD_LIFE","RES_ACID","RES_ELEC","RES_FIRE","RES_COLD","IGNORE_ACID","IGNORE_ELEC","IGNORE_FIRE","IGNORE_COLD"]},
    {"id":16,"suffix":"of resist acid","cost":1000,"maxima":[0,0,0,0],"flags":["RES_ACID","IGNORE_ACID"]},
    {"id":17,"suffix":"of resist lightning","cost":400,"maxima":[0,0,0,0],"flags":["RES_ELEC","IGNORE_ELEC"]},
    {"id":18,"suffix":"of resist fire","cost":800,"maxima":[0,0,0,0],"flags":["RES_FIRE","IGNORE_FIRE"]},
    {"id":19,"suffix":"of resist cold","cost":600,"maxima":[0,0,0,0],"flags":["RES_COLD","IGNORE_COLD"]},
    {"id":20,"suffix":"of resistance","cost":12500,"maxima":[0,0,10,0],"flags":["RES_ACID","RES_ELEC","RES_FIRE","RES_COLD","IGNORE_ACID","IGNORE_ELEC","IGNORE_FIRE","IGNORE_COLD"]},
    {"id":24,"suffix":"of intelligence","cost":500,"maxima":[0,0,0,2],"flags":["INT","SUST_INT"]},
    {"id":25,"suffix":"of wisdom","cost":500,"maxima":[0,0,0,2],"flags":["WIS","SUST_WIS"]},
    {"id":26,"suffix":"of beauty","cost":1000,"maxima":[0,0,0,4],"flags":["CHR","SUST_CHR"]},
    {"id":27,"suffix":"of the Magi","cost":7500,"maxima":[0,0,0,3],"flags":["INT","SUST_INT","RES_ACID","RES_ELEC","RES_FIRE","RES_COLD","IGNORE_ACID","IGNORE_ELEC","IGNORE_FIRE","IGNORE_COLD"]},
    {"id":28,"suffix":"of might","cost":2000,"maxima":[0,0,0,3],"flags":["STR","DEX","CON","SUST_STR","SUST_DEX","SUST_CON","FREE_ACT"]},
    {"id":29,"suffix":"of lordliness","cost":2000,"maxima":[0,0,0,3],"flags":["WIS","CHR","SUST_WIS","SUST_CHR"]},
    {"id":30,"suffix":"of seeing","cost":1000,"maxima":[0,0,0,5],"flags":["SEARCH","RES_BLIND","SEE_INVIS"]},
    {"id":31,"suffix":"of infravision","cost":500,"maxima":[0,0,0,5],"flags":["INFRA","HIDE_TYPE"]},
    {"id":32,"suffix":"of light","cost":500,"maxima":[0,0,0,0],"flags":["LITE","RES_LITE"]},
    {"id":33,"suffix":"of telepathy","cost":50000,"maxima":[0,0,0,0],"flags":["TELEPATHY"]},
    {"id":34,"suffix":"of regeneration","cost":1500,"maxima":[0,0,0,0],"flags":["REGEN"]},
    {"id":35,"suffix":"of teleportation","cost":0,"maxima":[0,0,0,0],"flags":["TELEPORT"]},
    {"id":36,"suffix":"of stupidity","cost":0,"maxima":[0,0,0,5],"flags":["INT"]},
    {"id":37,"suffix":"of naivety","cost":0,"maxima":[0,0,0,5],"flags":["WIS"]},
    {"id":38,"suffix":"of ugliness","cost":0,"maxima":[0,0,0,5],"flags":["CHR"]},
    {"id":39,"suffix":"of sickliness","cost":0,"maxima":[0,0,0,5],"flags":["STR","DEX","CON"]},
    {"id":40,"suffix":"of protection","cost":500,"maxima":[0,0,10,0],"flags":["IGNORE_ACID","IGNORE_ELEC","IGNORE_FIRE","IGNORE_COLD"]},
    {"id":41,"suffix":"of stealth","cost":500,"maxima":[0,0,0,3],"flags":["STEALTH"]},
    {"id":42,"suffix":"of Aman","cost":4000,"maxima":[0,0,20,3],"flags":["STEALTH","IGNORE_ACID","IGNORE_ELEC","IGNORE_FIRE","IGNORE_COLD"]},
    {"id":44,"suffix":"of enveloping","cost":0,"maxima":[10,10,0,0],"flags":["SHOW_MODS"]},
    {"id":45,"suffix":"of vulnerability","cost":0,"maxima":[0,0,50,0],"flags":["AGGRAVATE"]},
    {"id":46,"suffix":"of irritation","cost":0,"maxima":[15,15,0,0],"flags":["AGGRAVATE","SHOW_MODS"]},
    {"id":48,"suffix":"of free action","cost":1000,"maxima":[0,0,0,0],"flags":["FREE_ACT"]},
    {"id":49,"suffix":"of slaying","cost":1500,"maxima":[5,5,0,0],"flags":["SHOW_MODS"]},
    {"id":50,"suffix":"of agility","cost":1000,"maxima":[0,0,0,5],"flags":["DEX","HIDE_TYPE"]},
    {"id":51,"suffix":"of power","cost":2500,"maxima":[5,5,0,5],"flags":["STR","SHOW_MODS","HIDE_TYPE"]},
    {"id":54,"suffix":"of weakness","cost":0,"maxima":[0,0,0,10],"flags":["STR"]},
    {"id":55,"suffix":"of clumsiness","cost":0,"maxima":[0,0,0,10],"flags":["DEX"]},
    {"id":56,"suffix":"of slow descent","cost":250,"maxima":[0,0,0,0],"flags":["FEATHER"]},
    {"id":57,"suffix":"of stealth","cost":500,"maxima":[0,0,0,3],"flags":["STEALTH"]},
    {"id":58,"suffix":"of free action","cost":1000,"maxima":[0,0,0,0],"flags":["FREE_ACT"]},
    {"id":59,"suffix":"of speed","cost":200000,"maxima":[0,0,0,10],"flags":["SPEED","HIDE_TYPE"]},
    {"id":61,"suffix":"of noise","cost":0,"maxima":[0,0,0,0],"flags":["AGGRAVATE"]},
    {"id":62,"suffix":"of slowness","cost":0,"maxima":[0,0,0,5],"flags":["SPEED"]},
    {"id":63,"suffix":"of annoyance","cost":0,"maxima":[0,0,0,10],"flags":["SPEED","AGGRAVATE"]},
    {"id":64,"suffix":"of holy wrath","cost":20000,"maxima":[6,6,4,4],"flags":["WIS","SLAY_EVIL","SLAY_UNDEAD","SLAY_DEMON","SEE_INVIS","BLESSED"]},
    {"id":65,"suffix":"(defender)","cost":15000,"maxima":[4,4,8,4],"flags":["STEALTH","FREE_ACT","SEE_INVIS","FEATHER","REGEN","RES_ACID","RES_ELEC","RES_FIRE","RES_COLD","IGNORE_ACID","IGNORE_ELEC","IGNORE_FIRE","IGNORE_COLD"]},
    {"id":66,"suffix":"(blessed)","cost":5000,"maxima":[0,0,0,3],"flags":["WIS","BLESSED"]},
    {"id":68,"suffix":"of Westernesse","cost":20000,"maxima":[5,5,0,2],"flags":["STR","DEX","CON","SLAY_ORC","SLAY_TROLL","SLAY_UNDEAD","FREE_ACT","SEE_INVIS","IGNORE_ACID","IGNORE_ELEC","IGNORE_FIRE","IGNORE_COLD"]},
    {"id":69,"suffix":"of extra attacks","cost":10000,"maxima":[0,0,0,2],"flags":["BLOWS"]},
    {"id":72,"suffix":"of acid","cost":8000,"maxima":[0,0,0,0],"flags":["BRAND_ACID","RES_ACID","IGNORE_ACID"]},
    {"id":73,"suffix":"of lightning","cost":4500,"maxima":[0,0,0,0],"flags":["BRAND_ELEC","RES_ELEC","IGNORE_ELEC"]},
    {"id":74,"suffix":"of fire","cost":3000,"maxima":[0,0,0,0],"flags":["BRAND_FIRE","RES_FIRE","IGNORE_FIRE"]},
    {"id":75,"suffix":"of cold","cost":2500,"maxima":[0,0,0,0],"flags":["BRAND_COLD","RES_COLD","IGNORE_COLD"]},
    {"id":80,"suffix":"of slay animal","cost":3500,"maxima":[0,0,0,2],"flags":["INT","SLAY_ANIMAL","REGEN"]},
    {"id":81,"suffix":"of slay evil","cost":3500,"maxima":[0,0,0,2],"flags":["WIS","SLAY_EVIL","BLESSED"]},
    {"id":82,"suffix":"of slay undead","cost":3500,"maxima":[0,0,0,2],"flags":["WIS","SLAY_UNDEAD","SEE_INVIS"]},
    {"id":83,"suffix":"of slay demon","cost":2500,"maxima":[0,0,0,2],"flags":["INT","SLAY_DEMON"]},
    {"id":84,"suffix":"of slay orc","cost":2500,"maxima":[0,0,0,2],"flags":["DEX","SLAY_ORC"]},
    {"id":85,"suffix":"of slay troll","cost":2500,"maxima":[0,0,0,2],"flags":["STR","SLAY_TROLL"]},
    {"id":86,"suffix":"of slay giant","cost":2500,"maxima":[0,0,0,2],"flags":["STR","SLAY_GIANT"]},
    {"id":87,"suffix":"of slay dragon","cost":3500,"maxima":[0,0,0,1],"flags":["CON","SLAY_DRAGON"]},
    {"id":100,"suffix":"of digging","cost":500,"maxima":[0,0,0,5],"flags":["TUNNEL","BRAND_ACID","IGNORE_ACID","IGNORE_ELEC","IGNORE_FIRE","IGNORE_COLD"]},
    {"id":102,"suffix":"of Morgul","cost":0,"maxima":[20,20,10,0],"flags":["SEE_INVIS","AGGRAVATE","HEAVY_CURSE","CURSED"]},
    {"id":104,"suffix":"of accuracy","cost":1000,"maxima":[15,5,0,0],"flags":[]},
    {"id":105,"suffix":"of velocity","cost":1000,"maxima":[5,15,0,0],"flags":[]},
    {"id":108,"suffix":"of extra might","cost":10000,"maxima":[5,10,0,0],"flags":["XTRA_MIGHT"]},
    {"id":109,"suffix":"of extra shots","cost":10000,"maxima":[10,5,0,0],"flags":["XTRA_SHOTS"]},
    {"id":112,"suffix":"of hurt animal","cost":25,"maxima":[0,0,0,0],"flags":["SLAY_ANIMAL"]},
    {"id":113,"suffix":"of hurt evil","cost":25,"maxima":[0,0,0,0],"flags":["SLAY_EVIL"]},
    {"id":119,"suffix":"of hurt dragon","cost":35,"maxima":[0,0,0,0],"flags":["SLAY_DRAGON"]},
    {"id":121,"suffix":"of venom","cost":20,"maxima":[0,0,0,0],"flags":["BRAND_POIS"]},
    {"id":122,"suffix":"of flame","cost":30,"maxima":[0,0,0,0],"flags":["BRAND_FIRE","IGNORE_FIRE"]},
    {"id":123,"suffix":"of frost","cost":25,"maxima":[0,0,0,0],"flags":["BRAND_COLD","IGNORE_COLD"]},
    {"id":124,"suffix":"of wounding","cost":20,"maxima":[5,5,0,0],"flags":[]},
    {"id":125,"suffix":"of backbiting","cost":0,"maxima":[50,50,0,0],"flags":[]},
    {"id":126,"suffix":"(shattered)","cost":0,"maxima":[5,5,0,0],"flags":[]},
    {"id":127,"suffix":"(blasted)","cost":0,"maxima":[0,0,10,0],"flags":[]},
];
export const ORIGINAL_EGO_BY_ID = new Map(ORIGINAL_EGO_KINDS.map(k=>[k.id,k]));

// Full source roll tables (object.cpp a_m_aux_1/2); retain unsupported tickets.
const repeat=(id:number,n:number)=>Array<number>(n).fill(id);
const melee=[64,65,72,73,74,75,...repeat(80,2),...repeat(87,2),...repeat(81,2),...repeat(82,2),...repeat(84,3),...repeat(85,3),...repeat(86,3),...repeat(83,3),68,66,69];
const launchers=[108,109,...repeat(105,4),...repeat(104,4)];
const missiles=[124,124,124,122,123,112,112,113,113,119,121];
const body=[...repeat(4,4),...repeat(5,4),...repeat(6,4),...repeat(7,4),8,8,9];
const shield=[16,17,17,17,18,18,19,19,19,20];
const gloves=[48,48,48,48,49,49,49,50,50,51];
const boots=[59,...repeat(58,4),...repeat(57,8),...repeat(56,11)];
const crown=[27,28,33,34,29,29,30,30];
const helm=[24,24,25,25,26,26,30,30,32,32,31,31,31,31];
const cloak=[...repeat(40,8),...repeat(41,8),42];
const badHead=[36,36,37,37,38,39,35];
const extraPowerIds=new Set([9,11,27,42,64,65,66]);
const metadataFlags=new Set(["SHOW_MODS","HIDE_TYPE"]);
// Item destruction is not yet modeled. Preserve IGNORE_* in the source table,
// but do not advertise those protections as active until that system exists.
const dormantFlags=new Set(["IGNORE_ACID","IGNORE_ELEC","IGNORE_FIRE","IGNORE_COLD"]);
// INT/WIS/CHR sustains are accepted by the generic property editor but have no
// active drain handler yet. SEARCH, REGEN, STEALTH, SPEED, etc. are not equipped capabilities.
const inactiveSustains=new Set(["SUST_INT","SUST_WIS","SUST_CHR"]);
export function unsupportedEgoCapabilities(ego:OriginalEgoKind):string[] {
    const missing=ego.flags.filter(f=>!metadataFlags.has(f)&&!dormantFlags.has(f)&&!EQUIPMENT_STATS.some(s=>s.toUpperCase()===f)&&
        (!EQUIPMENT_FLAGS.includes(f as EquipmentFlag)||inactiveSustains.has(f)));
    if(extraPowerIds.has(ego.id))missing.push("random extra power");
    return missing;
}
export function isOriginalEgoSupported(ego:OriginalEgoKind):boolean {
    return unsupportedEgoCapabilities(ego).length===0;
}
function tableFor(kindId:number, power:number):readonly number[] {
    const good=power>1, bad=power< -1;
    if(!good&&!bad)return [];
    if(kindId>=30&&kindId<=72)return good?melee:[];
    if(kindId>=73&&kindId<=77)return good?launchers:[];
    if(kindId>=78&&kindId<=83)return good?missiles:[125];
    if(kindId>=91&&kindId<=93)return good?boots:[61,62,63];
    if(kindId===90||(kindId>=94&&kindId<=97))return good?helm:badHead;
    if(kindId>=98&&kindId<=100)return good?crown:badHead;
    if(kindId>=101&&kindId<=121)return good?body:[];
    if(kindId===122||(kindId>=128&&kindId<=131))return good?shield:[];
    if(kindId===123||kindId===124)return good?cloak:[46,45,44];
    if(kindId>=125&&kindId<=127)return good?gloves:[55,54];
    return [];
}
export function originalEgoTickets(kindId:number,power:number):readonly number[] { return [...tableFor(kindId,power)]; }
export function rollOriginalEgo(kindId:number,depth:number,power:number,rng:()=>number):OriginalEgoKind|undefined {
    let id:number|undefined;
    if(kindId>=30&&kindId<=72&&power< -1) {
        if(Math.floor(rng()*128)<Math.max(0,Math.min(127,depth)))id=102;
    } else if(kindId>=78&&kindId<=83&&power< -1){
        if(Math.floor(rng()*128)<Math.max(0,Math.min(127,depth)))id=125;
    } else {
        const table=tableFor(kindId,power);
        if(!table.length)return undefined;
        id=kindId===101&&power>1&&rng()<.1?11:table[Math.floor(rng()*table.length)];
    }
    const ego=id===undefined?undefined:ORIGINAL_EGO_BY_ID.get(id);
    // Do not reroll gated egos: preserve the probability of every original ticket.
    return ego&&isOriginalEgoSupported(ego)?ego:undefined;
}
export function rollEgoBonuses(ego:OriginalEgoKind,rng:()=>number, cursed:boolean,base?:EquipmentProperties) {
    if(!isOriginalEgoSupported(ego))throw new Error("Unsupported ego capabilities.");
    const sign=cursed||ego.cost===0?-1:1;
    const [hit,damage,ac,pval]=ego.maxima.map(n=>n?sign*(1+Math.floor(rng()*n)):0);
    const statBonuses:Partial<Record<EquipmentStat,number>>={...base?.statBonuses};
    for(const stat of EQUIPMENT_STATS)if(ego.flags.includes(stat.toUpperCase()))statBonuses[stat]=(statBonuses[stat]??0)+pval;
    const flags=[...new Set([...(base?.flags??[]),...ego.flags.filter((f):f is EquipmentFlag=>EQUIPMENT_FLAGS.includes(f as EquipmentFlag))])];
    return {hit,damage,ac,properties:{flags,statBonuses}};
}
