import { Entity } from "./Entity";

export class Player extends Entity {
    public health: number;
    public readonly maxHealth = 10;

    constructor(
        x: number,
        y: number
    ) {
        super(x, y);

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
}