import { Item, ItemType } from "../src/items/Item";
import { ORIGINAL_WEAPON_KINDS } from "../src/data/OriginalEquipment";
import { warriorAttackIntervalMs, warriorBlowsPerRound } from "../src/systems/OriginalWarriorMelee";
import { ORIGINAL_ENERGY_STEP_MS } from "../src/systems/OriginalEnergy";
import { weaponScore } from "../src/systems/EquipmentEvaluation";
import { Player } from "../src/entities/Player";
import { Monster, MonsterType } from "../src/entities/Monster";
import { PlayerCombatSystem } from "../src/systems/PlayerCombatSystem";
import { GroundItemSystem } from "../src/systems/GroundItemSystem";
import { setOriginalMonsterMode } from "../src/data/OriginalMonsterMode";

function weapon(name: string): Item {
    const kind = ORIGINAL_WEAPON_KINDS.find(k => k.name === name)!;
    return new Item(name, ItemType.Weapon, { originalKindId: kind.sourceId, attackIntervalMs: 9999,
        damage: { count: kind.dice[0], sides: kind.dice[1], bonus: kind.toDamage } });
}

const normalActionMs = ORIGINAL_ENERGY_STEP_MS * 10;

describe("M2.39.34 Warrior combat timing", () => {
    afterEach(() => { setOriginalMonsterMode(false); jest.restoreAllMocks(); });
    test("source-derived Warrior table uses actual weapon weight and temporary STR/DEX baseline", () => {
        expect(warriorBlowsPerRound(undefined)).toBe(1);
        expect(warriorBlowsPerRound(weapon("Smallsword"))).toBe(2);
        expect(warriorBlowsPerRound(weapon("Spear"))).toBe(2);
        expect(warriorBlowsPerRound(weapon("Bastard Sword"))).toBe(1);
        expect(warriorAttackIntervalMs(undefined)).toBe(normalActionMs);
        expect(warriorAttackIntervalMs(weapon("Smallsword"))).toBe(normalActionMs / 2);
        expect(warriorAttackIntervalMs(weapon("Spear"))).toBe(normalActionMs / 2);
    });
    test("original melee cooldown reflects blows; legacy remains 500ms", () => {
        const player = new Player(0, 0);
        player.equippedWeapon = weapon("Smallsword");
        const monster = new Monster(1, 0, MonsterType.LargeBrownSnake, 1);
        const combat = new PlayerCombatSystem({ drop: jest.fn() } as unknown as GroundItemSystem);
        const animation = jest.fn();
        jest.spyOn(Math, "random").mockReturnValue(0.07); // forced original test_hit miss
        setOriginalMonsterMode(true);
        combat.attack(player, monster, 1, animation);
        combat.update(normalActionMs / 2 - 1);
        combat.attack(player, monster, 1, animation);
        expect(animation).toHaveBeenCalledTimes(1);
        combat.update(1);
        combat.attack(player, monster, 1, animation);
        expect(animation).toHaveBeenCalledTimes(2);
        setOriginalMonsterMode(false);
        const legacy = new PlayerCombatSystem({ drop: jest.fn() } as unknown as GroundItemSystem);
        legacy.attack(player, monster, 1, animation);
        legacy.update(250);
        legacy.attack(player, monster, 1, animation);
        expect(animation).toHaveBeenCalledTimes(3);
    });
    test("equipment comparison scores source equipment using the same melee timing", () => {
        const sword = weapon("Smallsword");
        expect(weaponScore(sword, true)).toBeGreaterThan(0);
        const expected = (4.5 * 0.95 * 1000) / warriorAttackIntervalMs(sword);
        expect(weaponScore(sword, true)).toBeCloseTo(expected, 2);
    });
});
