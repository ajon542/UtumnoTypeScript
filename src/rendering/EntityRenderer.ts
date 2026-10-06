import { Graphics } from "pixi.js";
import { Entity } from "../entities/Entity";
import { TILE_SIZE } from "../core/GameConfig";

export class EntityRenderer extends Graphics {

    constructor(
        private readonly entity: Entity,
        color: number
    ) {
        super();

        this.rect(
            2,
            2,
            TILE_SIZE - 4,
            TILE_SIZE - 4
        );

        this.fill(color);

        this.updatePosition();
    }

    public updatePosition(): void {
        this.position.set(
            this.entity.x * TILE_SIZE,
            this.entity.y * TILE_SIZE
        );
    }
}