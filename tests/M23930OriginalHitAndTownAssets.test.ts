import { TOWN_PATH_WEAR_TEXTURES } from "../src/rendering/TownTextureManifest";
import { meleeAttackQuality, playerHitChance, rollPlayerHit } from "../src/systems/OriginalCombatRules";

describe("M2.39.30 source-derived melee and town shared texture manifest", () => {
    test("all 64 path weathering textures are present in the preload manifest", () => {
        expect(TOWN_PATH_WEAR_TEXTURES).toHaveLength(64);
        expect(new Set(TOWN_PATH_WEAR_TEXTURES).size).toBe(64);
        for (let i = 0; i < 64; i++) expect(TOWN_PATH_WEAR_TEXTURES[i]).toBe(`assets/town/path-wear-${i}.png`);
    });

    test("source cmd1.cpp:test_hit preserves five-percent automatic hits and misses", () => {
        expect(rollPlayerHit(1, 0, 0, 999, true, () => 0.00)).toBe(true);
        expect(rollPlayerHit(1, 0, 0, 0, true, () => 0.05)).toBe(false);
    });

    test("source target armour check uses truncation of three-quarters AC", () => {
        const chance = meleeAttackQuality(1, 0, 0);
        expect(chance).toBe(74);
        const ac = 30; // floor(30*3/4) = 22
        const sequence = [0.1, 21 / chance];
        expect(rollPlayerHit(1, 0, 0, ac, true, () => sequence.shift()!)).toBe(false);
        const success = [0.1, 22 / chance];
        expect(rollPlayerHit(1, 0, 0, ac, true, () => success.shift()!)).toBe(true);
    });

    test("estimated hit chance is diagnostic-only and does not call a random source", () => {
        expect(playerHitChance(1, 0, 0, 30)).toBeCloseTo(0.05 + 0.9 * (74 - 22) / 74, 12);
        expect(playerHitChance(1, 0, 0, 30, false)).toBeLessThan(playerHitChance(1, 0, 0, 30));
    });
});
