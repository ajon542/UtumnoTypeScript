import { Player } from "../src/entities/Player";
import { Monster, MonsterType } from "../src/entities/Monster";
import { createOriginalConsumable, originalConsumableKind } from "../src/data/OriginalConsumables";
import { ORIGINAL_OBJECT_KINDS } from "../src/data/OriginalObjectAllocation";
import { ConsumableSystem } from "../src/systems/ConsumableSystem";
import { CombatSystem } from "../src/systems/CombatSystem";
import { ORIGINAL_ENERGY_STEP_MS } from "../src/systems/OriginalEnergy";
import { characterSummary } from "../src/rendering/CharacterSummary";

const unit = 10 * ORIGINAL_ENERGY_STEP_MS;
const item = (id: number) => createOriginalConsumable(originalConsumableKind(id)!)!;
const use = (player: Player, id: number, roll = 0) => new ConsumableSystem().useOriginal(item(id), player, () => roll);

describe("M2.39.48c original combat consumables", () => {
    test.each([[257, 75, 1, 35], [258, 75, 3, 100], [217, 70, 1, 15], [218, 70, 10, 40]])(
        "kind %i has source category, depth and price", (id, tval, depth, value) => {
            const source = ORIGINAL_OBJECT_KINDS.find(k => k.id === id)!;
            expect(source.tval).toBe(tval);
            expect(source.allocations).toEqual([[depth, 1]]);
            expect(item(id).value).toBe(value);
            expect(item(id).originalKindId).toBe(id);
        });

    test("heroism heals before raising max HP, clears fear, and expires without dealing damage", () => {
        const p = new Player(0, 0);
        const base = p.maxHealth;
        p.health = Math.max(1, base - 3);
        p.fearRemainingMs = 3 * unit;
        const ac = p.defensePower;
        expect(use(p, 257).observed).toBe(true);
        expect(p.health).toBe(base);
        expect(p.maxHealth).toBe(base + 10);
        expect(p.heroismRemainingMs).toBe(26 * unit);
        expect(p.temporaryToHitBonus).toBe(12);
        expect(p.defensePower).toBe(ac);
        expect(p.isAfraid).toBe(false);
        expect(p.resistOriginalSpell("SCARE")).toBe(true);
        p.applyOriginalMeleeCondition("TERRIFY", 1, () => 0);
        p.applyOriginalSpellStatus("SCARE", 10);
        expect(p.isAfraid).toBe(false);
        p.health = base + 5;
        p.updateMonsterStatuses(26 * unit);
        expect(p.maxHealth).toBe(base);
        expect(p.health).toBe(base);
        expect(p.temporaryToHitBonus).toBe(0);
        p.applyOriginalSpellStatus("SCARE", 10);
        expect(p.isAfraid).toBe(true);
    });

    test("berserk and heroism coexist, add bonuses once each and expire independently", () => {
        const p = new Player(0, 0);
        const base = p.maxHealth, ac = p.defensePower;
        use(p, 257);
        use(p, 258, .9999);
        expect(p.berserkRemainingMs).toBe(50 * unit);
        expect(p.maxHealth).toBe(base + 40);
        expect(p.temporaryToHitBonus).toBe(36);
        expect(p.defensePower).toBe(ac - 10);
        p.health = p.maxHealth;
        expect(use(p, 258).observed).toBe(false);
        expect(p.maxHealth).toBe(base + 40);
        expect(p.berserkRemainingMs).toBe(76 * unit);
        p.updateMonsterStatuses(26 * unit);
        expect(p.maxHealth).toBe(base + 30);
        expect(p.temporaryToHitBonus).toBe(24);
        expect(p.resistsFear).toBe(true);
        p.updateMonsterStatuses(50 * unit);
        expect(p.maxHealth).toBe(base);
        expect(p.defensePower).toBe(ac);
        expect(p.temporaryToHitBonus).toBe(0);
        expect(p.resistsFear).toBe(false);
    });

    test("blessing and holy chant extend the same timer without stacking bonuses", () => {
        const p = new Player(0, 0);
        const ac = p.defensePower, hp = p.maxHealth;
        const accuracy = characterSummary(p).hitChance;
        expect(use(p, 217).observed).toBe(true);
        expect(p.blessingRemainingMs).toBe(7 * unit);
        expect(use(p, 218, .9999).observed).toBe(false);
        expect(p.blessingRemainingMs).toBe(43 * unit);
        expect(p.defensePower).toBe(ac + 5);
        expect(p.temporaryToHitBonus).toBe(10);
        expect(p.maxHealth).toBe(hp);
        expect(characterSummary(p).hitChance).toBeGreaterThan(accuracy);
        expect(characterSummary(p).effects.some(e => e.label.startsWith("Blessed"))).toBe(true);
        p.updateMonsterStatuses(43 * unit);
        expect(p.defensePower).toBe(ac);
        expect(characterSummary(p).hitChance).toBe(accuracy);
        expect(characterSummary(p).effects.length).toBe(0);
        expect(use(p, 218).observed).toBe(true);
        expect(p.blessingRemainingMs).toBe(13 * unit);
    });

    test("real melee hit roll changes while heroic, not merely the character display", () => {
        const p = new Player(0, 0);
        const m = new Monster(1, 0, MonsterType.GiantWhiteCentipede, 1);
        const combat = new CombatSystem();
        const original = Math.random;
        const attack = () => {
            const rolls = [.10, .06];
            Math.random = () => rolls.shift() ?? .99;
            try { return combat.attack(p, m); } finally { Math.random = original; }
        };
        expect(attack()).toBe(false); // 86 * .06 < 7
        use(p, 257);
        expect(attack()).toBe(true); // (86 + 36) * .06 >= 7
        p.updateMonsterStatuses(26 * unit);
        expect(attack()).toBe(false);
    });

    test("level changes keep temporary maximum HP and clearing statuses restores base without healing", () => {
        const p = new Player(0, 0);
        use(p, 257);
        use(p, 258);
        use(p, 217);
        p.gainExperience(p.experienceToNextLevel);
        expect(p.maxHealth).toBe(p.maxHealthAtLevel(p.level) + 40);
        p.debugSetLevel(5);
        expect(p.maxHealth).toBe(p.maxHealthAtLevel(5) + 40);
        p.health = 1;
        p.clearTimedStatusEffects();
        expect(p.maxHealth).toBe(p.maxHealthAtLevel(5));
        expect(p.health).toBe(1);
        expect(p.temporaryToHitBonus).toBe(0);
        expect(p.temporaryArmorBonus).toBe(0);
    });
});
