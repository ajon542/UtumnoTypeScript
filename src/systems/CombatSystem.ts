import { isOriginalMonsterMode } from "../data/OriginalMonsterMode";
import { Monster } from "../entities/Monster";
import { originalMonsterDetected } from "./OriginalMonsterVisibility";
import { Player } from "../entities/Player";
import { DiceSystem } from "./DiceSystem";
import { ORIGINAL_WEAPON_KINDS } from "../data/OriginalEquipment";
import { originalMeleeCritical } from "./OriginalMeleeCritical";
import { nonNegativeDamage, rollPlayerHit, warriorStatToHitBonus } from "./OriginalCombatRules";

export class CombatSystem {
    public attack(player: Player, monster: Monster): boolean {
        // Source cmd1.cpp refuses melee while afraid. Also enforce here so
        // headless and browser combat share the same damage boundary.
        if (isOriginalMonsterMode() && player.isAfraid) return false;
        const weapon = player.equippedWeapon;
        if (isOriginalMonsterMode()) {
            const armorPenalty = Object.values(player.equippedArmorSlots).reduce((sum, item) => sum + (item?.toHit ?? 0), 0);
            if (!rollPlayerHit(player.level, weapon?.toHit ?? 0, armorPenalty, monster.originalArmorClass ?? 0, !player.isBlind && originalMonsterDetected(monster, player), Math.random, warriorStatToHitBonus(player.strengthIndex, player.dexterityIndex))) return false;
        }

        const original = isOriginalMonsterMode();
        let damage: number;
        if (original && weapon?.damage) {
            // Original cmd1.cpp: roll weapon dice, then critical_norm, then
            // apply the weapon's to-damage bonus and the player's to-damage.
            // The current Item model stores to-damage in DiceRoll.bonus.
            const dice = weapon.damage;
            const baseRoll = DiceSystem.roll({ count: dice.count, sides: dice.sides, bonus: 0 });
            const originalKind = ORIGINAL_WEAPON_KINDS.find(kind => kind.sourceId === weapon.originalKindId);
            const armorToHit = Object.values(player.equippedArmorSlots).reduce((sum, item) => sum + (item?.toHit ?? 0), 0);
            const totalToHit = warriorStatToHitBonus(player.strengthIndex, player.dexterityIndex)
                + armorToHit + (weapon.toHit ?? 0);
            const result = originalMeleeCritical(baseRoll, originalKind?.weight ?? 0, totalToHit, player.level);
            damage = result.damage + dice.bonus + player.attackPower;
        } else {
            // Unarmed combat does not use critical_norm in the original source.
            // Legacy mode preserves the existing fixed base attack.
            damage = weapon?.damage
                ? player.attackPower + DiceSystem.roll(weapon.damage)
                : player.attackPower + (original ? 1 : 0);
        }

        monster.takeDamage(isOriginalMonsterMode() ? nonNegativeDamage(damage) : damage);
        return true;
    }
}