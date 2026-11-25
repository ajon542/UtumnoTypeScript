import { MonsterType, MONSTER_DEFINITIONS } from "../src/data/MonsterConfig";
import { rollMonsterType } from "../src/data/MonsterSpawnSelection";
import { Monster } from "../src/entities/Monster";

test("original monsters have grounded source identities and dice", () => {
    const mouse = MONSTER_DEFINITIONS[MonsterType.GiantWhiteMouse];
    expect(mouse.originalId).toBe(20);
    expect(mouse.originalDepth).toBe(1);
    expect(mouse.originalHpDice).toEqual([1,3]);
    expect(mouse.originalDamageDice).toEqual([1,2]);
});

test("source dice always apply to monsters", () => {
    const mouse = new Monster(0,0,MonsterType.GiantWhiteMouse,1);
    expect(mouse.maxHealth).toBeGreaterThanOrEqual(1);
    expect(mouse.maxHealth).toBeLessThanOrEqual(3);
    expect(mouse.attackDice).toEqual([1,2]);
});

test("early original roster monsters use existing rat placeholder art", () => {
    for (const def of Object.values(MONSTER_DEFINITIONS)) {
        if (def.originalId !== undefined && (def.originalDepth ?? 0) <= 5) expect(def.spritePath).toBe("assets/sprites/rat-down.png");
    }
});
