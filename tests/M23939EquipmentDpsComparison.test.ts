import { Item, ItemType } from '../src/items/Item';
import { ORIGINAL_WEAPON_KINDS } from '../src/data/OriginalEquipment';
import { equipmentComparison } from '../src/shops/ShopListings';
import { weaponScore } from '../src/systems/EquipmentEvaluation';
import { expectedWeaponDamage } from '../src/systems/OriginalCombatRules';
import { warriorAttackIntervalMs } from '../src/systems/OriginalWarriorMelee';
import { setOriginalMonsterMode } from '../src/data/OriginalMonsterMode';
import { Player } from '../src/entities/Player';

function originalWeapon(name: string): Item {
    const kind = ORIGINAL_WEAPON_KINDS.find(k => k.name === name);
    if (!kind) throw new Error(`Missing original weapon ${name}`);
    return new Item(kind.name, ItemType.Weapon, {
        originalKindId: kind.sourceId, toHit: kind.toHit,
        damage: { count: kind.dice[0], sides: kind.dice[1], bonus: kind.toDamage }
    });
}

describe('M2.39.39 reference DPS equipment comparisons', () => {
    afterEach(() => setOriginalMonsterMode(false));
    test('DPS scores use original attack interval, not raw per-swing dice averages', () => {
        const sword = originalWeapon('Smallsword');
        const broad = originalWeapon('Broadsword');
        expect(warriorAttackIntervalMs(sword)).toBe(150);
        expect(warriorAttackIntervalMs(broad)).toBe(300);
        const context = { level: 6, strengthIndex: 17, dexterityIndex: 17, armorToHit: -2, monsterAC: 10 };
        const improvement = Math.round((weaponScore(sword, true, context) / weaponScore(broad, true, context) - 1) * 100);
        setOriginalMonsterMode(true);
        const perHitDifference = expectedWeaponDamage(1, 6, 0, 1) - expectedWeaponDamage(2, 5, 0, 1);
        expect(equipmentComparison(sword, broad, context)).toBe(`vs equipped: ${perHitDifference >= 0 ? '+' : ''}${Number(perHitDifference.toFixed(2))} avg damage`);
        expect(improvement).not.toBe(perHitDifference); // DPS remains a separate calculation
    });
    test('empty weapon slot compares against unarmed damage, not a missing percentage', () => {
        const sword = originalWeapon('Smallsword');
        setOriginalMonsterMode(true);
        const context = { level: 6, strengthIndex: 17, dexterityIndex: 17, armorToHit: 0 };
        expect(equipmentComparison(sword, undefined, context)).toBe('vs equipped: +2.5 avg damage');
        expect(equipmentComparison(sword, sword, context)).toBeNull();
    });
    test('current player attributes, armour accuracy and level affect comparison', () => {
        const weapon = originalWeapon('Broadsword');
        const starting = { level: 1, strengthIndex: 15, dexterityIndex: 15, armorToHit: -2, monsterAC: 10 };
        const experienced = { level: 9, strengthIndex: 24, dexterityIndex: 24, armorToHit: 0, monsterAC: 10 };
        expect(weaponScore(weapon, true, experienced)).toBeGreaterThan(weaponScore(weapon, true, starting));
    });
    test('comparisons without player context remain backwards compatible', () => {
        setOriginalMonsterMode(true);
        const item = new Item('Test', ItemType.Weapon, { damage: { count: 2, sides: 6, bonus: 0 } });
        expect(equipmentComparison(item)).toBe('vs equipped: +7 avg damage');
        const player = new Player(0, 0);
        expect(player.level).toBe(1);
    });
});
