import { Entity } from "./Entity";

export class Player extends Entity {
    public health: number;
    public maxHealth = 10;

    public level = 1;
    public experience = 0;

    private turnsSinceDamage = 0;
    private readonly regenerationInterval = 5;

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

        this.turnsSinceDamage = 0;
    }

    public gainExperience(amount: number): void {
        this.experience += amount;

        while (this.experience >= this.experienceToNextLevel) {
            this.levelUp();
        }
    }

    public get experienceToNextLevel(): number {
        return this.level * 10;
    }

    public get isDead(): boolean {
        return this.health <= 0;
    }

    public completeTurn(): void {
        if (this.isDead || this.health >= this.maxHealth) {
            return;
        }

        this.turnsSinceDamage++;

        if (this.turnsSinceDamage >= this.regenerationInterval) {
            this.health = Math.min(
                this.maxHealth,
                this.health + 1
            );

            this.turnsSinceDamage = 0;
        }
    }

    private levelUp(): void {
        this.experience -=
            this.experienceToNextLevel;

        this.level++;

        this.maxHealth += 2;
        this.health = this.maxHealth;
    }
}