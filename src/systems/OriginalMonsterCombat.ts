import { Monster, rollDice } from "../entities/Monster";
import { Player } from "../entities/Player";

/** Original r_info blow sequence; durations and hit chance are explicitly modern adaptations.
 * No additional RNG is consumed by non-original monsters.
 */
export function applyOriginalMonsterBlows(monster: Monster, player: Player): void {
    const blows = monster.originalBlows ?? [];
    for (const blow of blows) {
        if (player.isDead) break;
        // Source attack accuracy also depends on AC, monster level and blow method.
        // This simplified hit check is deliberately labeled an adaptation.
        if (Math.random() >= 0.75) continue;
        const amount = rollDice(blow.dice);
        if (amount > 0) player.takeDamage(amount);
        if (blow.effect === "POISON" || blow.effect === "PARALYZE") {
            player.applyMonsterStatus(blow.effect);
        }
    }
}
