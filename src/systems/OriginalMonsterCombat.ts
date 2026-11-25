import type { CombatObserver } from "./CombatTelemetry";
import { isMeleeAdjacent, chebyshevDistance } from "./MeleeRange";
import { Monster } from "../entities/Monster";
import { Player } from "../entities/Player";
import { MonsterType, MONSTER_DEFINITIONS } from "../data/MonsterConfig";
import { originalHurtDamage, originalMonsterAttackQuality, rollOriginalHit } from "./OriginalCombatRules";

/** Implemented damage/status/theft effects for enabled early monster races.
 * EAT_ITEM/UN_BONUS remain unspawned until artifact/enchantment support exists.
 * A true return requests source-style teleport after theft.
 */
export function applyOriginalMonsterBlows(monster: Monster, player: Player, random: () => number = Math.random, observer?: CombatObserver): boolean {
    if (!isMeleeAdjacent(monster, player)) {
        console.warn(`[UTUMNO][BALANCE][PLAYER][OUT_OF_RANGE] ${MonsterType[monster.type]} | Monster (${monster.x},${monster.y}) | Player (${player.x},${player.y}) | Distance ${chebyshevDistance(monster, player)}`);
        return false;
    }
    const location = `Monster (${monster.x},${monster.y}) | Player (${player.x},${player.y}) | Distance ${chebyshevDistance(monster, player)}`;
    const definition = MONSTER_DEFINITIONS[monster.type];
    const level = definition.originalDepth ?? 1;
    let blinkAfter = false;
    for (const blow of monster.originalBlows ?? []) {
        if (player.isDead) break;
        const quality = originalMonsterAttackQuality(blow.effect, level);
        const ac = player.defensePower;
        if (!rollOriginalHit(quality, ac, random)) {
            observer?.({kind:"monster-miss", monster:monster.type, method:blow.method, effect:blow.effect, quality, ac});
            console.log(`[UTUMNO][BALANCE][PLAYER][MISS] ${MonsterType[monster.type]} | ${blow.method}/${blow.effect} | Quality ${quality} | AC ${ac} | ${location}`);
            continue;
        }
        const [count, sides] = blow.dice;
        let raw = 0;
        for (let i = 0; i < count; i++) raw += 1 + Math.floor(random() * sides);
        const damage = blow.effect === "HURT" ? originalHurtDamage(raw, ac) : raw;
        console.log(`[UTUMNO][BALANCE][PLAYER][HIT] ${MonsterType[monster.type]} | ${blow.method}/${blow.effect} | Quality ${quality} | AC ${ac} | ${location} | Raw ${raw} | Damage ${damage}`);
        const before = player.health;
        if (["ACID", "ELEC", "FIRE", "COLD"].includes(blow.effect)) {
            player.takeOriginalElementalDamage(blow.effect as "ACID"|"ELEC"|"FIRE"|"COLD", damage);
        } else if (damage > 0) {
            player.takeDamage(damage);
        }
        observer?.({kind:"monster-hit", monster:monster.type, method:blow.method, effect:blow.effect, quality, ac, raw, preResistanceDamage:damage, hpLost:before-player.health, before, after:player.health});
        if (player.isDead) break;
        switch (blow.effect) {
            case "POISON": case "PARALYZE": player.applyMonsterStatus(blow.effect); break;
            case "BLIND": case "CONFUSE": case "TERRIFY": player.applyOriginalMeleeCondition(blow.effect, level, random); break;
            case "LOSE_STR": case "LOSE_DEX": case "LOSE_CON": case "LOSE_INT": case "LOSE_WIS": case "LOSE_CHR":
                player.applyOriginalStatDrain(blow.effect.slice(5) as "STR"|"DEX"|"CON"|"INT"|"WIS"|"CHR", random); break;
            case "EAT_GOLD":
                if (player.resistsOriginalTheft(random)) {
                    // melee1.cpp: saved pouch still allows a 2/3 blink.
                    if (Math.floor(random() * 3) !== 0) blinkAfter = true;
                } else {
                    player.stealOriginalGold(random);
                    blinkAfter = true;
                }
                break;
            case "EAT_FOOD": player.eatOriginalFood(random); break;
            case "EAT_ITEM":
                if (player.resistsOriginalTheft(random)) {
                    blinkAfter = true;
                } else if (player.stealOriginalPackItem(random)) {
                    blinkAfter = true;
                }
                break;
            case "UN_BONUS": player.applyOriginalDisenchantment(random); break;
            case "UN_POWER": case "EAT_LITE":
                throw new Error(`Unsupported original monster blow ${blow.effect}: do not activate its race yet`);
        }
    }
    return blinkAfter;
}
