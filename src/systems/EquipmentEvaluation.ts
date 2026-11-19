import { Item, ItemType } from "../items/Item";
import { DiceSystem } from "./DiceSystem";
import { expectedWeaponDamage, playerHitChance } from "./OriginalCombatRules";
import { warriorAttackIntervalMs } from "./OriginalWarriorMelee";

/** Expected weapon damage per second, including bonuses and real-time cooldown. */
export function weaponScore(item: Item | undefined, originalMode: boolean): number {
    if (!item || item.type !== ItemType.Weapon || !item.damage) return 0;
    const average = originalMode
        ? expectedWeaponDamage(item.damage.count, item.damage.sides, item.damage.bonus, 1)
        : Math.max(0, DiceSystem.average(item.damage) + 1);
    const hit = originalMode ? playerHitChance(1, item.toHit, 0, 0) : 1;
    const interval = originalMode
        ? (item.originalKindId !== undefined ? warriorAttackIntervalMs(item) : Math.max(250, item.attackIntervalMs ?? 500))
        : 500;
    return average * hit * 1000 / interval;
}
export function armorScore(item: Item | undefined): number {
    if (!item || item.type !== ItemType.Armor) return 0;
    return item.defense + Math.min(0, item.toHit) * .25;
}
