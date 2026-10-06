import { Entity } from "./Entity";

export enum MonsterType {
    Rat
}

export class Monster extends Entity {
    public health: number;
    public readonly maxHealth: number;
    public readonly actionInterval: number;
    private turnsUntilAction = 0;
    public readonly experienceReward: number;

    constructor(
        x: number,
        y: number,
        public readonly type: MonsterType
    ) {
        super(x, y);

        switch (type) {
            case MonsterType.Rat:
                this.maxHealth = 3;
                this.actionInterval = 2;
                this.experienceReward = 2;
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