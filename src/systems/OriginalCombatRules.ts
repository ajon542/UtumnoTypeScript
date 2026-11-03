/** Shared real-time combat adaptations for original-mode monsters and equipment.
 * These are NOT a verbatim implementation of Utumno's original attack tables.
 * Keeping them together prevents browser, simulator and equipment evaluation drift.
 */
export function clampChance(value: number): number {
    return Math.max(0.10, Math.min(0.95, value));
}

export function playerHitChance(level: number, weaponToHit: number, armorToHit: number, monsterAC: number): number {
    return clampChance(0.70 + level * 0.012 + (weaponToHit + armorToHit) * 0.035 - monsterAC * 0.012);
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
