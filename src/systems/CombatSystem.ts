import { Monster } from "../entities/Monster";

export class CombatSystem {
    public attack(monster: Monster): void {
        const damage = 1;

        monster.takeDamage(damage);
    }
}