import { Player } from "../src/entities/Player";
import { Monster, MonsterType } from "../src/entities/Monster";
import { Item, ItemType } from "../src/items/Item";
import { CombatSystem } from "../src/systems/CombatSystem";
import { expectedWeaponDamage, ORIGINAL_STR_TO_DAMAGE, warriorStrengthDamageBonus } from "../src/systems/OriginalCombatRules";
import { equipmentComparison } from "../src/shops/ShopListings";
import { weaponScore } from "../src/systems/EquipmentEvaluation";

// Original AngbandPlus 6f7afcf: tables.cpp adj_str_td, xtra1.cpp calc_bonuses,
// cmd1.cpp py_attack. Critical hits and weapon slays are subsequent milestones.
describe("M2.39.40a original Warrior Strength damage", () => {
    afterEach(() => jest.restoreAllMocks());

    test("source Strength table returns the original modifiers", () => {
        expect(ORIGINAL_STR_TO_DAMAGE).toHaveLength(38);
        expect(warriorStrengthDamageBonus(0)).toBe(-2);
        expect(warriorStrengthDamageBonus(15)).toBe(2); // STR 18/00
        expect(warriorStrengthDamageBonus(17)).toBe(3); // STR 18/20
        expect(warriorStrengthDamageBonus(18)).toBe(3); // STR 18/30
        expect(warriorStrengthDamageBonus(22)).toBe(4); // STR 18/70
        expect(warriorStrengthDamageBonus(37)).toBe(20);
    });

    test("original melee damage includes Strength, weapon dice and item bonus exactly once", () => {
        const player = new Player(0, 0);
        const weapon = new Item("Test sword", ItemType.Weapon, { damage: { count: 2, sides: 5, bonus: 2 } });
        player.equippedWeapon = weapon;
        const monster = new Monster(1, 0, MonsterType.LargeBrownSnake, 1);
        const takeDamage = jest.spyOn(monster, "takeDamage");
        jest.spyOn(Math, "random").mockReturnValueOnce(0).mockReturnValueOnce(0).mockReturnValueOnce(0).mockReturnValue(0.99); // hit, two minimum dice, no critical
        expect(new CombatSystem().attack(player, monster)).toBe(true);
        expect(takeDamage).toHaveBeenCalledWith(7); // 2 + 2 weapon bonus + 3 STR
    });

    test("UI and evaluator use the same Strength-dependent damage baseline", () => {
        const weapon = new Item("Sword", ItemType.Weapon, { damage: { count: 1, sides: 6, bonus: 0 } });
        const context = { level: 1, strengthIndex: 18, dexterityIndex: 14, armorToHit: 0, monsterAC: 10 };
        expect(expectedWeaponDamage(1, 6, 0, warriorStrengthDamageBonus(18))).toBeCloseTo(6.5);
        expect(equipmentComparison(weapon, undefined, context)).toBe("vs equipped: +2.5 avg damage");
        expect(weaponScore(weapon, context)).toBeGreaterThan(weaponScore(weapon, { ...context, strengthIndex: 15 }));
    });
});
