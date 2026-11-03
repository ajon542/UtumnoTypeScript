import { MonsterType, MONSTER_DEFINITIONS } from "../src/data/MonsterConfig";
import { setOriginalMonsterMode } from "../src/data/OriginalMonsterMode";
import { rollMonsterType } from "../src/data/MonsterSpawnSelection";
import { Monster } from "../src/entities/Monster";

afterEach(() => setOriginalMonsterMode(false));

test("original roster is opt-in and legacy selection stays unchanged", () => {
    setOriginalMonsterMode(false);
    expect(rollMonsterType(1, () => 0)).toBe(MonsterType.Rat);
    setOriginalMonsterMode(true);
    expect(rollMonsterType(1, () => 0)).toBe(MonsterType.GreyMold);
});

test("original monsters have grounded source identities and dice", () => {
    const mouse = MONSTER_DEFINITIONS[MonsterType.GiantWhiteMouse];
    expect(mouse.originalId).toBe(20);
    expect(mouse.originalDepth).toBe(1);
    expect(mouse.originalHpDice).toEqual([1,3]);
    expect(mouse.originalDamageDice).toEqual([1,2]);
});

test("source dice apply to opt-in monsters", () => {
    setOriginalMonsterMode(true);
    const mouse = new Monster(0,0,MonsterType.GiantWhiteMouse,1);
    expect(mouse.maxHealth).toBeGreaterThanOrEqual(1);
    expect(mouse.maxHealth).toBeLessThanOrEqual(3);
    expect(mouse.attackDice).toEqual([1,2]);
});

test("all original roster monsters use existing rat placeholder art", () => {
    for (const def of Object.values(MONSTER_DEFINITIONS)) {
        if (def.originalId !== undefined) expect(def.spritePath).toBe("assets/sprites/rat-down.png");
    }
});
