import { Item, ItemType } from "../items/Item";
import { expectedWeaponDamage, playerHitChance, warriorStatToHitBonus, warriorStrengthDamageBonus } from "./OriginalCombatRules";
import { warriorAttackIntervalMs } from "./OriginalWarriorMelee";

/** Reference opponent for comparisons, not a claim about damage against every monster. */
export const EQUIPMENT_REFERENCE_MONSTER_AC = 10;
export interface WeaponEvaluationContext {
    level?: number;
    strengthIndex?: number;
    dexterityIndex?: number;
    armorToHit?: number;
    temporaryToHit?: number;
    monsterAC?: number;
}
/** Expected weapon damage per second including actual original Warrior attack timing.
 * Uses a reference AC (default 10) because actual DPS depends on the target.
 */
export function weaponScore(item: Item | undefined, context: WeaponEvaluationContext = {}): number {
    if (!item || item.type !== ItemType.Weapon || !item.damage) return 0;
    const average = expectedWeaponDamage(item.damage.count, item.damage.sides, item.damage.bonus,
        context.strengthIndex === undefined ? 1 : warriorStrengthDamageBonus(context.strengthIndex));
    const statBonus = context.strengthIndex === undefined || context.dexterityIndex === undefined
        ? 0 : warriorStatToHitBonus(context.strengthIndex, context.dexterityIndex);
    const hit = playerHitChance(context.level ?? 1, item.toHit, context.armorToHit ?? 0,
        context.monsterAC ?? 0, true, statBonus + (context.temporaryToHit ?? 0));
    const interval = item.originalKindId !== undefined
        ? warriorAttackIntervalMs(item, 110, context.strengthIndex, context.dexterityIndex)
        : Math.max(250, item.attackIntervalMs ?? 500);
    return average * hit * 1000 / interval;
}
export function armorScore(item: Item | undefined): number {
    if (!item || item.type !== ItemType.Armor) return 0;
    return item.defense + Math.min(0, item.toHit) * .25;
}
