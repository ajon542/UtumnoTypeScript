import { originalHurtDamage, originalMonsterAttackQuality, rollOriginalHit } from "../src/systems/OriginalCombatRules";
import { Player } from "../src/entities/Player";
import { Monster, MonsterType } from "../src/entities/Monster";
import { applyOriginalMonsterBlows } from "../src/systems/OriginalMonsterCombat";
import { setOriginalMonsterMode } from "../src/data/OriginalMonsterMode";

describe("M2.39.25 original monster fidelity guardrails", () => {
    beforeEach(() => setOriginalMonsterMode(true));
    afterEach(() => { setOriginalMonsterMode(false); jest.restoreAllMocks(); });

    test("low-power gaze and high-power physical blows have different accuracy", () => {
        expect(originalMonsterAttackQuality("PARALYZE", 1)).toBe(5);
        expect(originalMonsterAttackQuality("HURT", 1)).toBe(63);
        // Non-automatic percentile, then a deterministic quality roll.
        const midRoll = [0.50, 0.50];
        expect(rollOriginalHit(5, 4, () => midRoll.shift()!)).toBe(false);
        const physicalRoll = [0.50, 0.50];
        expect(rollOriginalHit(63, 4, () => physicalRoll.shift()!)).toBe(true);
    });

    test("HURT armour reduction uses original integer division", () => {
        expect(originalHurtDamage(6, 4)).toBe(6);
        expect(originalHurtDamage(6, 50)).toBe(5);
        expect(originalHurtDamage(6, 150)).toBe(3);
    });

    test("floating eye is immobile and its successful gaze does no direct damage", () => {
        const player = new Player(0, 0);
        const eye = new Monster(1, 0, MonsterType.FloatingEye, 1);
        expect(eye.immobile).toBe(true);
        jest.spyOn(Math, "random").mockReturnValue(0);
        const before = player.health;
        applyOriginalMonsterBlows(eye, player);
        expect(player.health).toBe(before);
        expect(player.paralysisRemainingMs).toBe(1200);
    });

    test("repeated gaze cannot refresh paralysis and recovery allows escape", () => {
        const player = new Player(0, 0);
        const eye = new Monster(1, 0, MonsterType.FloatingEye, 1);
        jest.spyOn(Math, "random").mockReturnValue(0);
        const log = jest.spyOn(console, "log").mockImplementation(() => {});
        applyOriginalMonsterBlows(eye, player);
        player.updateMonsterStatuses(700);
        expect(player.paralysisRemainingMs).toBe(500);
        applyOriginalMonsterBlows(eye, player);
        expect(player.paralysisRemainingMs).toBe(500);
        expect(log.mock.calls.some(args => String(args[0]).includes("[STATUS][RESIST] PARALYZE"))).toBe(true);
        player.updateMonsterStatuses(500);
        expect(player.isParalyzed).toBe(false);
        expect(player.paralysisRecoveryMs).toBe(1500);
        applyOriginalMonsterBlows(eye, player);
        expect(player.isParalyzed).toBe(false);
        player.updateMonsterStatuses(1500);
        applyOriginalMonsterBlows(eye, player);
        expect(player.isParalyzed).toBe(true);
    });

    test("monster melee cannot hit across a gap", () => {
        const player = new Player(0, 0);
        const kobold = new Monster(2, 0, MonsterType.Kobold, 1);
        const hp = player.health;
        const warn = jest.spyOn(console, "warn").mockImplementation(() => {});
        applyOriginalMonsterBlows(kobold, player);
        expect(player.health).toBe(hp);
        expect(warn).toHaveBeenCalled();
    });
});
