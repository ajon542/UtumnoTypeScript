import { Container, Text } from "pixi.js";

export class HudRenderer extends Container {
    private readonly depthText: Text;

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

        this.addChild(this.depthText);
    }

    public setDepth(depth: number): void {
        this.depthText.text = `DEPTH: ${depth}`;
    }
}