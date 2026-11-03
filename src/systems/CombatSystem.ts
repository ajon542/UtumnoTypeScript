import { isOriginalMonsterMode } from "../data/OriginalMonsterMode";
import { Monster } from "../entities/Monster";
import { Player } from "../entities/Player";
import { DiceSystem } from "./DiceSystem";

export class CombatSystem {
    public attack(player: Player, monster: Monster): void {
        const weapon = player.equippedWeapon;
        if (isOriginalMonsterMode()) {
            const armorPenalty = Object.values(player.equippedArmorSlots).reduce((sum, item) => sum + (item?.toHit ?? 0), 0);
            const accuracy = Math.max(.10,Math.min(.95,.70 + player.level*.012 + ((weapon?.toHit ?? 0)+armorPenalty)*.035 - (monster.originalArmorClass ?? 0)*.012));
            if(Math.random()>accuracy)return;
        }

        const damage = weapon?.damage
            ? player.attackPower + DiceSystem.roll(weapon.damage)
            : player.attackPower;

        monster.takeDamage(damage);
    }
}