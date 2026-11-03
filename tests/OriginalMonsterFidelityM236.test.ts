import { Monster, MonsterType } from "../src/entities/Monster";
import { MONSTER_DEFINITIONS } from "../src/data/MonsterConfig";
import { rollMonsterType } from "../src/data/MonsterSpawnSelection";
import { setOriginalMonsterMode } from "../src/data/OriginalMonsterMode";

describe("M2.36 source-grounded monster generation", () => {
  beforeEach(() => setOriginalMonsterMode(true));
  afterEach(() => setOriginalMonsterMode(false));
  test("original source rarity, AC and random movement are present", () => {
    expect(MONSTER_DEFINITIONS[MonsterType.GreyMold].originalRarity).toBe(1);
    expect(MONSTER_DEFINITIONS[MonsterType.GreyMold].originalArmorClass).toBe(0);
    expect(MONSTER_DEFINITIONS[MonsterType.GiantWhiteCentipede].originalRandomMovement).toBe(50);
    expect(MONSTER_DEFINITIONS[MonsterType.WhiteIckyThing].originalRandomMovement).toBe(75);
  });
  test("depth one never spawns depth four giant white rat", () => {
    for (let i = 0; i <= 100; i++) expect(rollMonsterType(1, () => i / 100)).not.toBe(MonsterType.GiantWhiteRat);
  });
  test("same random draw yields same monster type", () => {
    expect(rollMonsterType(4, () => 0.37)).toBe(rollMonsterType(4, () => 0.37));
  });
  test("speed 100 acts less often than speed 110 over 220 ticks", () => {
    const slow = new Monster(0, 0, MonsterType.LargeBrownSnake, 1);
    const normal = new Monster(0, 0, MonsterType.GiantWhiteMouse, 1);
    let a = 0, b = 0;
    for (let i = 0; i < 220; i++) { if (slow.canAct()) a++; if (normal.canAct()) b++; }
    expect(a).toBe(100);
    expect(b).toBe(110);
  });
  test("legacy monster scheduling remains unchanged", () => {
    setOriginalMonsterMode(false);
    const rat = new Monster(0, 0, MonsterType.Rat, 1);
    expect(rat.originalMode).toBe(false);
    expect(rat.canAct()).toBe(true);
  });
});
