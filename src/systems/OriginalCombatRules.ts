/** Shared real-time combat adaptations for original-mode monsters and equipment.
 * These are NOT a verbatim implementation of Utumno's original attack tables.
 * Keeping them together prevents browser, simulator and equipment evaluation drift.
 */
export function clampChance(value: number): number {
    return Math.max(0.10, Math.min(0.95, value));
}

/** AngbandPlus 6f7afcf: tables.cpp (Human + Warrior), xtra1.cpp and cmd1.cpp:test_hit.
 * Level-1 skill = 70 + floor(45 / 10) = 74. Bonuses count three points each.
 * This models the base Human Warrior skill; Strength and Dexterity to-hit
 * modifiers are incorporated separately from their original stat index tables.
 */
/** AngbandPlus tables.cpp adj_str_th and adj_dex_th, each stored +128 in C++.
 * Indices use 3..18 -> 0..15, 18/10 -> 16, etc. A bonus of zero is
 * deliberately available to old bare-skill callers and tests.
 */
export const ORIGINAL_STR_TO_HIT = [-3, -2, -1, -1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 1, 1, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 15, 15] as const;
export const ORIGINAL_DEX_TO_HIT = [-6, -4, -3, -2, -1, 0, 0, 0, 0, 0, 0, 0, 1, 2, 3, 4, 4, 5, 5, 6, 6, 7, 7, 8, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 20] as const;

/** AngbandPlus tables.cpp:adj_str_td, stored as a +128 offset in the C++ table.
 * Item enchantment to-damage bonuses remain in DiceRoll.bonus; do not add them twice.
 */
export const ORIGINAL_STR_TO_DAMAGE = [-2, -2, -1, -1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 2, 2, 2, 3, 3, 3, 3, 3, 4, 5, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 18, 20] as const;

/** AngbandPlus tables.cpp adj_dex_ta, offset by 128 in C++.
 * xtra1.cpp:calc_bonuses adds this to to_a, on top of equipment AC/to_a.
 * Keep negative modifiers (low Dexterity) rather than silently dropping them.
 */
export const ORIGINAL_DEX_TO_ARMOR = [-10, -7, -5, -3, -2, -1, 0, 0, 0, 0, 1, 1, 2, 2, 3, 4, 5, 6, 6, 7, 8, 9, 10, 11, 12, 13, 15, 17, 19, 21, 22, 23, 24, 25, 26, 28, 30, 32] as const;

export function warriorDexterityArmorBonus(dexterityIndex: number): number {
    const index = Math.max(0, Math.min(ORIGINAL_DEX_TO_ARMOR.length - 1, Math.floor(dexterityIndex)));
    return ORIGINAL_DEX_TO_ARMOR[index];
}

export function warriorStrengthDamageBonus(strengthIndex: number): number {
    const index = Math.max(0, Math.min(ORIGINAL_STR_TO_DAMAGE.length - 1, Math.floor(strengthIndex)));
    return ORIGINAL_STR_TO_DAMAGE[index];
}

export function warriorStatToHitBonus(strengthIndex: number, dexterityIndex: number): number {
    const str = Math.max(0, Math.min(ORIGINAL_STR_TO_HIT.length - 1, Math.floor(strengthIndex)));
    const dex = Math.max(0, Math.min(ORIGINAL_DEX_TO_HIT.length - 1, Math.floor(dexterityIndex)));
    return ORIGINAL_STR_TO_HIT[str] + ORIGINAL_DEX_TO_HIT[dex];
}

export function warriorMeleeSkill(level: number): number {
    return 70 + Math.floor(45 * Math.max(1, Math.floor(level)) / 10);
}

export function meleeAttackQuality(level: number, weaponToHit: number, armorToHit: number, statToHit = 0): number {
    return warriorMeleeSkill(level) + 3 * (weaponToHit + armorToHit + statToHit);
}

/** Exact discrete probability of cmd1.cpp:test_hit for a visible target.
 * First percentile roll auto-hits on 0..4 and auto-misses on 5..9.
 * Remaining 90% rolls compare rand_int(chance) against floor(AC*3/4).
 */
export function playerHitChance(level: number, weaponToHit: number, armorToHit: number, monsterAC: number, visible = true, statToHit = 0): number {
    let chance = meleeAttackQuality(level, weaponToHit, armorToHit, statToHit);
    if (chance <= 0) return 0.05;
    if (!visible) chance = Math.floor((chance + 1) / 2);
    const threshold = Math.floor(Math.max(0, monsterAC) * 3 / 4);
    const successful = Math.max(0, chance - threshold);
    return 0.05 + 0.90 * successful / chance;
}

/** Execute the two independent rolls of the original test_hit, not a
 * single probability roll. This also preserves deterministic RNG sequencing.
 */
export function rollPlayerHit(level: number, weaponToHit: number, armorToHit: number, monsterAC: number, visible = true, random: () => number = Math.random, statToHit = 0): boolean {
    const percentile = Math.floor(random() * 100);
    if (percentile < 10) return percentile < 5;
    let chance = meleeAttackQuality(level, weaponToHit, armorToHit, statToHit);
    if (chance <= 0) return false;
    if (!visible) chance = Math.floor((chance + 1) / 2);
    return Math.floor(random() * chance) >= Math.floor(monsterAC * 3 / 4);
}

/** AngbandPlus melee1.cpp monster blow power table (effect, not method). */
export const ORIGINAL_BLOW_POWER: Readonly<Record<string, number>> = {
    HURT: 60, POISON: 5, UN_BONUS: 20, UN_POWER: 15,
    EAT_GOLD: 5, EAT_ITEM: 5, EAT_FOOD: 5, EAT_LITE: 5,
    ACID: 0, ELEC: 10, FIRE: 10, COLD: 10,
    BLIND: 2, CONFUSE: 10, TERRIFY: 10, PARALYZE: 2,
    LOSE_STR: 0, LOSE_DEX: 0, LOSE_CON: 0, LOSE_INT: 0,
    LOSE_WIS: 0, LOSE_CHR: 0, LOSE_ALL: 2,
    SHATTER: 60, EXP_10: 5, EXP_20: 5, EXP_40: 5, EXP_80: 5
};

/** Reference cmd1.cpp:test_hit, shared with player attacks. */
export function rollOriginalHit(quality: number, armorClass: number, random: () => number = Math.random): boolean {
    const percentile = Math.floor(random() * 100);
    if (percentile < 10) return percentile < 5;
    if (quality <= 0) return false;
    return Math.floor(random() * quality) >= Math.floor(armorClass * 3 / 4);
}

export function originalMonsterAttackQuality(effect: string, monsterLevel: number, stunned = false): number {
    const power = ORIGINAL_BLOW_POWER[effect];
    if (power === undefined) throw new Error(`Unsupported original monster blow effect: ${effect}`);
    return power + Math.max(1, Math.floor(monsterLevel)) * 3 - (stunned ? 50 : 0);
}

/** Reference melee1.cpp:RBE_HURT only. Other blow effects do not receive this reduction. */
export function originalHurtDamage(raw: number, armorClass: number): number {
    const damage = Math.max(0, Math.floor(raw));
    const ac = Math.max(0, Math.min(150, Math.floor(armorClass)));
    return damage - Math.floor(damage * ac / 250);
}

export function monsterHitChance(depth: number, playerDefense: number): number {
    return Math.max(0.15, Math.min(0.90, 0.72 + depth * 0.012 - playerDefense * 0.008));
}

/** A hit can never heal its target; low-quality weapons may do zero damage. */
export function nonNegativeDamage(raw: number): number {
    return Number.isFinite(raw) ? Math.max(0, raw) : 0;
}

export function expectedWeaponDamage(count: number, sides: number, bonus: number, baseAttack: number): number {
    // Clamp the minimum possible result: negative bonuses can make individual rolls deal zero.
    // For common small dice, calculate the exact expected effective damage.
    if (count >= 1 && count <= 8 && sides >= 1 && sides <= 20) {
        let distribution = [1];
        for (let i = 0; i < count; i++) {
            const next = Array(distribution.length + sides).fill(0);
            for (let j = 0; j < distribution.length; j++) {
                for (let face = 1; face <= sides; face++) next[j + face] += distribution[j] / sides;
            }
            distribution = next;
        }
        return distribution.reduce((sum, probability, roll) => sum + probability * nonNegativeDamage(baseAttack + roll + bonus), 0);
    }
    return nonNegativeDamage(baseAttack + count * (sides + 1) / 2 + bonus);
}
