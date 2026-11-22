import { MONSTER_DEFINITIONS, MonsterType } from "../src/data/MonsterConfig";
import { rollMonsterType } from "../src/data/MonsterSpawnSelection";
import { setOriginalMonsterMode } from "../src/data/OriginalMonsterMode";

describe("M2.39.37 source-derived monster selection", () => {
    beforeEach(() => setOriginalMonsterMode(true));
    afterEach(() => setOriginalMonsterMode(false));

    test("depth-1 roster shares the original native-depth and rarity (including snakes)", () => {
        const levelOne = Object.values(MONSTER_DEFINITIONS).filter(def => def.originalDepth === 1);
        expect(levelOne).toHaveLength(14);
        expect(levelOne.every(def => def.originalRarity === 1)).toBe(true);
        expect(MONSTER_DEFINITIONS[MonsterType.Kobold].originalHpDice).toEqual([3, 7]);
        expect(MONSTER_DEFINITIONS[MonsterType.SmallKobold].originalHpDice).toEqual([2, 7]);
        expect(MONSTER_DEFINITIONS[MonsterType.LargeBrownSnake].originalArmorClass).toBe(35);
    });

    test("normal-depth selection cannot yield an unimported or deeper monster", () => {
        const random = () => 0.5; // no nasty-depth boosts
        for (let depth = 1; depth <= 2; depth++) {
            for (let i = 0; i < 100; i++) {
                const type = rollMonsterType(depth, random);
                expect(MONSTER_DEFINITIONS[type].originalDepth).toBeLessThanOrEqual(depth);
            }
        }
    });

    test("the original harder-monster reroll favors a depth-2 candidate", () => {
        // No boost, 10%-case, first choice index 0 (depth 1), reroll at last
        // index (depth 2), final reroll index 0; deeper candidate is kept.
        const seq = [0.5, 0.5, 0.05, 0, 0.99999, 0, 0];
        let i = 0;
        const selected = rollMonsterType(2, () => seq[i++] ?? 0);
        expect(MONSTER_DEFINITIONS[selected].originalDepth).toBe(2);
    });

    test("the two original 1-in-50 boosts permit out-of-depth selection", () => {
        const seq = [0, 0.5, 0.8, 0.99999, 0];
        let i = 0;
        const selected = rollMonsterType(1, () => seq[i++] ?? 0);
        // The exact selected native depth depends on which source races have
        // been implemented; the roll must remain legal and out of depth.
        expect(MONSTER_DEFINITIONS[selected].originalDepth).toBeGreaterThan(1);
        expect(MONSTER_DEFINITIONS[selected].originalDepth).toBeLessThanOrEqual(3);
    });

    test("default monster mode still uses the unchanged shallow Rat rule", () => {
        setOriginalMonsterMode(false);
        expect(rollMonsterType(1, () => { throw new Error('Should not draw RNG'); })).toBe(MonsterType.Rat);
    });
});
