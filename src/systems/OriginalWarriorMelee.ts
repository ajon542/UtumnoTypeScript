import { ORIGINAL_ARTIFACT_BY_ID } from "../data/OriginalArtifactCatalog";
import { Item } from "../items/Item";
import { ORIGINAL_WEAPON_KINDS } from "../data/OriginalEquipment";
import { WARRIOR_STARTING_STR_INDEX, WARRIOR_STARTING_DEX_INDEX } from "./WarriorStartingAttributes";
import { energyAtSpeed, ORIGINAL_ENERGY_STEP_MS } from "./OriginalEnergy";

/** AngbandPlus src/tables.cpp: actual STR/DEX indices and blows_table. */
const STR_BLOW = [3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 20, 30, 40, 50, 60, 70, 80, 90, 100, 110, 120, 130, 140, 150, 160, 170, 180, 190, 200, 210, 220, 230, 240];
const DEX_BLOW = [0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 1, 1, 1, 1, 1, 2, 2, 2, 2, 3, 3, 4, 4, 5, 6, 7, 8, 9, 10, 11, 12, 14, 16, 18, 20, 20, 20];
const BLOWS = [[1, 1, 1, 1, 1, 1, 2, 2, 2, 2, 2, 3], [1, 1, 1, 1, 2, 2, 3, 3, 3, 4, 4, 4], [1, 1, 2, 2, 3, 3, 4, 4, 4, 5, 5, 5], [1, 2, 2, 3, 3, 4, 4, 4, 5, 5, 5, 5], [1, 2, 2, 3, 3, 4, 4, 5, 5, 5, 5, 5], [2, 2, 3, 3, 4, 4, 5, 5, 5, 5, 5, 6], [2, 2, 3, 3, 4, 4, 5, 5, 5, 5, 5, 6], [2, 3, 3, 4, 4, 4, 5, 5, 5, 5, 5, 6], [3, 3, 3, 4, 4, 4, 5, 5, 5, 5, 6, 6], [3, 3, 4, 4, 4, 4, 5, 5, 5, 5, 6, 6], [3, 3, 4, 4, 4, 4, 5, 5, 5, 6, 6, 6], [3, 3, 4, 4, 4, 4, 5, 5, 6, 6, 6, 6]];

/** Human Warrior 20-point starting allocation. Full character creation is future work.
 * Warrior class parameters: max=6, minimum weapon weight=30, multiplier=5.
 */
export const WARRIOR_BASE_STR_INDEX = WARRIOR_STARTING_STR_INDEX;
export const WARRIOR_BASE_DEX_INDEX = WARRIOR_STARTING_DEX_INDEX;
export const WARRIOR_BASE_SPEED = 110;

/** Unknown/custom weapons use one blow, rather than inventing weight. */
export function warriorBlowsPerRound(weapon: Item | undefined, strIndex = WARRIOR_BASE_STR_INDEX, dexIndex = WARRIOR_BASE_DEX_INDEX): number {
    if (!weapon) return 1;
    const kind = ORIGINAL_WEAPON_KINDS.find(k => k.sourceId === weapon.originalKindId);
    if (!kind) return 1;
    const s = STR_BLOW[Math.max(0, Math.min(STR_BLOW.length - 1, Math.floor(strIndex)))];
    const d = DEX_BLOW[Math.max(0, Math.min(DEX_BLOW.length - 1, Math.floor(dexIndex)))];
    const strengthRow = Math.min(11, Math.floor(s * 5 / Math.max(30, (weapon.originalArtifactId===undefined?undefined:ORIGINAL_ARTIFACT_BY_ID.get(weapon.originalArtifactId)?.weight)??kind.weight)));
    return Math.max(1, Math.min(6, BLOWS[strengthRow][Math.min(11, d)]));
}

/** One AngbandPlus melee call charges floor(100 / blows) energy. At normal
 * player speed 110, the same table as monsters gives 10 energy per 30 ms.
 * The real-time shared PlayerActionClock now uses this same energy cost
 * for melee, while movement and stair use consume the full 100 energy.
 */
export function warriorAttackIntervalMs(weapon: Item | undefined, speed = WARRIOR_BASE_SPEED, strIndex = WARRIOR_BASE_STR_INDEX, dexIndex = WARRIOR_BASE_DEX_INDEX): number {
    const cost = Math.floor(100 / warriorBlowsPerRound(weapon, strIndex, dexIndex));
    return ORIGINAL_ENERGY_STEP_MS * cost / energyAtSpeed(speed);
}
