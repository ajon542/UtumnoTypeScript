import { Player } from "../src/entities/Player";
import { originalXpThreshold } from "../src/data/OriginalExperience";

describe("M2.39.29 debug and XP invariants", () => {
    test("debug leveling synchronizes character level, accumulated XP and Warrior HP", () => {
        const player = new Player(0, 0);
        player.debugSetLevel(30);
        expect(player.level).toBe(30);
        expect(player.experience).toBe(originalXpThreshold(29));
        expect(player.experienceFraction).toBe(0);
        expect(player.maxHealth).toBe(player.maxHealthAtLevel(30));
        expect(player.health).toBeLessThanOrEqual(player.maxHealth);
    });

    test("debug leveling rejects invalid levels", () => {
        const player = new Player(0, 0);
        for (const level of [0, -1, 51, NaN, 2.5]) {
            expect(() => player.debugSetLevel(level)).toThrow(RangeError);
        }
    });

    test("sub-unit original monster XP accumulates into whole experience", () => {
        const player = new Player(0, 0);
        player.debugSetLevel(10);
        const before = player.experience;
        for (let i = 0; i < 11; i++) player.gainMonsterExperience(1);
        expect(player.experience).toBe(before + 1);
        expect(player.experienceFraction).toBeLessThan(65536);
    });

    test("debug full heal uses existing health cap", () => {
        const player = new Player(0, 0);
        player.takeDamage(5);
        expect(player.heal(player.maxHealth)).toBe(5);
        expect(player.health).toBe(player.maxHealth);
    });
});
