import { Entity } from "./Entity";
import { Item, ItemType } from "../items/Item";
import {
    ARMOR_DAMAGE_REDUCTION_SCALE,
    PLAYER_BASE_ATTACK,
    PLAYER_BASE_HEALTH,
    PLAYER_BASE_XP_REQUIREMENT,
    PLAYER_HEALTH_PER_LEVEL,
    PLAYER_REGENERATION_INTERVAL_MS
} from "../core/GameConfig";
import { DiceSystem } from "../systems/DiceSystem";

export class Player extends Entity {
    public health: number;
    public maxHealth = PLAYER_BASE_HEALTH;

    public level = 1;
    public experience = 0;
    public gold = 0;

    private regenerationTimer = 0;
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
        const healthBefore = this.health;
        const damageReduction = ARMOR_DAMAGE_REDUCTION_SCALE / (ARMOR_DAMAGE_REDUCTION_SCALE + this.defensePower);
        const damage = Math.max(1, Math.round(amount * damageReduction));

        this.health = Math.max(0, this.health - damage);
        this.regenerationTimer = 0;

        console.log(
            `[BALANCE][PLAYER][DAMAGE] Incoming ${amount} | Defense ${this.defensePower} | Damage ${damage} | HP ${healthBefore} -> ${this.health}/${this.maxHealth}`
        );
    }

    public heal(amount: number): number {
        if (this.isDead || this.health >= this.maxHealth || amount <= 0) {
            return 0;
        }

        const healthBefore = this.health;
        this.health = Math.min(this.maxHealth, this.health + amount);

        console.log(
            `[BALANCE][PLAYER][HEAL] HP ${healthBefore} -> ${this.health}/${this.maxHealth}`
        );

        return this.health - healthBefore;
    }

    public gainExperience(amount: number): void {
        this.experience += amount;

        while (this.experience >= this.experienceToNextLevel) {
            this.levelUp();
        }
    }

    public get experienceToNextLevel(): number {
        return this.level * PLAYER_BASE_XP_REQUIREMENT;
    }

    public get isDead(): boolean {
        return this.health <= 0;
    }

    public updateRegeneration(deltaMs: number): void {
        if (this.health >= this.maxHealth) {
            this.regenerationTimer = 0;
            return;
        }

        this.regenerationTimer += deltaMs;

        if (this.regenerationTimer >= PLAYER_REGENERATION_INTERVAL_MS) {
            const healthBefore = this.health;

            this.health = Math.min(this.maxHealth, this.health + 1);
            this.regenerationTimer = 0;

            console.log(
                `[BALANCE][PLAYER][REGEN] HP ${healthBefore} -> ${this.health}/${this.maxHealth}`
            );
        }
    }

    public addItem(item: Item): void {
        if (item.type === ItemType.Consumable) {
            const existing = this.inventory.find(existing =>
                existing.type === ItemType.Consumable &&
                existing.name === item.name &&
                existing.strength === item.strength &&
                existing.effect === item.effect &&
                existing.baseValue === item.baseValue
            );

            if (existing) {
                existing.quantity += item.quantity;
                return;
            }
        }

        this.inventory.push(item);
    }

    public removeItem(item: Item): boolean {
        const index = this.inventory.indexOf(item);

        if (index === -1) {
            return false;
        }

        if (item.type === ItemType.Consumable && item.quantity > 1) {
            item.quantity--;
            return true;
        }

        this.inventory.splice(index, 1);

        if (this.equippedWeapon === item) {
            this.equippedWeapon = undefined;
        }

        if (this.equippedArmor === item) {
            this.equippedArmor = undefined;
        }

        return true;
    }

    public equipItem(item: Item): void {
        const index = this.inventory.indexOf(item);
        if (index < 0) return;
        if (item.type === ItemType.Weapon) {
            if (this.equippedWeapon) this.inventory.push(this.equippedWeapon);
            this.inventory.splice(index, 1);
            this.equippedWeapon = item;
        } else if (item.type === ItemType.Armor) {
            if (this.equippedArmor) this.inventory.push(this.equippedArmor);
            this.inventory.splice(index, 1);
            this.equippedArmor = item;
        }
    }

    public unequipItem(item: Item): void {
        if (this.equippedWeapon === item) this.equippedWeapon = undefined;
        else if (this.equippedArmor === item) this.equippedArmor = undefined;
        else return;
        this.inventory.push(item);
    }

    public equipIfBetter(item: Item): void {
        if (item.type === ItemType.Weapon) {
            const damage = item.damage ? DiceSystem.average(item.damage) : 0;
            const current = this.equippedWeapon?.damage ? DiceSystem.average(this.equippedWeapon.damage) : 0;
            if (!this.equippedWeapon || damage > current) this.equipItem(item);
        } else if (item.type === ItemType.Armor) {
            if (!this.equippedArmor || item.defense > this.equippedArmor.defense) this.equipItem(item);
        }
    }

    public get attackPower(): number {
        return PLAYER_BASE_ATTACK;
    }

    public get defensePower(): number {
        return this.equippedArmor?.defense ?? 0;
    }

    private levelUp(): void {
        this.experience -= this.experienceToNextLevel;

        this.level++;
        this.maxHealth += PLAYER_HEALTH_PER_LEVEL;

        console.log(
            `[BALANCE][PLAYER][LEVEL] Level ${this.level} | Max HP ${this.maxHealth} | XP to next ${this.experienceToNextLevel}`
        );
    }

    public addGold(amount: number): void {
        if (!Number.isSafeInteger(amount) || amount <= 0) {
            return;
        }

        this.gold += amount;
    }

    public spendGold(amount: number): boolean {
        if (!Number.isSafeInteger(amount) || amount <= 0) {
            return false;
        }

        if (this.gold < amount) {
            return false;
        }

        this.gold -= amount;
        return true;
    }
}