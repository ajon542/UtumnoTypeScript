import { ORIGINAL_ARTIFACT_BY_ID } from "../data/OriginalArtifactCatalog";
import { originalWeaponMultiplier, originalWeaponTargetFlags, type WeaponMultiplierResult } from "./OriginalWeaponDamage";
import { Monster } from "../entities/Monster";
import { originalMonsterDetected } from "./OriginalMonsterVisibility";
import { Player } from "../entities/Player";
import { DiceSystem } from "./DiceSystem";
import { ORIGINAL_WEAPON_KINDS } from "../data/OriginalEquipment";
import { originalMeleeCritical } from "./OriginalMeleeCritical";
import { nonNegativeDamage, rollPlayerHit, warriorStatToHitBonus } from "./OriginalCombatRules";

export interface MeleeDamageBreakdown extends WeaponMultiplierResult {
    baseRoll: number;
    multipliedRoll: number;
    criticalTier: string;
    afterCritical: number;
    weaponBonus: number;
    playerBonus: number;
    finalDamage: number;
}
export class CombatSystem {
    public attack(player: Player, monster: Monster, observeDamage?: (detail: MeleeDamageBreakdown) => void): boolean {
        // Source cmd1.cpp refuses melee while afraid. Also enforce here so
        // headless and browser combat share the same damage boundary.
        if (player.isAfraid) return false;
        const weapon = player.equippedWeapon;
        {
            const armorPenalty = Object.values(player.equippedArmorSlots).reduce((sum, item) => sum + (item?.toHit ?? 0), 0);
            if (!rollPlayerHit(player.level, weapon?.toHit ?? 0, armorPenalty, monster.originalArmorClass ?? 0, !player.isBlind && originalMonsterDetected(monster, player), Math.random, warriorStatToHitBonus(player.strengthIndex, player.dexterityIndex) + (player.temporaryToHitBonus ?? 0))) return false;
        }

        let damage: number;
        if (weapon?.damage) {
            // Original cmd1.cpp: roll weapon dice, then tot_dam_aux (brands/slays), then critical_norm, then
            // apply the weapon's to-damage bonus and the player's to-damage.
            // The current Item model stores to-damage in DiceRoll.bonus.
            const dice = weapon.damage;
            const baseRoll = DiceSystem.roll({ count: dice.count, sides: dice.sides, bonus: 0 });
            const originalKind = ORIGINAL_WEAPON_KINDS.find(kind => kind.sourceId === weapon.originalKindId);
            const armorToHit = Object.values(player.equippedArmorSlots).reduce((sum, item) => sum + (item?.toHit ?? 0), 0);
            const totalToHit = warriorStatToHitBonus(player.strengthIndex, player.dexterityIndex) + (player.temporaryToHitBonus ?? 0)
                + armorToHit + (weapon.toHit ?? 0);
            const multiplier = originalWeaponMultiplier(weapon.equipmentProperties?.flags ?? [], originalWeaponTargetFlags(monster.type));
            const multipliedRoll = baseRoll * multiplier.multiplier;
            const result = originalMeleeCritical(multipliedRoll, (weapon.originalArtifactId===undefined?undefined:ORIGINAL_ARTIFACT_BY_ID.get(weapon.originalArtifactId)?.weight)??originalKind?.weight??0, totalToHit, player.level);
            damage = result.damage + dice.bonus + player.attackPower;
            observeDamage?.({...multiplier, baseRoll, multipliedRoll, criticalTier:result.tier, afterCritical:result.damage,
                weaponBonus:dice.bonus, playerBonus:player.attackPower, finalDamage:nonNegativeDamage(damage)});
        } else {
            // Unarmed combat does not use critical_norm in the original source.
            damage = player.attackPower + 1;
            observeDamage?.({multiplier:1,slayMultiplier:1,brandMultiplier:1,applied:[],immune:[],baseRoll:1,multipliedRoll:1,criticalTier:"none",afterCritical:1,
                weaponBonus:0,playerBonus:player.attackPower,finalDamage:nonNegativeDamage(damage)});
        }

        monster.takeDamage(nonNegativeDamage(damage));
        return true;
    }
}