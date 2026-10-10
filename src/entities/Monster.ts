import { Entity } from "./Entity";
import {
    GOBLIN_ACTION_INTERVAL,
    GOBLIN_BASE_DAMAGE,
    GOBLIN_BASE_EXPERIENCE,
    GOBLIN_BASE_HEALTH,
    MONSTER_DEPTH_SCALING_INTERVAL,
    MONSTER_HEALTH_PER_DEPTH,
    RAT_ACTION_INTERVAL,
    RAT_BASE_DAMAGE,
    RAT_BASE_EXPERIENCE,
    RAT_BASE_HEALTH,
    ORC_ACTION_INTERVAL,
    ORC_BASE_DAMAGE,
    ORC_BASE_EXPERIENCE,
    ORC_BASE_HEALTH
} from "../core/GameConfig";

export enum MonsterType {
    Rat,
    Goblin,
    Orc
}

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

        switch (type) {
            case MonsterType.Rat:
                this.maxHealth = RAT_BASE_HEALTH + depthHealthBonus;
                this.damage = RAT_BASE_DAMAGE + Math.floor(depthTier / 2);
                this.experienceReward = RAT_BASE_EXPERIENCE + depthTier;
                this.actionInterval = RAT_ACTION_INTERVAL;
                break;

            case MonsterType.Goblin:
                this.maxHealth = GOBLIN_BASE_HEALTH + depthHealthBonus;
                this.damage = GOBLIN_BASE_DAMAGE + Math.floor(depthTier / 2);
                this.experienceReward = GOBLIN_BASE_EXPERIENCE + depthTier;
                this.actionInterval = GOBLIN_ACTION_INTERVAL;
                break;
            case MonsterType.Orc:
                this.maxHealth = ORC_BASE_HEALTH + depthHealthBonus;
                this.damage = ORC_BASE_DAMAGE + Math.floor(depthTier / 2);
                this.experienceReward = ORC_BASE_EXPERIENCE + depthTier;
                this.actionInterval = ORC_ACTION_INTERVAL;
                break;
        }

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