import { rollWarriorHitPoints, WARRIOR_HIT_DIE, WARRIOR_MAX_LEVEL } from "../src/systems/WarriorHitPoints";

describe("Human Warrior HP generation", () => {
    test("starts at 19 HP, gains health each level, and meets final bounds", () => {
        const hp = rollWarriorHitPoints();
        expect(hp).toHaveLength(WARRIOR_MAX_LEVEL);
        expect(hp[0]).toBe(WARRIOR_HIT_DIE);
        for (let i = 1; i < hp.length; i++) {
            expect(hp[i] - hp[i - 1]).toBeGreaterThanOrEqual(1);
            expect(hp[i] - hp[i - 1]).toBeLessThanOrEqual(WARRIOR_HIT_DIE);
        }
        expect(hp[49]).toBeGreaterThanOrEqual(387);
        expect(hp[49]).toBeLessThanOrEqual(612);
    });

    test("a constant mocked RNG fails explicitly instead of hanging", () => {
        expect(() => rollWarriorHitPoints(() => 0)).toThrow(/Unable to generate/);
    });
});
