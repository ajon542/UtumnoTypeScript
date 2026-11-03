import { CHEST_REWARD_RULES, rollChestGold, rollChestEquipment } from "../src/data/ChestRewardConfig";
import { MONSTER_PLACEMENT_RULES } from "../src/data/MonsterPlacementConfig";
import { CHEST_MIN_GOLD, CHEST_MAX_GOLD, CHEST_GOLD_PER_DEPTH, CHEST_EQUIPMENT_CHANCE } from "../src/core/GameConfig";

describe("chest rewards and monster placement rules", () => {
    it("retains the legacy reward constants", () => {
        expect(CHEST_REWARD_RULES).toEqual({
            minGold: CHEST_MIN_GOLD, maxGold: CHEST_MAX_GOLD,
            goldPerDepth: CHEST_GOLD_PER_DEPTH, equipmentChance: CHEST_EQUIPMENT_CHANCE
        });
        expect(MONSTER_PLACEMENT_RULES.maxAttempts).toBe(20);
    });
    it.each([0, 1, 10, 30])("rolls gold bounds at depth %i using exactly one draw", depth => {
        const low = jest.fn(() => 0);
        expect(rollChestGold(depth, low)).toBe(CHEST_MIN_GOLD + depth * CHEST_GOLD_PER_DEPTH);
        expect(low).toHaveBeenCalledTimes(1);
        const high = jest.fn(() => 0.999999);
        expect(rollChestGold(depth, high)).toBe(CHEST_MAX_GOLD + depth * CHEST_GOLD_PER_DEPTH);
        expect(high).toHaveBeenCalledTimes(1);
    });
    it("retains strict less-than equipment chance and one draw", () => {
        const below = jest.fn(() => CHEST_EQUIPMENT_CHANCE - 0.0001);
        expect(rollChestEquipment(below)).toBe(true);
        expect(below).toHaveBeenCalledTimes(1);
        const at = jest.fn(() => CHEST_EQUIPMENT_CHANCE);
        expect(rollChestEquipment(at)).toBe(false);
        expect(at).toHaveBeenCalledTimes(1);
    });
});
