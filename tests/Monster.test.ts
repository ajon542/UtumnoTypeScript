import {
    Monster,
    MonsterType
} from "../src/entities/Monster";

describe("Monster", () => {
    test("rat acts every two turns", () => {
        const rat = new Monster(
            0,
            0,
            MonsterType.Rat
        );

        expect(rat.canAct()).toBe(true);
        expect(rat.canAct()).toBe(false);
        expect(rat.canAct()).toBe(true);
        expect(rat.canAct()).toBe(false);
    });

    test("rat awards two experience", () => {
        const rat = new Monster(
            0,
            0,
            MonsterType.Rat
        );

        expect(rat.experienceReward).toBe(2);
    });

    test("rat has base stats at shallow depths", () => {
        const rat = new Monster(
            0,
            0,
            MonsterType.Rat,
            1
        );

        expect(rat.maxHealth).toBe(3);
        expect(rat.damage).toBe(1);
        expect(rat.experienceReward).toBe(2);
    });

    test("rat becomes stronger at depth six", () => {
        const rat = new Monster(
            0,
            0,
            MonsterType.Rat,
            6
        );

        expect(rat.maxHealth).toBe(5);
        expect(rat.damage).toBe(1);
        expect(rat.experienceReward).toBe(3);
    });

    test("rat damage increases at depth eleven", () => {
        const rat = new Monster(
            0,
            0,
            MonsterType.Rat,
            11
        );

        expect(rat.maxHealth).toBe(8);
        expect(rat.damage).toBe(2);
        expect(rat.experienceReward).toBe(4);
    });

    test("goblin has stronger base stats than a rat", () => {
        const rat = new Monster(0, 0, MonsterType.Rat, 3);
        const goblin = new Monster(0, 0, MonsterType.Goblin, 3);

        expect(goblin.maxHealth).toBeGreaterThan(rat.maxHealth);
        expect(goblin.damage).toBeGreaterThan(rat.damage);
        expect(goblin.experienceReward).toBeGreaterThan(rat.experienceReward);
    });

    test("goblin acts every turn", () => {
        const goblin = new Monster(0, 0, MonsterType.Goblin, 3);

        expect(goblin.canAct()).toBe(true);
        expect(goblin.canAct()).toBe(true);
        expect(goblin.canAct()).toBe(true);
    });
});
