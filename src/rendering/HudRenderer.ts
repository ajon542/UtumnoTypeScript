import { Container, Text } from "pixi.js";
import { Item, ItemType, ConsumableEffect } from "../items/Item";
import { Shop } from "../shops/Shop";

export class HudRenderer extends Container {
    private readonly depthText: Text;
    private readonly healthText: Text;
    private readonly gameOverText: Text;
    private readonly restartText: Text;
    private readonly levelText: Text;
    private readonly experienceText: Text;
    private readonly inventoryText: Text;
    private readonly attackText: Text;
    private readonly defenseText: Text;
    private readonly goldText: Text;
    private readonly shopText: Text;

    constructor() {
        super();

        this.depthText = new Text({
            text: "",
            style: {
                fill: 0xffffff,
                fontSize: 20
            }
        });

        this.depthText.position.set(16, 16);

        this.healthText = new Text({
            text: "",
            style: {
                fill: 0xffffff,
                fontSize: 20
            }
        });

        this.healthText.position.set(16, 42);

        this.gameOverText = new Text({
            text: "YOU DIED",
            style: {
                fill: 0xffffff,
                fontSize: 40
            }
        });

        this.gameOverText.anchor.set(0.5);
        this.gameOverText.visible = false;

        this.restartText = new Text({
            text: "PRESS ENTER TO RESTART",
            style: {
                fill: 0xffffff,
                fontSize: 20
            }
        });

        this.restartText.anchor.set(0.5);
        this.restartText.visible = false;

        this.levelText = new Text({
            text: "",
            style: {
                fill: 0xffffff,
                fontSize: 20
            }
        });

        this.levelText.position.set(16, 68);

        this.experienceText = new Text({
            text: "",
            style: {
                fill: 0xffffff,
                fontSize: 20
            }
        });

        this.experienceText.position.set(16, 94);

        this.attackText = new Text({
            text: "ATTACK: 1",
            style: {
                fill: 0xffffff,
                fontSize: 20
            }
        });

        this.attackText.position.set(16, 120);

        this.defenseText = new Text({
            text: "DEFENSE: 0",
            style: {
                fill: 0xffffff,
                fontSize: 20
            }
        });

        this.defenseText.position.set(16, 146);

        this.goldText = new Text({
            text: "GOLD: 0",
            style: {
                fill: 0xffd700,
                fontSize: 20
            }
        });

        this.goldText.position.set(16, 172);

        this.inventoryText = new Text({
            text: "",
            style: {
                fill: 0xffffff,
                fontSize: 18
            }
        });

        this.inventoryText.position.set(16, 206);
        this.inventoryText.visible = false;

        this.shopText = new Text({
            text: "",
            style: {
                fill: 0xffffff,
                fontSize: 20,
                lineHeight: 30
            }
        });

        this.shopText.position.set(300, 100);
        this.shopText.visible = false;

        this.addChild(
            this.depthText,
            this.healthText,
            this.levelText,
            this.experienceText,
            this.attackText,
            this.defenseText,
            this.goldText,
            this.gameOverText,
            this.restartText,
            this.inventoryText,
            this.shopText
        );
    }

    public setDepth(depth: number): void {
        this.depthText.text = `DEPTH: ${depth}`;
    }

    public setHealth(
        health: number,
        maxHealth: number
    ): void {
        this.healthText.text =
            `HEALTH: ${health} / ${maxHealth}`;
    }

    public setLevel(level: number): void {
        this.levelText.text =
            `LEVEL: ${level}`;
    }

    public setExperience(
        experience: number,
        experienceToNextLevel: number
    ): void {
        this.experienceText.text =
            `XP: ${experience} / ${experienceToNextLevel}`;
    }

    public setCombatStats(attack: number, defense: number): void {
        this.attackText.text = `ATTACK: ${attack}`;
        this.defenseText.text = `DEFENSE: ${defense}`;
    }

    public showGameOver(
        screenWidth: number,
        screenHeight: number
    ): void {
        this.gameOverText.position.set(
            screenWidth / 2,
            screenHeight / 2 - 20
        );

        this.restartText.position.set(
            screenWidth / 2,
            screenHeight / 2 + 30
        );

        this.gameOverText.visible = true;
        this.restartText.visible = true;
    }

    public hideGameOver(): void {
        this.gameOverText.visible = false;
        this.restartText.visible = false;
    }

    public get isInventoryOpen(): boolean {
        return this.inventoryText.visible;
    }

    public toggleInventory(
        items: Item[],
        equippedWeapon?: Item,
        equippedArmor?: Item
    ): void {
        this.inventoryText.visible = !this.inventoryText.visible;

        if (this.inventoryText.visible) {
            this.updateInventory(items, equippedWeapon, equippedArmor);
        }
    }

    public hideInventory(): void {
        this.inventoryText.visible = false;
    }

    public updateInventory(
        items: Item[],
        equippedWeapon?: Item,
        equippedArmor?: Item
    ): void {
        if (!this.inventoryText.visible) {
            return;
        }

        if (items.length === 0) {
            this.inventoryText.text = "INVENTORY\n\nEmpty";
            return;
        }

        const itemLines = items.map((item, index) => {
            const equipped =
                item === equippedWeapon || item === equippedArmor
                    ? " [EQUIPPED]"
                    : "";

            const number = index < 9 ? `${index + 1}. ` : "   ";

            const quantity = item.quantity > 1 ? ` x${item.quantity}` : "";
            const details = item.type === ItemType.Consumable
                ? item.effect === ConsumableEffect.Heal ? ` - Heals ${item.power} HP` : ""
                : ` - Power ${item.power}`;

            return `${number}${item.name}${quantity}${details}${equipped}`;
        });

        this.inventoryText.text =
            `INVENTORY (1-9 to use/equip)\n\n${itemLines.join("\n")}`;
    }

    public setGold(gold: number): void {
        this.goldText.text = `GOLD: ${gold}`;
    }

    public get isShopOpen(): boolean {
        return this.shopText.visible;
    }

    public showShop(
        shop: Shop,
        gold: number,
        playerItems: Item[],
        mode: "buy" | "sell"
    ): void {
        this.inventoryText.visible = false;
        this.shopText.visible = true;

        this.updateShop(shop, gold, playerItems, mode);
    }

    public updateShop(
        shop: Shop,
        gold: number,
        playerItems: Item[],
        mode: "buy" | "sell",
        equippedWeapon?: Item,
        equippedArmor?: Item
    ): void {
        const items = mode === "buy"
            ? shop.inventory
            : playerItems.filter(item =>
                shop.acceptedTypes.includes(item.type)
            );

        const lines = items.map((item, index) => {
            const price = mode === "buy"
                ? item.value
                : item.sellValue;

            const equipped =
                mode === "sell" &&
                (item === equippedWeapon || item === equippedArmor)
                    ? " [EQUIPPED - CANNOT SELL]"
                    : "";

            const number = index < 9 ? `${index + 1}. ` : "   ";

            const quantity = mode === "sell" && item.quantity > 1
                ? ` x${item.quantity}`
                : "";

            return `${number}${item.name}${quantity} - ${price} gold${equipped}`;
        });

        this.shopText.text =
            `${shop.name.toUpperCase()}\n` +
            `Mode: ${mode.toUpperCase()}\n\n` +
            `Your Gold: ${gold}\n\n` +
            (lines.length > 0 ? lines.join("\n") : "No items available") +
            `\n\nB - Buy | S - Sell\n` +
            `1-9 - Select item\n` +
            `ESC - Leave`;
    }

    public hideShop(): void {
        this.shopText.visible = false;
    }
}