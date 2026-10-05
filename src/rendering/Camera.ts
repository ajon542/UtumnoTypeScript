import { Container } from "pixi.js";
import { Entity } from "../entities/Entity";

export class Camera {
    private readonly tileSize = 16;

    constructor(
        private readonly world: Container,
        private readonly target: Entity
    ) {}

    public update(
        screenWidth: number,
        screenHeight: number
    ): void {
        const targetPixelX =
            this.target.x * this.tileSize +
            this.tileSize / 2;

        const targetPixelY =
            this.target.y * this.tileSize +
            this.tileSize / 2;

        this.world.position.set(
            Math.floor(screenWidth / 2 - targetPixelX),
            Math.floor(screenHeight / 2 - targetPixelY)
        );
    }
}