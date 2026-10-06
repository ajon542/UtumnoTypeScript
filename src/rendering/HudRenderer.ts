import { Container, Text } from "pixi.js";

export class HudRenderer extends Container {
    private readonly depthText: Text;
    private readonly healthText: Text;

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

        this.addChild(
            this.depthText,
            this.healthText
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
}