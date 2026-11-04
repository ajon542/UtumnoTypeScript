/** AngbandPlus 6f7afcf src/tables.cpp player_exp, absolute total XP thresholds. */
export const ORIGINAL_PLAYER_EXP_THRESHOLDS = [
    10,25,45,70,100,140,200,280,380,500,650,850,1100,1400,1800,2300,
    2900,3600,4400,5400,6800,8400,10200,12500,17500,25000,35000,50000,
    75000,100000,150000,200000,275000,350000,450000,550000,700000,850000,
    1000000,1250000,1500000,1800000,2100000,2400000,3000000,3500000,
    4000000,4500000,5500000,7500000
] as const;
/** Human r_exp 100 + Warrior c_exp 0, from reference tables.cpp. */
export const HUMAN_WARRIOR_EXP_FACTOR = 100;
export const ORIGINAL_XP_FRACTION_SCALE = 65536;
export function originalXpThreshold(level: number): number {
    if (!Number.isInteger(level) || level < 1 || level > ORIGINAL_PLAYER_EXP_THRESHOLDS.length) throw new RangeError('Invalid player level');
    return Math.floor(ORIGINAL_PLAYER_EXP_THRESHOLDS[level - 1] * HUMAN_WARRIOR_EXP_FACTOR / 100);
}
