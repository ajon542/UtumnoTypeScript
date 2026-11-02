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
        this.maxHealth = definition.baseHealth + depthHealthBonus;
        this.damage = definition.baseDamage + Math.floor(depthTier / 2);
        this.experienceReward = definition.baseExperience + depthTier;
        this.actionInterval = definition.actionInterval;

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