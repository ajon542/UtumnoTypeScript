import type { Player } from "../entities/Player";
import { ORIGINAL_ARTIFACT_BY_ID } from "../data/OriginalArtifactCatalog";
import { ORIGINAL_EGO_BY_ID } from "../data/OriginalEgos";
import type { MeleeDamageBreakdown } from "./CombatSystem";

/** The same unmodified damage range displayed by the HUD. Excludes target-specific
 * multipliers and criticals, which are reported separately for actual hits. */
export function baseMeleeDamageLabel(player: Player): string {
    const dice = player.equippedWeapon?.damage;
    const bonus = player.attackPower + (dice?.bonus ?? 0);
    return dice ? `${Math.max(0, dice.count + bonus)}–${Math.max(0, dice.count * dice.sides + bonus)}`
        : `${Math.max(0, player.attackPower + 1)}`;
}

/** Actual identity is intentionally exposed only in developer Arena diagnostics. */
export function diagnosticWeaponName(player: Player, reveal: boolean): string {
    const item = player.equippedWeapon;
    if (!item) return "Unarmed";
    if (!reveal) return item.equipmentLabel;
    const ego = item.originalEgoId === undefined ? undefined : ORIGINAL_EGO_BY_ID.get(item.originalEgoId);
    const base = item.name.replace(/ \([+-]\d+(?:,[+-]\d+)?\)$/, "");
    const artifact=item.originalArtifactId===undefined?undefined:ORIGINAL_ARTIFACT_BY_ID.get(item.originalArtifactId);
    return artifact?`${base} ${artifact.suffix}`:ego ? `${base} ${ego.suffix}` : item.name;
}

export function combatLoadout(player: Player, reveal: boolean) {
    return {weapon: diagnosticWeaponName(player, reveal), baseDamage: baseMeleeDamageLabel(player),
        damageBonus: player.attackPower, armorClass: player.defensePower,
        strength: player.effectiveStat("str"), dexterity: player.effectiveStat("dex")};
}

export function formatDamageBreakdown(d: MeleeDamageBreakdown): string {
    return ` | Base Roll ${d.baseRoll} | Slay x${d.slayMultiplier} | Brand x${d.brandMultiplier} | Applied x${d.multiplier} (${d.applied.join(", ") || "none"}) | Immune ${d.immune.join(", ") || "none"} | Multiplied ${d.multipliedRoll} | Critical ${d.criticalTier} -> ${d.afterCritical} | Weapon Bonus ${d.weaponBonus} | Player Bonus ${d.playerBonus} | Rolled Damage ${d.finalDamage}`;
}
