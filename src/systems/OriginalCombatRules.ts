/** Shared real-time combat adaptations for original-mode monsters and equipment.
 * These are NOT a verbatim implementation of Utumno's original attack tables.
 * Keeping them together prevents browser, simulator and equipment evaluation drift.
 */
export function clampChance(value: number): number {
    return Math.max(0.10, Math.min(0.95, value));
}

/** AngbandPlus 6f7afcf: tables.cpp (Human + Warrior), xtra1.cpp and cmd1.cpp:test_hit.
 * Level-1 skill = 70 + floor(45 / 10) = 74. Bonuses count three points each.
 * This models the base Human Warrior skill; stat-dependent to-hit modifiers
 * are not represented by the current player model and are a separate fidelity task.
 */
export function warriorMeleeSkill(level: number): number {
    return 70 + Math.floor(45 * Math.max(1, Math.floor(level)) / 10);
}

export function meleeAttackQuality(level: number, weaponToHit: number, armorToHit: number): number {
    return warriorMeleeSkill(level) + 3 * (weaponToHit + armorToHit);
}

/** Exact discrete probability of cmd1.cpp:test_hit for a visible target.
 * First percentile roll auto-hits on 0..4 and auto-misses on 5..9.
 * Remaining 90% rolls compare rand_int(chance) against floor(AC*3/4).
 */
export function playerHitChance(level: number, weaponToHit: number, armorToHit: number, monsterAC: number, visible = true): number {
    let chance = meleeAttackQuality(level, weaponToHit, armorToHit);
    if (chance <= 0) return 0.05;
    if (!visible) chance = Math.floor((chance + 1) / 2);
    const threshold = Math.floor(Math.max(0, monsterAC) * 3 / 4);
    const successful = Math.max(0, chance - threshold);
    return 0.05 + 0.90 * successful / chance;
}

/** Execute the two independent rolls of the original test_hit, not a
 * single probability roll. This also preserves deterministic RNG sequencing.
 */
export function rollPlayerHit(level: number, weaponToHit: number, armorToHit: number, monsterAC: number, visible = true, random: () => number = Math.random): boolean {
    const percentile = Math.floor(random() * 100);
    if (percentile < 10) return percentile < 5;
    let chance = meleeAttackQuality(level, weaponToHit, armorToHit);
    if (chance <= 0) return false;
    if (!visible) chance = Math.floor((chance + 1) / 2);
    return Math.floor(random() * chance) >= Math.floor(monsterAC * 3 / 4);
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
