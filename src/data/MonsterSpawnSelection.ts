import { isOriginalMonsterMode } from "./OriginalMonsterMode";
import { MonsterType } from "../entities/Monster";
import { MONSTER_DEFINITIONS } from "./MonsterConfig";

/**
 * AngbandPlus monster.cpp:get_mon_num adapted to the imported real-time roster.
 * The original selects uniformly from eligible race entries, rejects by rarity,
 * and occasionally re-rolls to prefer a higher native-depth race. It also makes
 * two independent 1/NASTY_MON deeper-level boosts (consts.h: NASTY_MON=50).
 *
 * This keeps the game's existing imported roster; no unimplemented races are
 * fabricated. At depth 1 all ten imported races have rarity 1 and native depth
 * 1, so this cannot make Large Brown Snakes rarer than Kobolds.
 */
function originalMonsterSelection(depth: number, random: () => number, available: (type: MonsterType) => boolean): MonsterType {
    let allocationDepth = Math.max(0, Math.floor(depth));
    if (allocationDepth > 0) {
        for (let i = 0; i < 2; i++) {
            if (random() < 1 / 50) allocationDepth += Math.min(5, Math.floor(allocationDepth / 4) + 2);
        }
    }
    allocationDepth = Math.min(127, allocationDepth);
    const eligible = Object.keys(MONSTER_DEFINITIONS)
        .map(Number)
        .filter(type => Number.isInteger(type) && MONSTER_DEFINITIONS[type as MonsterType].originalDepth !== undefined &&
            MONSTER_DEFINITIONS[type as MonsterType].originalDepth! > 0 &&
            MONSTER_DEFINITIONS[type as MonsterType].originalDepth! <= allocationDepth && available(type as MonsterType)) as MonsterType[];
    if (!eligible.length) return MonsterType.GiantWhiteMouse;

    const draw = (): MonsterType => eligible[Math.min(eligible.length - 1, Math.floor(Math.max(0, random()) * eligible.length))];
    for (let attempt = 0; attempt < 10000; attempt++) {
        const percentile = Math.floor(random() * 100);
        let selected = draw();
        const chooseDeeper = () => {
            const other = draw();
            if ((MONSTER_DEFINITIONS[other].originalDepth ?? 0) > (MONSTER_DEFINITIONS[selected].originalDepth ?? 0)) selected = other;
        };
        // monster.cpp:get_mon_num: 10% pick best of three; next 50% best of two.
        if (percentile < 10) chooseDeeper();
        if (percentile < 60) chooseDeeper();
        const rarity = Math.max(1, MONSTER_DEFINITIONS[selected].originalRarity ?? 1);
        if (Math.floor(random() * rarity) === 0) return selected;
    }
    // Only reachable if all eligible candidates are rejected repeatedly.
    return eligible[0];
}

/** Preserve shallow-floor zero-draw path and the default-mode legacy thresholds. */
export function rollMonsterType(depth: number, random: () => number = Math.random, available: (type: MonsterType) => boolean = () => true): MonsterType {
    if (isOriginalMonsterMode()) return originalMonsterSelection(depth, random, available);
    if (depth < MONSTER_DEFINITIONS[MonsterType.Goblin].spawn.minDepth) return MonsterType.Rat;
    const roll = random();
    const orc = MONSTER_DEFINITIONS[MonsterType.Orc].spawn;
    const goblin = MONSTER_DEFINITIONS[MonsterType.Goblin].spawn;
    if (depth >= orc.minDepth && roll < orc.chance) return MonsterType.Orc;
    if (roll < orc.chance + goblin.chance) return MonsterType.Goblin;
    return MonsterType.Rat;
}
