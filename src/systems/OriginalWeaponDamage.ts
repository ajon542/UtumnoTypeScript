import { MONSTER_DEFINITIONS, type MonsterType } from "../data/MonsterConfig";
import { ORIGINAL_MONSTER_BY_ID } from "../data/OriginalMonsterCatalog";
import { type EquipmentFlag, type WeaponDamageFlag } from "../items/EquipmentProperties";

const SLAYS: ReadonlyArray<readonly [WeaponDamageFlag, string, number]> = [
    ["SLAY_ANIMAL", "ANIMAL", 2], ["SLAY_EVIL", "EVIL", 2],
    ["SLAY_UNDEAD", "UNDEAD", 3], ["SLAY_DEMON", "DEMON", 3],
    ["SLAY_ORC", "ORC", 3], ["SLAY_TROLL", "TROLL", 3], ["SLAY_GIANT", "GIANT", 3],
    ["SLAY_DRAGON", "DRAGON", 3], ["KILL_DRAGON", "DRAGON", 5],
];
const BRANDS: ReadonlyArray<readonly [WeaponDamageFlag, string, string?]> = [
    ["BRAND_ACID", "IM_ACID"], ["BRAND_ELEC", "IM_ELEC"],
    ["BRAND_FIRE", "IM_FIRE", "HURT_FIRE"], ["BRAND_POIS", "IM_POIS"],
    ["BRAND_COLD", "IM_COLD", "HURT_COLD"],
];
export interface WeaponMultiplierResult {
    multiplier: number;
    slayMultiplier: number;
    brandMultiplier: number;
    /** All applicable properties, not cumulative multipliers. */
    applied: WeaponDamageFlag[];
    /** Brands blocked by immunity (physical dice still apply). */
    immune: WeaponDamageFlag[];
}
/** AngbandPlus 6f7afcf src/cmd1.cpp:tot_dam_aux. Uses actual RF3 flags,
 * not names or source taxonomy. Vulnerability is tested independently of
 * immunity as in the source. No RNG or additional damage/status events. */
export function originalWeaponMultiplier(weapon: readonly EquipmentFlag[], race: readonly string[]): WeaponMultiplierResult {
    let slayMultiplier = 1, brandMultiplier = 1;
    const applied: WeaponDamageFlag[] = [], immune: WeaponDamageFlag[] = [];
    for (const [flag, target, factor] of SLAYS) {
        if (weapon.includes(flag) && race.includes(target)) {
            applied.push(flag); slayMultiplier = Math.max(slayMultiplier, factor);
        }
    }
    for (const [flag, immunity, vulnerability] of BRANDS) {
        if (!weapon.includes(flag)) continue;
        const vulnerable = vulnerability !== undefined && race.includes(vulnerability);
        const blocked = race.includes(immunity);
        if (blocked) immune.push(flag);
        if (vulnerable || !blocked) {
            applied.push(flag); brandMultiplier = Math.max(brandMultiplier, vulnerable ? 5 : 3);
        }
    }
    return { multiplier: Math.max(slayMultiplier, brandMultiplier), slayMultiplier, brandMultiplier, applied, immune };
}

/** Early runtime definitions omit some flags; always consult the full original race. */
export function originalWeaponTargetFlags(type: MonsterType): readonly string[] {
    const id = MONSTER_DEFINITIONS[type]?.originalId;
    return id === undefined ? [] : ORIGINAL_MONSTER_BY_ID.get(id)?.flags ?? [];
}
