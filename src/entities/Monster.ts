import { isOriginalMonsterMode } from "../data/OriginalMonsterMode";
import { Entity } from "./Entity";
import { MONSTER_DEPTH_SCALING_INTERVAL, MONSTER_HEALTH_PER_DEPTH } from "../core/GameConfig";

export { MonsterType } from "../data/MonsterConfig";
import { MonsterType, MONSTER_DEFINITIONS } from "../data/MonsterConfig";

export class Monster extends Entity {
    public health: number;
    public readonly maxHealth: number;
    public readonly actionInterval: number;
    public readonly experienceReward: number;
    public readonly damage!: number;
    public readonly originalMode: boolean;
    public readonly originalArmorClass?: number;
    public readonly originalRandomMovement: number;
    private originalActionCredit = 0;
    public readonly attackDice?: readonly [number, number];
    public readonly originalBlows?: readonly import("../data/MonsterConfig").MonsterBlow[];
    public readonly attackEffect?: string;
    public readonly immobile: boolean;
    public hitsTaken = 0;
    private turnsUntilAction = 0;
    public isFleeing = false;
    public hasDecidedToFlee = false;
    public regenerationCounter = 0;
    public readonly regenerationAmount = 1;

    constructor(
        x: number,
        y: number,
        public readonly type: MonsterType,
        depth: number = 1
    ) {
        super(x, y);

        const depthTier = Math.floor((depth - 1) / MONSTER_DEPTH_SCALING_INTERVAL);
        const depthHealthBonus = Math.floor((depth - 1) * MONSTER_HEALTH_PER_DEPTH);

        const definition = MONSTER_DEFINITIONS[type];
        this.originalMode = isOriginalMonsterMode() && definition.originalId !== undefined;
        this.originalArmorClass = this.originalMode ? definition.originalArmorClass : undefined;
        this.originalRandomMovement = this.originalMode ? (definition.originalRandomMovement ?? 0) : 0;
        this.attackDice = this.originalMode ? definition.originalDamageDice : undefined;
        this.originalBlows = this.originalMode ? definition.originalBlows : undefined;
        this.attackEffect = this.originalMode ? definition.originalAttackEffect : undefined;
        this.immobile = this.originalMode && !!definition.immobile;
        this.maxHealth = this.originalMode && definition.originalHpDice
            ? rollDice(definition.originalHpDice)
            : definition.baseHealth + depthHealthBonus;
        this.damage = definition.baseDamage + Math.floor(depthTier / 2);
        this.experienceReward = definition.baseExperience + depthTier;
        // Real-time adaptation: 110 is normal; lower speed acts less often.
        // Original energy scheduling is not yet reproduced exactly.
        this.actionInterval = this.originalMode && definition.originalSpeed !== undefined
            ? Math.max(1, Math.round(2 * 110 / definition.originalSpeed))
            : definition.actionInterval;

        this.health = this.maxHealth;
    }

    public takeDamage(amount: number): void {
        this.health = Math.max(0, this.health - amount);
        this.hitsTaken++;
    }

    public get isDead(): boolean {
        return this.health <= 0;
    }

    public canAct(): boolean {
        if (this.originalMode) {
            // Fractional energy preserves differences such as speed 100 vs 110,
            // which integer rounding previously erased. 110 acts every 2 ticks.
            const speed = MONSTER_DEFINITIONS[this.type].originalSpeed ?? 110;
            this.originalActionCredit += speed / 220;
            if (this.originalActionCredit + 1e-9 < 1) return false;
            this.originalActionCredit -= 1;
            return true;
        }
        if (this.turnsUntilAction > 0) {
            this.turnsUntilAction--;
            return false;
        }

        this.turnsUntilAction = this.actionInterval - 1;

        return true;
    }

    public regenerate(): void {
        this.health = Math.min(
            this.maxHealth,
            this.health + this.regenerationAmount
        );
    }
}
/** Uniform dice rolls used by the original-inspired opt-in roster. */
export function rollDice(dice: readonly [number, number]): number {
    const [count, sides] = dice;
    let result = 0;
    for (let i = 0; i < count; i++) result += 1 + Math.floor(Math.random() * sides);
    return result;
}
