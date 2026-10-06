import { Monster } from "../entities/Monster";
import { Player } from "../entities/Player";

export class CombatSystem {
    public attack(player: Player, monster: Monster): void {
        monster.takeDamage(player.attackPower);
    }
}