import { isOriginalMonsterMode } from "../data/OriginalMonsterMode";
import { Monster } from "../entities/Monster";
import { Player } from "../entities/Player";
import { DiceSystem } from "./DiceSystem";
import { nonNegativeDamage, playerHitChance } from "./OriginalCombatRules";

export class CombatSystem {
    public attack(player: Player, monster: Monster): void {
        const weapon = player.equippedWeapon;
        if (isOriginalMonsterMode()) {
            const armorPenalty = Object.values(player.equippedArmorSlots).reduce((sum, item) => sum + (item?.toHit ?? 0), 0);
            const accuracy = playerHitChance(player.level, weapon?.toHit ?? 0, armorPenalty, monster.originalArmorClass ?? 0);
            if(Math.random()>accuracy)return;
        }

        const damage = weapon?.damage
            ? player.attackPower + DiceSystem.roll(weapon.damage)
            : player.attackPower;

        monster.takeDamage(isOriginalMonsterMode() ? nonNegativeDamage(damage) : damage);
    }
}