import { isOriginalMonsterMode } from "./OriginalMonsterMode";
import { MonsterType } from "../entities/Monster";
import { MONSTER_DEFINITIONS } from "./MonsterConfig";

/** Preserve the shallow-floor zero-draw path and legacy cumulative thresholds. */
export function rollMonsterType(depth: number, random: () => number = Math.random): MonsterType {
    if (isOriginalMonsterMode()) {
        const roster = Object.keys(MONSTER_DEFINITIONS).map(Number).filter(type =>
            Number.isInteger(type) && MONSTER_DEFINITIONS[type as MonsterType].originalDepth !== undefined &&
            MONSTER_DEFINITIONS[type as MonsterType].originalDepth! <= depth &&
            MONSTER_DEFINITIONS[type as MonsterType].originalDepth! >= Math.max(1, depth - 3)
        ) as MonsterType[];
        if (roster.length) return roster[Math.floor(random() * roster.length)];
        return MonsterType.GiantWhiteMouse;
    }
    if (depth < MONSTER_DEFINITIONS[MonsterType.Goblin].spawn.minDepth) {
        return MonsterType.Rat;
    }
    const roll = random();
    const orc = MONSTER_DEFINITIONS[MonsterType.Orc].spawn;
    const goblin = MONSTER_DEFINITIONS[MonsterType.Goblin].spawn;
    if (depth >= orc.minDepth && roll < orc.chance) return MonsterType.Orc;
    if (roll < orc.chance + goblin.chance) return MonsterType.Goblin;
    return MonsterType.Rat;
}
