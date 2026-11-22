import { Monster } from "../entities/Monster";
import { Player } from "../entities/Player";
import { MONSTER_DEFINITIONS } from "../data/MonsterConfig";
import { VisibilityState } from "../dungeon/Tile";

/** An invisible monster may occupy a visible tile without being visible to
 * a Warrior who lacks See Invisible. The effect applies to hit rolls too. */
export function originalMonsterDetected(monster: Monster, player?: Player): boolean {
    return !monster.originalMode ||
        !MONSTER_DEFINITIONS[monster.type].originalFlags?.includes("INVISIBLE") ||
        Boolean(player?.statusDefenses.seeInvisible);
}

export function originalMonsterRendered(monster: Monster, tileVisibility: VisibilityState | undefined, player?: Player): boolean {
    return tileVisibility === VisibilityState.Visible && originalMonsterDetected(monster, player);
}
