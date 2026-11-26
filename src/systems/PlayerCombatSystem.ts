import { diagnosticWeaponName, formatDamageBreakdown } from "./CombatDiagnostics";
import type { CombatObserver } from "./CombatTelemetry";
import { Monster, MonsterType } from "../entities/Monster";
import { Player } from "../entities/Player";
import { CombatSystem, type MeleeDamageBreakdown } from "./CombatSystem";
import { originalMonsterDetected } from "./OriginalMonsterVisibility";
import { GroundItemSystem } from "./GroundItemSystem";
import { meleeAttackQuality, playerHitChance, warriorStatToHitBonus } from "./OriginalCombatRules";
import { warriorAttackIntervalMs, warriorBlowsPerRound } from "./OriginalWarriorMelee";

export class PlayerCombatSystem {
    private readonly combatSystem = new CombatSystem();
    private attackCooldown = 0;
    public observer?: CombatObserver;

    constructor(private readonly groundItems: GroundItemSystem) {}

    public resetCooldown(): void { this.attackCooldown = 0; }

    public update(deltaMs: number): void {
        this.attackCooldown = Math.max(0, this.attackCooldown - deltaMs);
    }

    public attack(player: Player, monster: Monster, depth: number, onAttack?: () => void): boolean {
        if (this.attackCooldown > 0) {
            // No combat or animation is performed for this input; distinguish a
            // rejected cooldown input from a source-derived to-hit miss.
            console.debug(
                `[UTUMNO][BALANCE][MONSTER][COOLDOWN] ${MonsterType[monster.type]} | Remaining ${Math.ceil(this.attackCooldown)}ms`
            );
            return false;
        }
        this.attackCooldown = warriorAttackIntervalMs(player.equippedWeapon, 110, player.strengthIndex, player.dexterityIndex);
        onAttack?.();
        if (player.isAfraid) {
            this.observer?.({kind:"player-fear-blocked", monster:monster.type});
            console.log(`[UTUMNO][BALANCE][PLAYER][FEAR_BLOCKED] ${MonsterType[monster.type]}`);
            return false;
        }
        const healthBefore = monster.health;
        let breakdown: MeleeDamageBreakdown | undefined;
        const hit = this.combatSystem.attack(player, monster, this.observer ? detail => { breakdown=detail; } : undefined);
        const damage = healthBefore - monster.health;
        const weaponName = diagnosticWeaponName(player, !!this.observer);
        const effectiveInterval = Math.max(this.attackCooldown, warriorAttackIntervalMs(player.equippedWeapon, player.encumbrance.speed, player.strengthIndex, player.dexterityIndex));
        this.observer?.({kind:hit?"player-hit":"player-miss", monster:monster.type, weapon:weaponName, weaponBaseName:player.equippedWeapon?.name??"Unarmed", weaponEgoId:player.equippedWeapon?.originalEgoId??null, weaponArtifactId:player.equippedWeapon?.originalArtifactId??null, hpLost:damage, before:healthBefore, after:monster.health, cooldownMs:effectiveInterval, ...(breakdown?{damageBreakdown:breakdown}:{})});
        // Diagnostic only: do not alter or add any RNG calls to original melee.
        const accuracy = (() => {
            const armorToHit = Object.values(player.equippedArmorSlots).reduce((sum, item) => sum + (item?.toHit ?? 0), 0);
            const weaponToHit = player.equippedWeapon?.toHit ?? 0;
            const statToHit = (warriorStatToHitBonus(player.strengthIndex, player.dexterityIndex) + (player.temporaryToHitBonus ?? 0));
            const quality = meleeAttackQuality(player.level, weaponToHit, armorToHit, statToHit);
            const ac = monster.originalArmorClass ?? 0;
            return ` | Stat To-Hit +${statToHit} | Quality ${quality} | Monster AC ${ac} | Expected Hit ${(playerHitChance(player.level, weaponToHit, armorToHit, ac, !player.isBlind && originalMonsterDetected(monster, player), statToHit) * 100).toFixed(1)}% | Blows ${warriorBlowsPerRound(player.equippedWeapon, player.strengthIndex, player.dexterityIndex)} | Attack Interval ${Math.round(effectiveInterval)}ms`;
        })();
        console.log(`[UTUMNO][BALANCE][MONSTER][${hit ? "HIT" : "MISS"}] Depth ${depth} | ${MonsterType[monster.type]} | Weapon ${weaponName} | Damage ${damage} | HP ${healthBefore} -> ${monster.health}/${monster.maxHealth}${accuracy}${breakdown ? formatDamageBreakdown(breakdown) : ""}`);
        if (!monster.isDead) return false;
        this.awardKill(player,monster,depth);
        return true;
    }

    /** The same XP and loot path for melee and player-origin projections. */
    public awardKill(player:Player,monster:Monster,depth:number):void {
        this.observer?.({kind:"player-kill", monster:monster.type});
        const xpAwarded = player.gainMonsterExperience(monster.originalExperienceNumerator ?? monster.experienceReward);
        console.log(`[UTUMNO][BALANCE][MONSTER][KILL] Depth ${depth} | ${MonsterType[monster.type]} | Max HP ${monster.maxHealth} | Hits ${monster.hitsTaken} | XP +${xpAwarded} | Fraction ${player.experienceFraction}/65536 | Total XP ${player.experience}/${player.experienceToNextLevel}`);
        this.groundItems.drop(monster, depth);
    }
}
