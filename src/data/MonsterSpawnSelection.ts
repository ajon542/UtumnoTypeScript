import { isOriginalMonsterMode } from "./OriginalMonsterMode";
import { MonsterType } from "../entities/Monster";
import { MONSTER_DEFINITIONS } from "./MonsterConfig";

/** Preserve the shallow-floor zero-draw path and legacy cumulative thresholds. */
export function rollMonsterType(depth: number, random: () => number = Math.random): MonsterType {
    if (isOriginalMonsterMode()) {
        // Original r_info rarity and depth guide selection. Unlike M2.34's
        // uniform last-three-level pool, weaker monsters remain possible deeper.
        // This is a documented real-time approximation, not Angband's allocation table.
        const candidates = Object.keys(MONSTER_DEFINITIONS).map(Number).filter(type => {
            const def = MONSTER_DEFINITIONS[type as MonsterType];
            return Number.isInteger(type) && def.originalDepth !== undefined && def.originalDepth <= depth;
        }) as MonsterType[];
        if (candidates.length === 0) return MonsterType.GiantWhiteMouse;
        const weights = candidates.map(type => {
            const def = MONSTER_DEFINITIONS[type];
            const distance = Math.max(0, depth - def.originalDepth!);
            // Suppress shallow creatures gradually, never abruptly remove them.
            return 1 / (Math.max(1, def.originalRarity ?? 1) * (1 + distance * distance / 16));
        });
        const total = weights.reduce((sum, weight) => sum + weight, 0);
        let ticket = Math.min(1 - Number.EPSILON, Math.max(0, random())) * total;
        for (let i = 0; i < candidates.length; i++) {
            ticket -= weights[i];
            if (ticket < 0) return candidates[i];
        }
        return candidates[candidates.length - 1];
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
