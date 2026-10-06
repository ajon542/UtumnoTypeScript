import { Entity } from "./Entity";

export enum MonsterType {
    Rat,
    Goblin
}

export class Monster extends Entity {
    public health: number;
    public readonly maxHealth: number;
    public readonly actionInterval: number;
    private turnsUntilAction = 0;
    public readonly experienceReward: number;
    public readonly damage!: number;

    constructor(
        x: number,
        y: number,
        public readonly type: MonsterType,
        depth: number = 1
    ) {
        super(x, y);

        const depthTier =
            Math.floor((depth - 1) / 5);

        switch (type) {
            case MonsterType.Rat:
                this.maxHealth = 3 + depthTier;
                this.damage = 1 + Math.floor(depthTier / 2);
                this.experienceReward = 2 + depthTier;
                this.actionInterval = 2;
                break;

            case MonsterType.Goblin:
                this.maxHealth = 5 + depthTier;
                this.damage = 2 + Math.floor(depthTier / 2);
                this.experienceReward = 4 + depthTier;
                this.actionInterval = 1;
                break;
        }

        this.health = this.maxHealth;
    }

    public takeDamage(amount: number): void {
        this.health = Math.max(
            0,
            this.health - amount
        );
    }

    public get isDead(): boolean {
        return this.health <= 0;
    }

    public canAct(): boolean {
        if (this.turnsUntilAction > 0) {
            this.turnsUntilAction--;
            return false;
        }

        this.turnsUntilAction =
            this.actionInterval - 1;

        return true;
    }
}