/** AngbandPlus monster.cpp:place_monster_group, GROUP_MAX = 32.
 * The rolled size includes the initially placed monster. */
export function originalGroupTarget(
    dungeonDepth: number,
    nativeDepth: number,
    random: () => number = Math.random
): number {
    const roll = (sides: number): number => 1 + Math.floor(Math.max(0, Math.min(0.999999999, random())) * sides);
    let total = roll(13);
    if (nativeDepth > dungeonDepth) total -= roll(nativeDepth - dungeonDepth);
    else if (nativeDepth < dungeonDepth) total += roll(dungeonDepth - nativeDepth);
    return Math.max(1, Math.min(32, total));
}
