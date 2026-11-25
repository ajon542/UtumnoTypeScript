import { Item, ItemType } from "../src/items/Item";
import { ORIGINAL_WEAPON_KINDS } from "../src/data/OriginalEquipment";
import { warriorAttackIntervalMs, warriorBlowsPerRound } from "../src/systems/OriginalWarriorMelee";
import { ORIGINAL_ENERGY_STEP_MS } from "../src/systems/OriginalEnergy";
import { weaponScore } from "../src/systems/EquipmentEvaluation";
import { Player } from "../src/entities/Player";
import { Monster, MonsterType } from "../src/entities/Monster";
import { PlayerCombatSystem } from "../src/systems/PlayerCombatSystem";
import { GroundItemSystem } from "../src/systems/GroundItemSystem";

function weapon(name: string): Item {
    const kind = ORIGINAL_WEAPON_KINDS.find(k => k.name === name)!;
    return new Item(name, ItemType.Weapon, { originalKindId: kind.sourceId, attackIntervalMs: 9999,
        damage: { count: kind.dice[0], sides: kind.dice[1], bonus: kind.toDamage } });
}

const normalActionMs = ORIGINAL_ENERGY_STEP_MS * 10;

describe("M2.39.34 Warrior combat timing", () => {
    afterEach(() => jest.restoreAllMocks());
    test("source-derived Warrior table uses actual weapon weight and temporary STR/DEX baseline", () => {
        expect(warriorBlowsPerRound(undefined)).toBe(1);
        expect(warriorBlowsPerRound(weapon("Smallsword"))).toBe(2);
        expect(warriorBlowsPerRound(weapon("Spear"))).toBe(2);
        expect(warriorBlowsPerRound(weapon("Bastard Sword"))).toBe(1);
        expect(warriorAttackIntervalMs(undefined)).toBe(normalActionMs);
        expect(warriorAttackIntervalMs(weapon("Smallsword"))).toBe(normalActionMs / 2);
        expect(warriorAttackIntervalMs(weapon("Spear"))).toBe(normalActionMs / 2);
    });

    test("equipment comparison scores source equipment using the same melee timing", () => {
        const sword = weapon("Smallsword");
        expect(weaponScore(sword)).toBeGreaterThan(0);
        const expected = (4.5 * 0.95 * 1000) / warriorAttackIntervalMs(sword);
        expect(weaponScore(sword)).toBeCloseTo(expected, 2);
    });
});
