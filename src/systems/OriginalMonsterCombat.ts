import { Monster, rollDice } from "../entities/Monster";
import { Player } from "../entities/Player";
import { MONSTER_DEFINITIONS } from "../data/MonsterConfig";
import { monsterHitChance } from "./OriginalCombatRules";

/** Original r_info blow sequence; durations and hit chance are explicitly modern adaptations.
 * No additional RNG is consumed by non-original monsters.
 */
export function applyOriginalMonsterBlows(monster: Monster, player: Player): void {
    const blows = monster.originalBlows ?? [];
    for (const blow of blows) {
        if (player.isDead) break;
        // Source attack accuracy also depends on AC, monster level and blow method.
        // This simplified hit check is deliberately labeled an adaptation.
        const definition = MONSTER_DEFINITIONS[monster.type];
        // Source-inspired level/armour interaction, calibrated as an adaptation.
        // The existing player defence system still reduces damage on hit.
        const level = definition.originalDepth ?? 1;
        const hitChance = monsterHitChance(level, player.defensePower);
        if (Math.random() >= hitChance) continue;
        const amount = rollDice(blow.dice);
        if (amount > 0) player.takeDamage(amount);
        if (blow.effect === "POISON" || blow.effect === "PARALYZE") {
            player.applyMonsterStatus(blow.effect);
        }
    }
}
