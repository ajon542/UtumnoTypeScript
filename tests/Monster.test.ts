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
});

test("rat awards two experience", () => {
    const rat = new Monster(
        0,
        0,
        MonsterType.Rat
    );

    expect(rat.experienceReward).toBe(2);
});