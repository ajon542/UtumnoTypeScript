import { WARRIOR_BASE_SPEED } from "./OriginalWarriorMelee";

/** AngbandPlus tables.cpp adj_str_wgt: indices 3..18/220+, units of 10 lb. */
export const ORIGINAL_STR_WEIGHT: readonly number[] = [
    5,6,7,8,9,10,11,12,13,14,15,16,17,18,19,20,21,22,23,24,25,26,27,28,29,
    30,30,30,30,30,30,30,30,30,30,30,30,30
];
/** xtra1.cpp weight_limit/calc_bonuses, all weights in tenths of a pound. */
export function originalEncumbrance(weight: number, strengthIndex: number, hasted = false, slowed = false) {
    const reference = ORIGINAL_STR_WEIGHT[Math.max(0, Math.min(37, Math.floor(strengthIndex)))] * 100;
    const penalty = Math.max(0, Math.floor((weight - reference / 2) / (reference / 10)));
    const speed = Math.max(0, Math.min(199, WARRIOR_BASE_SPEED + (hasted ? 10 : 0) - (slowed ? 10 : 0) - penalty));
    return { weight, reference, firstPenaltyWeight: reference * 6 / 10, penalty, speed };
}
