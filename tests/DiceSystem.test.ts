import { DiceSystem } from "../src/systems/DiceSystem";
import { DiceRoll } from "../src/core/DiceRoll";

describe("DiceSystem", () => {
    const dice: DiceRoll = {
        count: 2,
        sides: 6,
        bonus: 3
    };

    test("calculates minimum damage", () => {
        expect(DiceSystem.minimum(dice)).toBe(5);
    });

    test("calculates maximum damage", () => {
        expect(DiceSystem.maximum(dice)).toBe(15);
    });

    test("calculates average damage", () => {
        expect(DiceSystem.average(dice)).toBe(10);
    });

    test("rolls damage within the expected range", () => {
        for (let i = 0; i < 1000; i++) {
            const result = DiceSystem.roll(dice);

            expect(result).toBeGreaterThanOrEqual(5);
            expect(result).toBeLessThanOrEqual(15);
        }
    });

    test("rejects invalid dice configurations", () => {
        expect(() => DiceSystem.roll({
            count: 0,
            sides: 6,
            bonus: 0
        })).toThrow();
    });
});