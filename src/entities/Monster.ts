import { isOriginalMonsterMode } from "../data/OriginalMonsterMode";
import { Entity } from "./Entity";
import { OriginalEnergyMeter, energyAtSpeed } from "../systems/OriginalEnergy";
import { originalSleepAfterAction, originalStartingSleep } from "../systems/OriginalMonsterAwareness";
import { MONSTER_DEPTH_SCALING_INTERVAL, MONSTER_HEALTH_PER_DEPTH } from "../core/GameConfig";

export { MonsterType } from "../data/MonsterConfig";
import { MonsterType, MONSTER_DEFINITIONS } from "../data/MonsterConfig";

export class Monster extends Entity {
    public health: number;
    public readonly maxHealth: number;
    public readonly actionInterval: number;
    public readonly experienceReward: number;
    /** Original monster experience numerator (mexp * monster race level). */
    public readonly originalExperienceNumerator?: number;
    public readonly damage!: number;
    public readonly originalMode: boolean;
    public readonly originalArmorClass?: number;
    public readonly originalRandomMovement: number;
    private originalEnergyMeter?: OriginalEnergyMeter;
    public readonly attackDice?: readonly [number, number];
    public readonly originalBlows?: readonly import("../data/MonsterConfig").MonsterBlow[];
    public readonly attackEffect?: string;
    public readonly immobile: boolean;
    /** Original monster sleep counter; spawner initializes sleeping monsters. */
    public originalSleep = 0;
    /** Set by the run-scoped unique registry; invoked exactly once on lethal damage. */
    public onOriginalDeath?: () => void;
    public originalHasteActions = 0;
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
            ? definition.originalFlags?.includes("FORCE_MAXHP")
                ? definition.originalHpDice[0] * definition.originalHpDice[1]
                : rollDice(definition.originalHpDice)
            : definition.baseHealth + depthHealthBonus;
        this.damage = definition.baseDamage + Math.floor(depthTier / 2);
        this.experienceReward = this.originalMode && definition.originalExperience !== undefined
            ? definition.originalExperience * (definition.originalDepth ?? 1)
            : definition.baseExperience + depthTier;
        this.originalExperienceNumerator = this.originalMode && definition.originalExperience !== undefined
            ? this.experienceReward : undefined;
        // Original source speed-to-energy table; shared real-time step in OriginalEnergy.
        if (this.originalMode) this.originalEnergyMeter = new OriginalEnergyMeter(definition.originalSpeed ?? 110);
        this.actionInterval = this.originalMode && definition.originalSpeed !== undefined
            ? Math.max(1, Math.ceil(100 / energyAtSpeed(definition.originalSpeed)))
            : definition.actionInterval;

        this.health = this.maxHealth;
    }

    public takeDamage(amount: number): void {
        if (this.originalMode && amount > 0) this.originalSleep = 0; // cmd1.cpp: successful melee wakes victim.
        const wasAlive = !this.isDead;
        this.health = Math.max(0, this.health - amount);
        this.hitsTaken++;
        if (wasAlive && this.isDead) this.onOriginalDeath?.();
    }

    /** Called for monsters created by the dungeon spawner (PM_FORCE_SLEEP). */
    public initializeOriginalSleep(random: () => number = Math.random): void {
        if (!this.originalMode) return;
        this.originalSleep = originalStartingSleep(MONSTER_DEFINITIONS[this.type].originalSleep ?? 0, random);
    }

    public processOriginalSleep(distance: number, random: () => number = Math.random): boolean {
        if (!this.originalMode || this.originalSleep <= 0) return false;
        this.originalSleep = originalSleepAfterAction(this.originalSleep, distance, undefined, random);
        return this.originalSleep > 0;
    }

    public get isDead(): boolean {
        return this.health <= 0;
    }

    /** Aggravation increases source speed by 10 for a short period.
     * The real-time adapter counts monster actions rather than C++ world turns. */
    public applyOriginalHaste(actions = 10): void {
        if (!this.originalMode) return;
        this.originalHasteActions = Math.max(this.originalHasteActions, actions);
    }

    public canAct(): boolean {
        if (this.originalMode) {
            const base = MONSTER_DEFINITIONS[this.type].originalSpeed ?? 110;
            this.originalEnergyMeter!.setSpeed(base + (this.originalHasteActions > 0 ? 10 : 0));
            const ready = this.originalEnergyMeter!.step();
            if (ready && this.originalHasteActions > 0) this.originalHasteActions--;
            return ready;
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
