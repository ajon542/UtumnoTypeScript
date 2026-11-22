import { MONSTER_DEFINITIONS, MonsterType } from "../src/data/MonsterConfig";
import { ORIGINAL_EARLY_RACES } from "../src/data/OriginalEarlyMonsterCatalog";
import { originalGroupTarget } from "../src/data/OriginalMonsterGroups";
import { setOriginalMonsterMode } from "../src/data/OriginalMonsterMode";
import { rollMonsterType } from "../src/data/MonsterSpawnSelection";
import { Monster } from "../src/entities/Monster";

describe("M2.39.41a grounded native-depth 1–5 monster restoration", () => {
    beforeEach(() => setOriginalMonsterMode(true));
    afterEach(() => setOriginalMonsterMode(false));

    test("the complete source catalog preserves native-depth counts, including inactive races", () => {
        const races = Object.values(ORIGINAL_EARLY_RACES);
        expect(races).toHaveLength(60);
        expect([1, 2, 3, 4, 5].map(depth => races.filter(r => r.nativeDepth === depth).length))
            .toEqual([14, 18, 12, 6, 10]);
        expect(ORIGINAL_EARLY_RACES[36].spells).toEqual(["BLINK", "BLIND", "CONF", "MISSILE"]);
        expect(ORIGINAL_EARLY_RACES[36].spellFrequency).toBe(12);
        expect(ORIGINAL_EARLY_RACES[65].blows[0].effect).toBe("LOSE_STR");
    });

    test("new live races preserve their original health, armour, depth, experience and multi-blows", () => {
        const races = Object.values(MONSTER_DEFINITIONS).filter(def => def.originalId !== undefined);
        expect(races).toHaveLength(60);
        for (const def of races) {
            const source = ORIGINAL_EARLY_RACES[def.originalId!];
            expect(def.originalDepth).toBe(source.nativeDepth);
            expect(def.originalSpeed).toBe(source.speed);
            expect(def.originalArmorClass).toBe(source.armorClass);
            expect(def.originalRarity).toBe(source.rarity);
            expect(def.originalHpDice).toEqual(source.hpDice);
            expect(def.originalBlows).toEqual(source.blows);
        }
        const harpy = MONSTER_DEFINITIONS[MonsterType.WhiteHarpy];
        expect(harpy.originalBlows?.map(b => b.dice)).toEqual([[1,1], [1,1], [1,2]]);
        expect(MONSTER_DEFINITIONS[MonsterType.LargeKobold].originalHpDice).toEqual([13,9]);
    });

    test("all early native-depth races are now live", () => {
        const liveIds = new Set(Object.values(MONSTER_DEFINITIONS).map(def => def.originalId));
        for (const id of [30, 44, 45, 50, 52, 73, 81]) {
            expect(liveIds.has(id)).toBe(true);
        }
    });

    test("source FRIENDS include jackals and cave spiders, with depth adjusted pack totals", () => {
        expect(ORIGINAL_EARLY_RACES[27].flags).toContain("FRIENDS");
        expect(ORIGINAL_EARLY_RACES[48].flags).toContain("FRIENDS");
        expect(originalGroupTarget(1, 1, () => 0)).toBe(1);
        expect(originalGroupTarget(1, 1, () => 0.999)).toBe(13);
        expect(originalGroupTarget(5, 1, () => 0.999)).toBe(17);
        expect(originalGroupTarget(1, 5, () => 0)).toBe(1);
    });

    test("new source monsters use original dice and are accessible through depth selection", () => {
        const large = new Monster(2, 2, MonsterType.LargeKobold, 5);
        expect(large.originalMode).toBe(true);
        expect(large.maxHealth).toBeGreaterThanOrEqual(13);
        expect(large.maxHealth).toBeLessThanOrEqual(117);
        expect(large.originalArmorClass).toBe(32);
        const legal = new Set(Object.keys(MONSTER_DEFINITIONS).map(Number));
        for (let depth = 1; depth <= 5; depth++) {
            for (let i = 0; i < 100; i++) {
                const selected = rollMonsterType(depth, () => (i + 0.1) / 101);
                expect(legal.has(selected)).toBe(true);
            }
        }
    });
});
