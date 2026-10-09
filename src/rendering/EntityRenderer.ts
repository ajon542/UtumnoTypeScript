import { Assets, Container, Graphics, Sprite } from "pixi.js";
import { Entity } from "../entities/Entity";
import { TILE_SIZE } from "../core/GameConfig";
export type Direction = "up" | "down" | "left" | "right";

export class EntityRenderer extends Container {

    private sprite?: Sprite;
    private direction: Direction = "down";
    private spritePath?: string;

    constructor(
        private readonly entity: Entity,
        color: number,
        spritePath?: string,
        spriteWidth = TILE_SIZE * 2,
        spriteHeight = 48
    ) {
        super();

        if (spritePath) {
            this.spritePath = spritePath;
            this.sprite = new Sprite(Assets.get(spritePath));
            const sprite = this.sprite;

            sprite.width = spriteWidth;
            sprite.height = spriteHeight;
            sprite.anchor.set(0.5, 1);
            sprite.position.set(
                TILE_SIZE / 2,
                TILE_SIZE + (spritePath === "assets/sprites/player.png" ? 4 : 0)
            );

            this.addChild(sprite);
        } else {
            const graphics = new Graphics();

            graphics.rect(2, 2, TILE_SIZE - 4, TILE_SIZE - 4);
            graphics.fill(color);

            this.addChild(graphics);
        }

        this.updatePosition();
    }

    public updatePosition(): void {
        this.position.set(
            this.entity.x * TILE_SIZE,
            this.entity.y * TILE_SIZE
        );
    }

    public setDirection(direction: Direction): void {
        if (!this.sprite || !this.spritePath) {
            return;
        }

        if (this.direction === direction) {
            return;
        }

        const monsterType = this.spritePath.split("/").pop()?.split("-")[0];

        if (!monsterType || !["rat", "goblin", "orc"].includes(monsterType)) {
            return;
        }

        this.direction = direction;
        this.sprite.texture = Assets.get(
            `assets/sprites/${monsterType}-${direction}.png`
        );
    }
}