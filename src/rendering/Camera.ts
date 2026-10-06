import { Container } from "pixi.js";
import { Entity } from "../entities/Entity";
import { TILE_SIZE } from "../core/GameConfig";

export class Camera {

    constructor(
        private readonly world: Container,
        private readonly target: Entity
    ) {}

    public update(
        screenWidth: number,
        screenHeight: number
    ): void {
        const targetPixelX =
            this.target.x * TILE_SIZE +
            TILE_SIZE / 2;

        const targetPixelY =
            this.target.y * TILE_SIZE +
            TILE_SIZE / 2;

        this.world.position.set(
            Math.floor(screenWidth / 2 - targetPixelX),
            Math.floor(screenHeight / 2 - targetPixelY)
        );
    }
}