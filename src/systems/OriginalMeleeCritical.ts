/** AngbandPlus 6f7afcf src/cmd1.cpp:critical_norm (Warrior, non-sneak attack).
 * Weight is the original object weight in tenths of a pound.
 * The original C++ randint(n) is inclusive [1,n]; integer truncation applies
 * to the final 7/2 damage multiplier.
 */
export type OriginalCriticalTier = "none" | "good" | "great" | "superb" | "great-star" | "superb-star";
export interface OriginalMeleeCriticalResult { damage: number; tier: OriginalCriticalTier; }

export function originalMeleeCritical(
    baseDamage: number, weaponWeight: number, totalToHit: number, level: number,
    random: () => number = Math.random
): OriginalMeleeCriticalResult {
    const weight = Math.max(0, Math.floor(weaponWeight));
    const power = weight + Math.floor(totalToHit) * 5 + Math.floor(level) * 3;
    // The source always calls randint(5000), even if the blow is noncritical.
    const threshold = 1 + Math.floor(random() * 5000);
    if (threshold > power) return { damage: baseDamage, tier: "none" };
    const severity = weight + 1 + Math.floor(random() * 650);
    if (severity < 400) return { damage: 2 * baseDamage + 5, tier: "good" };
    if (severity < 700) return { damage: 2 * baseDamage + 10, tier: "great" };
    if (severity < 900) return { damage: 3 * baseDamage + 15, tier: "superb" };
    if (severity < 1300) return { damage: 3 * baseDamage + 20, tier: "great-star" };
    return { damage: Math.floor(7 * baseDamage / 2) + 25, tier: "superb-star" };
}
