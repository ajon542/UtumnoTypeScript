/** AngbandPlus monster.cpp and melee2.cpp sensory and sleep rules. */
export const ORIGINAL_MAX_SIGHT = 10;
/** Human race STL 0 + Warrior class STL 1 + source xtra1.cpp baseline 1.
 * Item stealth modifiers and alternate classes are not yet implemented. */
export const ORIGINAL_HUMAN_WARRIOR_STEALTH = 2;

/** monster.cpp CMonster::update(), not Chebyshev melee adjacency. */
export function originalMonsterDistance(mx: number, my: number, px: number, py: number): number {
    const dx = Math.abs(px - mx);
    const dy = Math.abs(py - my);
    return Math.max(dx, dy) + Math.floor(Math.min(dx, dy) / 2);
}

/** melee2.cpp process_monsters(): racial aaf ignores line of sight;
 * outside aaf, only nearby monsters with LOS are processed. */
export function originalMonsterSensesPlayer(distance: number, aaf: number, hasLineOfSight: boolean): boolean {
    return distance < 100 && (distance <= aaf || (distance <= ORIGINAL_MAX_SIGHT && hasLineOfSight));
}

/** monster.cpp place_monster_one() when PM_FORCE_SLEEP is set.
 * randint(n) returns 1..n, unlike rand_int(n) which returns 0..n-1. */
export function originalStartingSleep(sleep: number, random: () => number = Math.random): number {
    if (sleep <= 0) return 0;
    return (2 * sleep) + 1 + Math.floor(random() * sleep * 10);
}

/** melee2.cpp process_monster(): noise = 1 << (30 - stealth).
 * A noticed sleeper reduces its sleep counter by 100 / distance (integer),
 * or by 1 at distances >= 50. There is no arbitrary memory timer. */
export function originalSleepAfterAction(
    remaining: number, distance: number,
    stealth = ORIGINAL_HUMAN_WARRIOR_STEALTH,
    random: () => number = Math.random,
    aggravate = false
): number {
    if (remaining <= 0) return 0;
    const notice = aggravate ? 0 : Math.floor(random() * 1024);
    const noise = 2 ** (30 - Math.max(0, Math.min(30, stealth)));
    if (notice ** 3 > noise) return remaining;
    const reduction = aggravate ? remaining : distance < 50 ? Math.floor(100 / Math.max(1, distance)) : 1;
    return Math.max(0, remaining - reduction);
}
