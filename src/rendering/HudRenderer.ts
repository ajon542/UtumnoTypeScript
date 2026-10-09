import { Container, Text } from "pixi.js";
import { Item } from "../items/Item";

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
            this.inventoryText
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

            return `${number}${item.name} - Power ${item.power}${equipped}`;
        });

        this.inventoryText.text =
            `INVENTORY (1-9 to equip)\n\n${itemLines.join("\n")}`;
    }

    public setGold(gold: number): void {
        this.goldText.text = `GOLD: ${gold}`;
    }
}