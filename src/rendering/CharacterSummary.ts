import { equipmentAdjustedStat, equipmentPropertyLabels } from "../items/EquipmentProperties";
import { Player } from "../entities/Player";
import { modifiedStat, WARRIOR_CLASS_BONUS } from "../systems/WarriorStartingAttributes";
import { expectedWeaponDamage, playerHitChance, warriorStatToHitBonus } from "../systems/OriginalCombatRules";
import { EQUIPMENT_REFERENCE_MONSTER_AC } from "../systems/EquipmentEvaluation";
import { warriorAttackIntervalMs, WARRIOR_BASE_SPEED } from "../systems/OriginalWarriorMelee";
import { energyAtSpeed, ORIGINAL_ENERGY_PER_ACTION, ORIGINAL_ENERGY_STEP_MS } from "../systems/OriginalEnergy";

const ATTRIBUTES = [
    ["str", "Strength"], ["dex", "Dexterity"], ["con", "Constitution"],
    ["int", "Intelligence"], ["wis", "Wisdom"], ["chr", "Charisma"]
] as const;

/** Original Angband notation; internal 48 means 18/30, not 48. */
export function formatCharacterStat(value: number): string {
    return value <= 18 ? String(value) : `18/${String(value - 18).padStart(2, "0")}`;
}

export function characterSummary(player: Player) {
    const attributes = ATTRIBUTES.map(([key, name]) => {
        const current = player.currentStats[key];
        // Maximum is the same undamaged, class-adjusted value used by restoration.
        const maximum = modifiedStat(player.baseStats[key], WARRIOR_CLASS_BONUS[key]);
        return { key, name, current:player.effectiveStat(key), maximum:equipmentAdjustedStat(maximum,player.equipmentStatBonus(key)), drained: current < maximum };
    });
    const weapon = player.equippedWeapon;
    const damage = weapon?.damage;
    const averageDamage = damage
        ? expectedWeaponDamage(damage.count, damage.sides, damage.bonus, player.attackPower)
        : Math.max(0, player.attackPower + 1);
    const speed = WARRIOR_BASE_SPEED + (player.isHasted ? 10 : 0) - (player.isSlowed ? 10 : 0);
    // The runtime gates melee on both the normal-speed attack cooldown and
    // the speed-adjusted shared action clock. Show the nominal limiting rate.
    const interval = Math.max(
        warriorAttackIntervalMs(weapon, WARRIOR_BASE_SPEED, player.strengthIndex, player.dexterityIndex),
        warriorAttackIntervalMs(weapon, speed, player.strengthIndex, player.dexterityIndex)
    );
    const armorToHit = Object.values(player.equippedArmorSlots).reduce((n, item) => n + (item?.toHit ?? 0), 0);
    const temporaryToHit = player.temporaryToHitBonus;
    const temporaryArmor = player.temporaryArmorBonus;
    const temporaryMaxHealth = player.temporaryMaxHealthBonus;
    const statToHit = warriorStatToHitBonus(player.strengthIndex, player.dexterityIndex) + temporaryToHit;
    // Same raw modifier used by melee hit rolls (before the level-based skill multiplier).
    const meleeToHit = (weapon?.toHit ?? 0) + armorToHit + statToHit;
    const hitChance = playerHitChance(player.level, weapon?.toHit ?? 0, armorToHit,
        EQUIPMENT_REFERENCE_MONSTER_AC, !player.isBlind, statToHit);
    const movementRate = 1000 * energyAtSpeed(speed) / (ORIGINAL_ENERGY_PER_ACTION * ORIGINAL_ENERGY_STEP_MS);
    const timed = [
        ["Poisoned", player.poisonRemainingMs, true],
        ["Paralyzed", player.paralysisRemainingMs, true],
        ["Blind", player.blindnessRemainingMs, true],
        ["Confused", player.confusionRemainingMs, true],
        ["Afraid", player.fearRemainingMs, true],
        ["Slowed", player.slowRemainingMs, true],
        ["Hasted", player.hasteRemainingMs, false],
        ["Resist acid", player.acidOppositionRemainingMs, false],
        ["Resist electricity", player.elecOppositionRemainingMs, false],
        ["Resist poison", player.poisonOppositionRemainingMs, false],
        ["Resist fire", player.fireOppositionRemainingMs, false],
        ["Resist cold", player.coldOppositionRemainingMs, false],
        ["Heroism", player.heroismRemainingMs, false],
        ["Berserk", player.berserkRemainingMs, false],
        ["Blessed", player.blessingRemainingMs, false],
        ["Recall pending", player.recallRemainingMs, false]
    ] as const;
    const effects = timed.filter(([, ms]) => ms > 0).map(([name, ms, harmful]) => ({
        label: `${name} ${Math.ceil(ms / 1000)}s`, harmful: Boolean(harmful)
    }));
    if (player.cutSeverity > 0) effects.push({ label: `Bleeding ${player.cutSeverity}`, harmful: true });
    return { attributes, averageDamage, attacksPerSecond: 1000 / interval, armorClass: player.defensePower,
        meleeToHit, temporaryToHit, temporaryArmor, temporaryMaxHealth, maxHealth: player.maxHealth,
        hitChance, movementRate, savingThrow: player.effectiveStatusDefenses.savingThrowPercent, effects, equipmentEffects:[...new Set(player.wornEquipment().filter(i=>i.equipmentKnown).flatMap(i=>equipmentPropertyLabels(i.equipmentProperties)))] };
}
