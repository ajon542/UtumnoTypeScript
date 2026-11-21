import { isOriginalMonsterMode } from "../data/OriginalMonsterMode";
import { Monster } from "../entities/Monster";
import { Player } from "../entities/Player";
import { DiceSystem } from "./DiceSystem";
import { nonNegativeDamage, rollPlayerHit, warriorStatToHitBonus } from "./OriginalCombatRules";

export class CombatSystem {
    public attack(player: Player, monster: Monster): boolean {
        const weapon = player.equippedWeapon;
        if (isOriginalMonsterMode()) {
            const armorPenalty = Object.values(player.equippedArmorSlots).reduce((sum, item) => sum + (item?.toHit ?? 0), 0);
            if (!rollPlayerHit(player.level, weapon?.toHit ?? 0, armorPenalty, monster.originalArmorClass ?? 0, true, Math.random, warriorStatToHitBonus(player.strengthIndex, player.dexterityIndex))) return false;
        }

        const damage = weapon?.damage
            ? player.attackPower + DiceSystem.roll(weapon.damage)
            : player.attackPower;

        monster.takeDamage(isOriginalMonsterMode() ? nonNegativeDamage(damage) : damage);
        return true;
    }
}