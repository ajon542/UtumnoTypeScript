import { Monster, MonsterType } from "../src/entities/Monster";
import { Player } from "../src/entities/Player";
import { applyOriginalMonsterBlows } from "../src/systems/OriginalMonsterCombat";
import { setOriginalMonsterMode } from "../src/data/OriginalMonsterMode";

describe("M2.35 original monster effects", () => {
  beforeEach(() => setOriginalMonsterMode(true));
  afterEach(() => { setOriginalMonsterMode(false); jest.restoreAllMocks(); });
  test("grey mold retains two original melee blows", () => {
    const monster = new Monster(1, 1, MonsterType.GreyMold, 1);
    expect(monster.originalBlows?.map(b => b.method)).toEqual(["HIT", "HIT"]);
  });
  test("floating eye paralyzes without dealing direct damage", () => {
    jest.spyOn(Math, "random").mockReturnValue(0);
    const player = new Player(0, 0);
    const monster = new Monster(1, 0, MonsterType.FloatingEye, 1);
    applyOriginalMonsterBlows(monster, player);
    expect(player.health).toBe(player.maxHealth);
    expect(player.isParalyzed).toBe(true);
    player.updateRegeneration(100);
    expect(player.paralysisRemainingMs).toBe(1100);
    for (let i=0; i<11; i++) player.updateRegeneration(100);
    expect(player.isParalyzed).toBe(false);
  });
  test("poison ticks over time and expires", () => {
    const player = new Player(0, 0);
    player.applyMonsterStatus("POISON");
    for(let i=0; i<60; i++) player.updateRegeneration(100);
    expect(player.poisonRemainingMs).toBe(0);
    expect(player.health).toBe(player.maxHealth - 6);
  });
  test("giant white rat has a poisonous bite", () => {
    const monster = new Monster(1, 0, MonsterType.GiantWhiteRat, 4);
    expect(monster.originalBlows).toEqual([{method:"BITE",effect:"POISON",dice:[1,3]}]);
  });
});
