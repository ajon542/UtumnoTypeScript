/** Supported source property names. Unsupported flags must not silently grant abilities. */
export const EQUIPMENT_DEFENSE_FLAGS = {
    RES_ACID: "acidResistance", RES_ELEC: "elecResistance", RES_FIRE: "fireResistance", RES_COLD: "coldResistance",
    RES_POIS: "poisonResistance", RES_LITE: "lightResistance", RES_DARK: "darkResistance",
    RES_BLIND: "blindnessResistance", RES_CONF: "confusionResistance", RES_FEAR: "fearResistance", RES_DISEN: "disenchantResistance",
    IM_ACID: "acidImmunity", IM_ELEC: "elecImmunity", IM_FIRE: "fireImmunity", IM_COLD: "coldImmunity",
    FREE_ACT: "freeAction", SEE_INVIS: "seeInvisible", FEATHER: "featherFall",
    SUST_STR: "strengthSustain", SUST_DEX: "dexteritySustain", SUST_CON: "constitutionSustain",
} as const;
/** Source TR1 offensive flags. Applied only to the attacking weapon. */
export const WEAPON_DAMAGE_FLAGS = {
    BRAND_ACID: "Acid brand", BRAND_ELEC: "Electricity brand", BRAND_FIRE: "Fire brand", BRAND_COLD: "Cold brand", BRAND_POIS: "Poison brand",
    SLAY_ANIMAL: "Slay Animal", SLAY_EVIL: "Slay Evil", SLAY_ORC: "Slay Orc", SLAY_TROLL: "Slay Troll", SLAY_GIANT: "Slay Giant",
    SLAY_DEMON: "Slay Demon", SLAY_UNDEAD: "Slay Undead", SLAY_DRAGON: "Slay Dragon", KILL_DRAGON: "Kill Dragon",
} as const;
export type WeaponDamageFlag = keyof typeof WEAPON_DAMAGE_FLAGS;
export function isWeaponDamageFlag(flag: EquipmentFlag): flag is WeaponDamageFlag {
    return Object.prototype.hasOwnProperty.call(WEAPON_DAMAGE_FLAGS, flag);
}
export const EQUIPMENT_FLAGS = [...Object.keys(EQUIPMENT_DEFENSE_FLAGS), "SUST_INT", "SUST_WIS", "SUST_CHR", "XTRA_MIGHT", "XTRA_SHOTS", ...Object.keys(WEAPON_DAMAGE_FLAGS)] as readonly EquipmentFlag[];
export type EquipmentFlag = keyof typeof EQUIPMENT_DEFENSE_FLAGS | "SUST_INT" | "SUST_WIS" | "SUST_CHR" | "XTRA_MIGHT" | "XTRA_SHOTS" | WeaponDamageFlag;
export function assertWeaponDamageProperties(p: EquipmentProperties | undefined, isWeapon: boolean): void {
    if (!isWeapon && p?.flags?.some(isWeaponDamageFlag)) throw new Error("Weapon brands and slays can only be applied to weapons.");
}
export const EQUIPMENT_STATS = ["str", "dex", "con", "int", "wis", "chr"] as const;
export type EquipmentStat = typeof EQUIPMENT_STATS[number];
export interface EquipmentProperties {
    readonly flags?: readonly EquipmentFlag[];
    readonly statBonuses?: Readonly<Partial<Record<EquipmentStat, number>>>;
}
/** Validate, normalize and copy at the item/arena boundary. No shared mutable arrays. */
export function normalizeEquipmentProperties(raw: unknown): EquipmentProperties | undefined {
    if (raw === undefined) return undefined;
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) throw new Error("Invalid equipment properties.");
    const p = raw as EquipmentProperties;
    if (Object.keys(p).some(k=>k!=="flags"&&k!=="statBonuses")) throw new Error("Unsupported equipment property field.");
    if (p.flags !== undefined && (!Array.isArray(p.flags) || p.flags.some(f=>!EQUIPMENT_FLAGS.includes(f)))) throw new Error("Unsupported equipment flag.");
    if (p.statBonuses !== undefined && (!p.statBonuses || typeof p.statBonuses!=="object" || Array.isArray(p.statBonuses) || Object.entries(p.statBonuses).some(([k,v])=>!EQUIPMENT_STATS.includes(k as EquipmentStat)||!Number.isInteger(v)||Math.abs(v)>50))) throw new Error("Invalid equipment attribute bonus (-50 to +50).");
    const flags = EQUIPMENT_FLAGS.filter(f=>p.flags?.includes(f));
    const statBonuses: Partial<Record<EquipmentStat,number>> = {};
    for (const k of EQUIPMENT_STATS) if (p.statBonuses?.[k]) statBonuses[k]=p.statBonuses[k];
    if (!flags.length&&!Object.keys(statBonuses).length) return undefined;
    return Object.freeze({flags:Object.freeze(flags),statBonuses:Object.freeze(statBonuses)});
}
export function equipmentPropertyLabels(p?: EquipmentProperties): string[] {
    const names: string[] = (p?.flags??[]).map(f=>isWeaponDamageFlag(f)?WEAPON_DAMAGE_FLAGS[f]:f.replace("XTRA_MIGHT","Extra Might").replace("XTRA_SHOTS","Extra Shots").replace(/^RES_/,"Resist ").replace(/^IM_/,"Immune ").replace(/^SUST_/,"Sustain ").replace("FREE_ACT","Free Action").replace("SEE_INVIS","See Invisible").replace("FEATHER","Feather Fall"));
    for (const k of EQUIPMENT_STATS) { const v=p?.statBonuses?.[k]??0; if(v)names.push(`${k.toUpperCase()} ${v>0?"+":""}${v}`); }
    return names;
}
/** Original modify_stat_value: clamp partial exceptional values to 18 on a
 * negative step; normal stats never go below 3. Runtime stat cap is 18/220. */
export function equipmentAdjustedStat(base: number, bonus: number): number {
    let v=base;
    for(let i=0;i<Math.abs(bonus);i++) v=bonus>0?(v<18?v+1:v+10):(v>=28?v-10:v>18?18:Math.max(3,v-1));
    return Math.min(238,Math.max(3,v));
}
