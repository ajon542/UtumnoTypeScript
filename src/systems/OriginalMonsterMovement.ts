/** AngbandPlus melee2.cpp CMonster::get_moves().
 * Keypad direction priorities, where y increases downward.
 * Original mode uses local preference rather than the legacy global BFS path.
 * Terrain-specific source actions (doors, wall passing, glyphs) remain unsupported.
 * Original diagonal traversal checks the destination grid only, so it can
 * visually cut between two touching wall corners (melee2.cpp).
 */
const KEYPAD: Readonly<Record<number, readonly [number, number]>> = {
    1: [-1, 1], 2: [0, 1], 3: [1, 1], 4: [-1, 0],
    6: [1, 0], 7: [-1, -1], 8: [0, -1], 9: [1, -1]
};

export function originalMoveDirections(monsterX: number, monsterY: number, playerX: number, playerY: number, fleeing = false): readonly (readonly [number, number])[] {
    let x = monsterX - playerX;
    let y = monsterY - playerY;
    if (fleeing) { x = -x; y = -y; }
    if (x === 0 && y === 0) return [];
    const ax = Math.abs(x);
    const ay = Math.abs(y);
    let moveVal = (y < 0 ? 8 : 0) + (x > 0 ? 4 : 0);
    if (ay > (ax << 1)) moveVal += 2;
    else if (ax > (ay << 1)) moveVal += 1;
    let order: number[];
    switch (moveVal) {
        case 0: order = ay > ax ? [9,8,6,7,3] : [9,6,8,3,7]; break;
        case 1: case 9: order = y < 0 ? [6,3,9,2,8] : [6,9,3,8,2]; break;
        case 2: case 6: order = x < 0 ? [8,9,7,6,4] : [8,7,9,4,6]; break;
        case 4: order = ay > ax ? [7,8,4,9,1] : [7,4,8,1,9]; break;
        case 5: case 13: order = y < 0 ? [4,1,7,2,8] : [4,7,1,8,2]; break;
        case 8: order = ay > ax ? [3,2,6,1,9] : [3,6,2,9,1]; break;
        case 10: case 14: order = x < 0 ? [2,3,1,6,4] : [2,1,3,4,6]; break;
        case 12: order = ay > ax ? [1,2,4,3,7] : [1,4,2,7,3]; break;
        default: throw new Error(`Unexpected original movement value ${moveVal}`);
    }
    return order.map(direction => KEYPAD[direction]);
}

/** Source melee2.cpp's `ddd[rand_int(8)]`: one direction per attempt.
 * Draw lazily in the caller; successful first moves must not consume extra RNG.
 */
export function originalRandomDirection(random: () => number = Math.random): readonly [number, number] {
    const directions = [1,2,3,4,6,7,8,9];
    return KEYPAD[directions[Math.floor(random() * directions.length)]];
}

/** AngbandPlus melee2.cpp CMonster::mon_will_run().
 * Original morale checks happen only for a logical (nonrandom) movement action.
 * `monsterLevel` is the original racial level, never the dungeon depth.
 */
export function originalMonsterWillRun(info: Readonly<{
    distance: number; afraid: boolean;
    playerLevel: number; playerHealth: number; playerMaxHealth: number;
    monsterLevel: number; monsterHealth: number; monsterMaxHealth: number;
}>, random: () => number = Math.random): boolean {
    if (info.distance > 15) return false; // MAX_SIGHT (10) + 5
    if (info.afraid) return true;
    if (info.distance <= 5) return false;
    const monsterPower = info.monsterLevel + Math.floor(random() * 8) + 25;
    if (monsterPower > info.playerLevel + 4) return false;
    if (monsterPower + 4 <= info.playerLevel) return true;
    const playerPower = info.playerLevel * info.playerMaxHealth + info.playerHealth * 4;
    const monsterValue = monsterPower * info.monsterMaxHealth + info.monsterHealth * 4;
    return playerPower * info.monsterMaxHealth > monsterValue * info.playerMaxHealth;
}
