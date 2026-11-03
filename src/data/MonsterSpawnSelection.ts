import { MonsterType } from "../entities/Monster";
import { MONSTER_DEFINITIONS } from "./MonsterConfig";

/** Preserve the shallow-floor zero-draw path and legacy cumulative thresholds. */
export function rollMonsterType(depth: number, random: () => number = Math.random): MonsterType {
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
