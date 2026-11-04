import { isOriginalMonsterMode } from "../data/OriginalMonsterMode";
import { Monster, MonsterType } from "../entities/Monster";
import { Player } from "../entities/Player";
import { CombatSystem } from "./CombatSystem";
import { GroundItemSystem } from "./GroundItemSystem";

export class PlayerCombatSystem {
    private readonly combatSystem = new CombatSystem();
    private attackCooldown = 0;
    private readonly attackInterval = 500;

    constructor(private readonly groundItems: GroundItemSystem) {}

    public update(deltaMs: number): void {
        this.attackCooldown = Math.max(0, this.attackCooldown - deltaMs);
    }

    public attack(player: Player, monster: Monster, depth: number, onAttack?: () => void): boolean {
        if (this.attackCooldown > 0) return false;
        this.attackCooldown = isOriginalMonsterMode() ? (player.equippedWeapon?.attackIntervalMs ?? this.attackInterval) : this.attackInterval;
        onAttack?.();
        const healthBefore = monster.health;
        const hit = this.combatSystem.attack(player, monster);
        const damage = healthBefore - monster.health;
        console.log(`[UTUMNO][BALANCE][MONSTER][${hit ? "HIT" : "MISS"}] Depth ${depth} | ${MonsterType[monster.type]} | Weapon ${player.equippedWeapon?.name ?? "Unarmed"} | Damage ${damage} | HP ${healthBefore} -> ${monster.health}/${monster.maxHealth}`);
        if (!monster.isDead) return false;
        const xpAwarded = monster.originalExperienceNumerator !== undefined
            ? player.gainMonsterExperience(monster.originalExperienceNumerator)
            : (player.gainExperience(monster.experienceReward), monster.experienceReward);
        console.log(`[UTUMNO][BALANCE][MONSTER][KILL] Depth ${depth} | ${MonsterType[monster.type]} | Max HP ${monster.maxHealth} | Hits ${monster.hitsTaken} | XP +${xpAwarded} | Total XP ${player.experience}/${player.experienceToNextLevel}`);
        this.groundItems.drop(monster, depth);
        return true;
    }
}
