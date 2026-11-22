import { ORIGINAL_DEX_TO_HIT, ORIGINAL_STR_TO_HIT, meleeAttackQuality, playerHitChance, rollPlayerHit, warriorStatToHitBonus } from "../src/systems/OriginalCombatRules";
import { WARRIOR_STARTING_DEX_INDEX, WARRIOR_STARTING_STR_INDEX } from "../src/systems/WarriorStartingAttributes";
import { CombatSystem } from "../src/systems/CombatSystem";
import { Player } from "../src/entities/Player";
import { Monster, MonsterType } from "../src/entities/Monster";
import { setOriginalMonsterMode } from "../src/data/OriginalMonsterMode";

describe("M2.39.36 original source-derived Warrior melee accuracy", () => {
    afterEach(() => { setOriginalMonsterMode(false); jest.restoreAllMocks(); });
    test("source table boundaries and fixed starting Warrior indices", () => {
        expect(ORIGINAL_STR_TO_HIT).toHaveLength(38);
        expect(ORIGINAL_DEX_TO_HIT).toHaveLength(38);
        expect(warriorStatToHitBonus(0, 0)).toBe(-9);
        expect(warriorStatToHitBonus(15, 14)).toBe(4);
        expect(warriorStatToHitBonus(WARRIOR_STARTING_STR_INDEX, WARRIOR_STARTING_DEX_INDEX)).toBe(4);
        expect(warriorStatToHitBonus(37, 37)).toBe(35);
    });
    test("actual combat quality and diagnostic probability share exactly the same bonus", () => {
        const quality = meleeAttackQuality(1, 0, -2, 4);
        expect(quality).toBe(80); // base skill 74 + 3*(+4 STR/DEX - 2 chainmail)
        expect(playerHitChance(1, 0, -2, 40, true, 4)).toBeCloseTo(0.05 + 0.9 * (80 - 30) / 80, 12);
        expect(playerHitChance(1, 0, -2, 40, true, 4)).toBeGreaterThan(playerHitChance(1, 0, -2, 40));
        // percentile 10, second random at threshold boundary 30/80.
        const miss = [0.10, 29 / 80];
        expect(rollPlayerHit(1, 0, -2, 40, true, () => miss.shift()!, 4)).toBe(false);
        const hit = [0.10, 30 / 80];
        expect(rollPlayerHit(1, 0, -2, 40, true, () => hit.shift()!, 4)).toBe(true);
    });
    test("the actual combat roll responds to player attributes", () => {
        setOriginalMonsterMode(true);
        const player = new Player(0, 0);
        const monster = new Monster(1, 0, MonsterType.GiantWhiteCentipede, 1);
        const combat = new CombatSystem();
        // Same rolls, different attribute bonuses. Centipede AC 10 gives a
        // defense threshold of floor(10 * 3 / 4) = 7.
        // Starting attributes: quality 86, floor(0.10 * 86) = 8 -> hit.
        // Minimum attributes: quality 47, floor(0.10 * 47) = 4 -> miss.
        const rng = jest.spyOn(Math, "random");
        rng.mockReturnValueOnce(0.10).mockReturnValueOnce(0.10);
        expect(combat.attack(player, monster)).toBe(true);
        player.strengthIndex = 0;
        player.dexterityIndex = 0;
        rng.mockReset().mockReturnValueOnce(0.10).mockReturnValueOnce(0.10);
        expect(combat.attack(player, monster)).toBe(false);
    });
});
