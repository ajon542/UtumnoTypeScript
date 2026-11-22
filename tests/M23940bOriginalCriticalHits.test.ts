import { setOriginalMonsterMode } from "../src/data/OriginalMonsterMode";
import { Player } from "../src/entities/Player";
import { Monster, MonsterType } from "../src/entities/Monster";
import { Item, ItemType } from "../src/items/Item";
import { CombatSystem } from "../src/systems/CombatSystem";
import { originalMeleeCritical } from "../src/systems/OriginalMeleeCritical";
import { warriorAttackIntervalMs, warriorBlowsPerRound } from "../src/systems/OriginalWarriorMelee";
import { ORIGINAL_WEAPON_KINDS } from "../src/data/OriginalEquipment";

describe("M2.39.40b original melee criticals and timing", () => {
    afterEach(() => { setOriginalMonsterMode(false); jest.restoreAllMocks(); });

    test("critical chance uses original weight, to-hit and level", () => {
        expect(originalMeleeCritical(6, 150, 4, 1, () => 0.99)).toEqual({damage: 6, tier: "none"});
        // Power 150 + 20 + 3 = 173. The first randint(5000) is one.
        expect(originalMeleeCritical(6, 150, 4, 1, () => 0)).toEqual({damage: 17, tier: "good"});
        const seq = [0, 0.99];
        expect(originalMeleeCritical(6, 150, 4, 1, () => seq.shift()!)).toEqual({damage: 33, tier: "superb"});
    });

    test("critical severities preserve the original integer boundaries", () => {
        // Force critical with sufficiently large to-hit and choose exact severity.
        const severity = (target: number) => {
            const seq = [0, (target - 1) / 650];
            return originalMeleeCritical(5, 0, 1000, 1, () => seq.shift()!);
        };
        expect(severity(399)).toEqual({damage: 15, tier: "good"});
        expect(severity(400)).toEqual({damage: 20, tier: "great"});
        expect(severity(699)).toEqual({damage: 20, tier: "great"});
        // Higher severity bands require a heavier original weapon.
        const heavy = (weight: number, roll: number) => {
            const seq = [0, (roll - 1) / 650];
            return originalMeleeCritical(5, weight, 1000, 1, () => seq.shift()!);
        };
        expect(heavy(100, 600)).toEqual({damage: 30, tier: "superb"});
        expect(heavy(300, 600)).toEqual({damage: 35, tier: "great-star"});
        expect(heavy(700, 600)).toEqual({damage: 42, tier: "superb-star"});
    });

    test("weapon bonuses and Strength are applied AFTER critical amplification", () => {
        setOriginalMonsterMode(true);
        const player = new Player(0, 0);
        player.equippedWeapon = new Item("Broadsword", ItemType.Weapon, { originalKindId: 34, damage: {count: 2, sides: 5, bonus: 2} });
        const monster = new Monster(1, 0, MonsterType.Kobold, 1);
        const spy = jest.spyOn(monster, "takeDamage");
        // Auto-hit, two minimum dice, trigger critical, minimum severity.
        const random = jest.spyOn(Math, "random");
        [0, 0, 0, 0, 0].forEach(n => random.mockReturnValueOnce(n));
        new CombatSystem().attack(player, monster);
        expect(spy).toHaveBeenCalledWith(14); // (2 * 2 + 5) + 2 item + 3 STR
    });

    test("noncritical weapon damage is unchanged and unarmed remains uncritical", () => {
        setOriginalMonsterMode(true);
        const player = new Player(0, 0);
        player.equippedWeapon = new Item("Broadsword", ItemType.Weapon, { originalKindId: 34, damage: {count: 2, sides: 5, bonus: 2} });
        const monster = new Monster(1, 0, MonsterType.Kobold, 1);
        const spy = jest.spyOn(monster, "takeDamage");
        const random = jest.spyOn(Math, "random");
        [0, 0, 0, .99].forEach(n => random.mockReturnValueOnce(n));
        new CombatSystem().attack(player, monster);
        expect(spy).toHaveBeenCalledWith(7);
        player.equippedWeapon = undefined;
        random.mockReturnValue(0);
        new CombatSystem().attack(player, monster);
        expect(spy).toHaveBeenLastCalledWith(4);
    });

    test("original weapon blows follow the 300ms shared real-time action clock", () => {
        const make = (id: number) => new Item("Test", ItemType.Weapon, { originalKindId: id });
        const dagger = make(43), broad = make(34), small = make(46);
        expect(warriorBlowsPerRound(dagger)).toBe(3);
        expect(warriorBlowsPerRound(small)).toBe(2);
        expect(warriorBlowsPerRound(broad)).toBe(1);
        // 3 blows: floor(100 / 3) = 33 energy, at 30 ms per 10 energy = 99 ms.
        expect(warriorAttackIntervalMs(dagger)).toBeCloseTo(99);
        expect(warriorAttackIntervalMs(small)).toBe(150);
        expect(warriorAttackIntervalMs(broad)).toBe(300);
        expect(ORIGINAL_WEAPON_KINDS.find(k => k.sourceId === 34)?.weight).toBe(150);
    });
});
