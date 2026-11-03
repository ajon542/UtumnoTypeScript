import { expectedWeaponDamage, monsterHitChance, nonNegativeDamage, playerHitChance } from "../src/systems/OriginalCombatRules";
import { CombatSystem } from "../src/systems/CombatSystem";
import { Player } from "../src/entities/Player";
import { Monster, MonsterType } from "../src/entities/Monster";
import { Item, ItemType } from "../src/items/Item";
import { setOriginalMonsterMode } from "../src/data/OriginalMonsterMode";
import { weaponScore } from "../src/systems/EquipmentEvaluation";

describe("M2.39 original combat consistency", () => {
    afterEach(() => { setOriginalMonsterMode(false); jest.restoreAllMocks(); });
    test("hit probabilities are bounded and armour helps", () => {
        expect(playerHitChance(1, 0, 0, 20)).toBeLessThan(playerHitChance(1, 0, 0, 0));
        expect(monsterHitChance(1, 20)).toBeLessThan(monsterHitChance(1, 0));
        expect(playerHitChance(999, 100, 0, 0)).toBe(0.95);
    });
    test("poor weapons cannot heal monsters", () => {
        setOriginalMonsterMode(true);
        const player = new Player(0, 0);
        const weapon = new Item("Broken", ItemType.Weapon, { damage: { count: 1, sides: 1, bonus: -20 } });
        player.addItem(weapon); player.equipItem(weapon);
        const monster = new Monster(1, 0, MonsterType.GiantWhiteRat, 1);
        const before = monster.health;
        jest.spyOn(Math, "random").mockReturnValue(0);
        new CombatSystem().attack(player, monster);
        expect(monster.health).toBe(before);
        expect(nonNegativeDamage(-5)).toBe(0);
    });
    test("equipment scoring uses actual clamped dice outcomes", () => {
        expect(expectedWeaponDamage(1, 1, -20, 1)).toBe(0);
        const broken = new Item("Broken", ItemType.Weapon, { damage: { count: 1, sides: 1, bonus: -20 } });
        expect(weaponScore(broken, true)).toBe(0);
        expect(expectedWeaponDamage(1, 4, 0, 1)).toBeCloseTo(3.5);
    });
});
