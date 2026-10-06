import {
    Monster,
    MonsterType
} from "../src/entities/Monster";
import { CombatSystem } from "../src/systems/CombatSystem";

describe("CombatSystem", () => {
    test("damages a monster", () => {
        const monster = new Monster(
            1,
            1,
            MonsterType.Rat
        );

        const combat = new CombatSystem();

        combat.attack(monster);

        expect(monster.health).toBe(2);
        expect(monster.isDead).toBe(false);
    });

    test("kills a monster when health reaches zero", () => {
        const monster = new Monster(
            1,
            1,
            MonsterType.Rat
        );

        const combat = new CombatSystem();

        combat.attack(monster);
        combat.attack(monster);
        combat.attack(monster);

        expect(monster.health).toBe(0);
        expect(monster.isDead).toBe(true);
    });
});