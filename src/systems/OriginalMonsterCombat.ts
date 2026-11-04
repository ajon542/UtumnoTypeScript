import { Monster, rollDice } from "../entities/Monster";
import { Player } from "../entities/Player";
import { MONSTER_DEFINITIONS } from "../data/MonsterConfig";
import { originalHurtDamage, originalMonsterAttackQuality, rollOriginalHit } from "./OriginalCombatRules";

/** AngbandPlus melee1.cpp hit checks and HURT armour mitigation.
 * Status durations and secondary effects remain adaptations.
 */
export function applyOriginalMonsterBlows(monster: Monster, player: Player): void {
    const definition = MONSTER_DEFINITIONS[monster.type];
    const level = definition.originalDepth ?? 1;
    for (const blow of monster.originalBlows ?? []) {
        if (player.isDead) break;
        const quality = originalMonsterAttackQuality(blow.effect, level);
        const ac = player.defensePower;
        // The reference bypasses test_hit for effect=0; this roster uses named effects.
        const hit = rollOriginalHit(quality, ac);
        if (!hit) {
            console.log(`[BALANCE][PLAYER][MISS] ${monster.type} | ${blow.method}/${blow.effect} | Quality ${quality} | AC ${ac}`);
            continue;
        }
        const raw = rollDice(blow.dice);
        const damage = blow.effect === "HURT" ? originalHurtDamage(raw, ac) : raw;
        console.log(`[BALANCE][PLAYER][HIT] ${monster.type} | ${blow.method}/${blow.effect} | Quality ${quality} | AC ${ac} | Raw ${raw} | Damage ${damage}`);
        if (damage > 0) player.takeDamage(damage, true);
        if (blow.effect === "POISON" || blow.effect === "PARALYZE") {
            player.applyMonsterStatus(blow.effect);
        }
    }
}
