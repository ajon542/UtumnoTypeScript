/** Fixed, valid 20-point Human Warrior selection until character creation is implemented.
 * AngbandPlus birth.cpp stat_points; tables.cpp Human {0,...}, Warrior {+5,-2,-2,+2,+2,-1}.
 * Class/race bonuses are added using original modify_stat_value semantics.
 */
export const WARRIOR_BASE_STATS = { str: 16, int: 12, wis: 12, dex: 15, con: 15, chr: 11 } as const;
export const WARRIOR_STAT_COST: Readonly<Record<number, number>> = { 8:-4,9:-3,10:-2,11:-1,12:0,13:2,14:4,15:6,16:9,17:12 };
export const WARRIOR_STARTING_POINTS = Object.values(WARRIOR_BASE_STATS).reduce((sum, stat) => sum + WARRIOR_STAT_COST[stat], 0);
export const WARRIOR_CLASS_BONUS = {str:5,int:-2,wis:-2,dex:2,con:2,chr:-1} as const;
/** Angband-style stat representation: 18/10 is encoded as 28, 18/20 as 38. */
export function modifiedStat(base: number, bonus: number): number {
    let value = base;
    for (let i = 0; i < Math.abs(bonus); i++) {
        if (bonus > 0) value = value < 18 ? value + 1 : value + 10;
        else value = value > 18 ? value - 10 : value - 1;
    }
    return value;
}
/** Angband stat indices 3..18 -> 0..15, 18/10 -> 16. */
export function statIndex(value: number): number {
    return value <= 18 ? Math.max(0, value - 3) : Math.min(37, 15 + Math.floor((value - 18) / 10));
}
export const WARRIOR_STARTING_STR_INDEX = statIndex(modifiedStat(WARRIOR_BASE_STATS.str, WARRIOR_CLASS_BONUS.str));
export const WARRIOR_STARTING_DEX_INDEX = statIndex(modifiedStat(WARRIOR_BASE_STATS.dex, WARRIOR_CLASS_BONUS.dex));
