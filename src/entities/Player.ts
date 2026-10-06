import { Entity } from "./Entity";
import { Item, ItemType } from "../items/Item";

export class Player extends Entity {
    public health: number;
    public maxHealth = 10;

    public level = 1;
    public experience = 0;

    private turnsSinceDamage = 0;
    private readonly regenerationInterval = 5;
    public readonly inventory: Item[] = [];
    public equippedWeapon?: Item;
    public equippedArmor?: Item;

    constructor(
        x: number,
        y: number
    ) {
        super(x, y);

        this.health = this.maxHealth;
    }

    public takeDamage(amount: number): void {
        const damage = Math.max(1, amount - this.defensePower);

        this.health = Math.max(0, this.health - damage);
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

    public addItem(item: Item): void {
        this.inventory.push(item);
    }

    public equipItem(item: Item): void {
        if (!this.inventory.includes(item)) {
            return;
        }

        if (item.type === ItemType.Weapon) {
            this.equippedWeapon = item;
            return;
        }

        if (item.type === ItemType.Armor) {
            this.equippedArmor = item;
        }
    }

    public equipIfBetter(item: Item): void {
        if (item.type === ItemType.Weapon) {
            if (!this.equippedWeapon || item.power > this.equippedWeapon.power) {
                this.equippedWeapon = item;
            }

            return;
        }

        if (item.type === ItemType.Armor) {
            if (!this.equippedArmor || item.power > this.equippedArmor.power) {
                this.equippedArmor = item;
            }
        }
    }

    public get attackPower(): number {
        const baseAttack = 1;
        const weaponPower = this.equippedWeapon?.power ?? 0;

        return baseAttack + weaponPower;
    }

    public get defensePower(): number {
        return this.equippedArmor?.power ?? 0;
    }

    private levelUp(): void {
        this.experience -=
            this.experienceToNextLevel;

        this.level++;

        this.maxHealth += 2;
        this.health = this.maxHealth;
    }
}