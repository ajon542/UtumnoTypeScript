import { Container } from "pixi.js";
import { Entity } from "../entities/Entity";
import { TILE_SIZE } from "../core/GameConfig";

export class Camera {

    private readonly zoom = 2;

    constructor(
        private readonly world: Container,
        private readonly target: Entity,
        private readonly visualPosition?: () => { x: number; y: number }
    ) {
        this.world.scale.set(this.zoom);
    }

    public update(
        screenWidth: number,
        screenHeight: number
    ): void {
        const visual = this.visualPosition?.();
        const targetPixelX = (visual?.x ?? this.target.x * TILE_SIZE) + TILE_SIZE / 2;
        const targetPixelY = (visual?.y ?? this.target.y * TILE_SIZE) + TILE_SIZE / 2;

        this.world.position.set(
            Math.floor(screenWidth / 2 - targetPixelX * this.zoom),
            Math.floor(screenHeight / 2 - targetPixelY * this.zoom)
        );
    }
}