import { isOriginalMonsterMode } from "../data/OriginalMonsterMode";
import { Monster, MonsterType } from "../entities/Monster";
import { Player } from "../entities/Player";
import { CombatSystem } from "./CombatSystem";
import { originalMonsterDetected } from "./OriginalMonsterVisibility";
import { GroundItemSystem } from "./GroundItemSystem";
import { meleeAttackQuality, playerHitChance, warriorStatToHitBonus } from "./OriginalCombatRules";
import { warriorAttackIntervalMs, warriorBlowsPerRound } from "./OriginalWarriorMelee";

export class PlayerCombatSystem {
    private readonly combatSystem = new CombatSystem();
    private attackCooldown = 0;
    private readonly attackInterval = 500;

    constructor(private readonly groundItems: GroundItemSystem) {}

    public update(deltaMs: number): void {
        this.attackCooldown = Math.max(0, this.attackCooldown - deltaMs);
    }

    public attack(player: Player, monster: Monster, depth: number, onAttack?: () => void): boolean {
        if (this.attackCooldown > 0) {
            // No combat or animation is performed for this input; distinguish a
            // rejected cooldown input from a source-derived to-hit miss.
            if (isOriginalMonsterMode()) console.debug(
                `[UTUMNO][BALANCE][MONSTER][COOLDOWN] ${MonsterType[monster.type]} | Remaining ${Math.ceil(this.attackCooldown)}ms`
            );
            return false;
        }
        this.attackCooldown = isOriginalMonsterMode() ? warriorAttackIntervalMs(player.equippedWeapon, 110, player.strengthIndex, player.dexterityIndex) : this.attackInterval;
        onAttack?.();
        if (isOriginalMonsterMode() && player.isAfraid) {
            console.log(`[UTUMNO][BALANCE][PLAYER][FEAR_BLOCKED] ${MonsterType[monster.type]}`);
            return false;
        }
        const healthBefore = monster.health;
        const hit = this.combatSystem.attack(player, monster);
        const damage = healthBefore - monster.health;
        // Diagnostic only: do not alter or add any RNG calls to original melee.
        const accuracy = isOriginalMonsterMode() ? (() => {
            const armorToHit = Object.values(player.equippedArmorSlots).reduce((sum, item) => sum + (item?.toHit ?? 0), 0);
            const weaponToHit = player.equippedWeapon?.toHit ?? 0;
            const statToHit = warriorStatToHitBonus(player.strengthIndex, player.dexterityIndex);
            const quality = meleeAttackQuality(player.level, weaponToHit, armorToHit, statToHit);
            const ac = monster.originalArmorClass ?? 0;
            return ` | Stat To-Hit +${statToHit} | Quality ${quality} | Monster AC ${ac} | Expected Hit ${(playerHitChance(player.level, weaponToHit, armorToHit, ac, !player.isBlind && originalMonsterDetected(monster, player), statToHit) * 100).toFixed(1)}% | Blows ${warriorBlowsPerRound(player.equippedWeapon, player.strengthIndex, player.dexterityIndex)} | Attack Interval ${Math.round(this.attackCooldown)}ms`;
        })() : "";
        console.log(`[UTUMNO][BALANCE][MONSTER][${hit ? "HIT" : "MISS"}] Depth ${depth} | ${MonsterType[monster.type]} | Weapon ${player.equippedWeapon?.name ?? "Unarmed"} | Damage ${damage} | HP ${healthBefore} -> ${monster.health}/${monster.maxHealth}${accuracy}`);
        if (!monster.isDead) return false;
        const xpAwarded = monster.originalExperienceNumerator !== undefined
            ? player.gainMonsterExperience(monster.originalExperienceNumerator)
            : (player.gainExperience(monster.experienceReward), monster.experienceReward);
        console.log(`[UTUMNO][BALANCE][MONSTER][KILL] Depth ${depth} | ${MonsterType[monster.type]} | Max HP ${monster.maxHealth} | Hits ${monster.hitsTaken} | XP +${xpAwarded} | Fraction ${player.experienceFraction}/65536 | Total XP ${player.experience}/${player.experienceToNextLevel}`);
        this.groundItems.drop(monster, depth);
        return true;
    }
}
