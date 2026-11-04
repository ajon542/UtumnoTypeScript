import { originalHurtDamage, originalMonsterAttackQuality, rollOriginalHit } from "../src/systems/OriginalCombatRules";
import { Player } from "../src/entities/Player";
import { Monster, MonsterType } from "../src/entities/Monster";
import { applyOriginalMonsterBlows } from "../src/systems/OriginalMonsterCombat";
import { setOriginalMonsterMode } from "../src/data/OriginalMonsterMode";

describe("M2.39.16 reference monster melee", () => {
    afterEach(() => { setOriginalMonsterMode(false); jest.restoreAllMocks(); });
    test("blow effect determines accuracy quality", () => {
        expect(originalMonsterAttackQuality("HURT", 1)).toBe(63);
        expect(originalMonsterAttackQuality("PARALYZE", 1)).toBe(5);
        expect(originalMonsterAttackQuality("HURT", 1, true)).toBe(13);
    });
    test("automatic hit and miss precede armour checks", () => {
        expect(rollOriginalHit(1, 100, () => 0)).toBe(true);
        expect(rollOriginalHit(100, 0, () => 0.07)).toBe(false);
        expect(rollOriginalHit(0, 0, () => 0.5)).toBe(false);
        expect(rollOriginalHit(100, 20, () => 0.5)).toBe(true);
        expect(rollOriginalHit(100, 20, () => 0.1)).toBe(false);
    });
    test("HURT mitigation uses reference integer arithmetic and AC cap", () => {
        expect(originalHurtDamage(4, 2)).toBe(4);
        expect(originalHurtDamage(10, 25)).toBe(9);
        expect(originalHurtDamage(10, 150)).toBe(4);
        expect(originalHurtDamage(10, 200)).toBe(4);
    });
    test("original HURT blow avoids legacy armour reduction", () => {
        setOriginalMonsterMode(true);
        const player = new Player(0, 0);
        const monster = new Monster(1, 0, MonsterType.GiantYellowCentipede, 1);
        jest.spyOn(Math, "random").mockReturnValue(0);
        const hp = player.health;
        applyOriginalMonsterBlows(monster, player);
        expect(player.health).toBe(hp - 2); // two 1d3 HURT blows, minimum 1 each
    });
});
