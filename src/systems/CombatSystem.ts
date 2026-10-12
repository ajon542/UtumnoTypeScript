import { Monster } from "../entities/Monster";
import { Player } from "../entities/Player";
import { DiceSystem } from "./DiceSystem";

export class CombatSystem {
    public attack(player: Player, monster: Monster): void {
        const weapon = player.equippedWeapon;

        const damage = weapon?.damage
            ? player.attackPower + DiceSystem.roll(weapon.damage)
            : player.attackPower;

        monster.takeDamage(damage);
    }
}