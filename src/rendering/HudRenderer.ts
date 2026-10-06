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

        this.inventoryText = new Text({
            text: "",
            style: {
                fill: 0xffffff,
                fontSize: 18
            }
        });

        this.inventoryText.position.set(16, 130);
        this.inventoryText.visible = false;

        this.addChild(
            this.depthText,
            this.healthText,
            this.levelText,
            this.experienceText,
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

    public toggleInventory(items: Item[]): void {
        this.inventoryText.visible = !this.inventoryText.visible;

        if (!this.inventoryText.visible) {
            return;
        }

        if (items.length === 0) {
            this.inventoryText.text = "INVENTORY\n\nEmpty";
            return;
        }

        const itemLines = items.map(item => `${item.name} - Power ${item.power}`);

        this.inventoryText.text = `INVENTORY\n\n${itemLines.join("\n")}`;
    }
}