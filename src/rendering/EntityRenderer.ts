import { Graphics } from "pixi.js";
import { Entity } from "../entities/Entity";

export class EntityRenderer extends Graphics {
    private readonly tileSize = 16;

    constructor(
        private readonly entity: Entity
    ) {
        super();

        this.rect(
            2,
            2,
            this.tileSize - 4,
            this.tileSize - 4
        );

        this.fill(0xffffff);

        this.updatePosition();
    }

    public updatePosition(): void {
        this.position.set(
            this.entity.x * this.tileSize,
            this.entity.y * this.tileSize
        );
    }
}