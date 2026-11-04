import { isMeleeAdjacent, chebyshevDistance } from "./MeleeRange";
import { Monster, rollDice } from "../entities/Monster";
import { Player } from "../entities/Player";
import { MonsterType } from "../data/MonsterConfig";
import { MONSTER_DEFINITIONS } from "../data/MonsterConfig";
import { originalHurtDamage, originalMonsterAttackQuality, rollOriginalHit } from "./OriginalCombatRules";

/** AngbandPlus melee1.cpp hit checks and HURT armour mitigation.
 * Status durations and secondary effects remain adaptations.
 */
export function applyOriginalMonsterBlows(monster: Monster, player: Player): void {
    // Final guard at the damage boundary, independent of AI decision-making.
    if (!isMeleeAdjacent(monster, player)) {
        console.warn(`[UTUMNO][BALANCE][PLAYER][OUT_OF_RANGE] ${MonsterType[monster.type]} | Monster (${monster.x},${monster.y}) | Player (${player.x},${player.y}) | Distance ${chebyshevDistance(monster, player)}`);
        return;
    }
    const location = `Monster (${monster.x},${monster.y}) | Player (${player.x},${player.y}) | Distance ${chebyshevDistance(monster, player)}`;
    const definition = MONSTER_DEFINITIONS[monster.type];
    const level = definition.originalDepth ?? 1;
    for (const blow of monster.originalBlows ?? []) {
        if (player.isDead) break;
        const quality = originalMonsterAttackQuality(blow.effect, level);
        const ac = player.defensePower;
        // The reference bypasses test_hit for effect=0; this roster uses named effects.
        const hit = rollOriginalHit(quality, ac);
        if (!hit) {
            console.log(`[UTUMNO][BALANCE][PLAYER][MISS] ${MonsterType[monster.type]} | ${blow.method}/${blow.effect} | Quality ${quality} | AC ${ac} | ${location}`);
            continue;
        }
        const raw = rollDice(blow.dice);
        const damage = blow.effect === "HURT" ? originalHurtDamage(raw, ac) : raw;
        console.log(`[UTUMNO][BALANCE][PLAYER][HIT] ${MonsterType[monster.type]} | ${blow.method}/${blow.effect} | Quality ${quality} | AC ${ac} | ${location} | Raw ${raw} | Damage ${damage}`);
        if (damage > 0) player.takeDamage(damage, true);
        if (blow.effect === "POISON" || blow.effect === "PARALYZE") {
            player.applyMonsterStatus(blow.effect);
        }
    }
}
