import { Assets, Container, Graphics, Sprite } from "pixi.js";
import { Entity } from "../entities/Entity";
import { TILE_SIZE } from "../core/GameConfig";
export type Direction = "up" | "down" | "left" | "right";

export class EntityRenderer extends Container {

    private sprite?: Sprite;
    private moveStartX = 0;
    private moveStartY = 0;
    private moveElapsedMs = 0;
    private moveDurationMs = 0;
    private direction: Direction = "down";
    private spritePath?: string;
    private readonly isPlayerSprite: boolean;

    constructor(
        private readonly entity: Entity,
        color: number,
        spritePath?: string,
        spriteWidth = TILE_SIZE * 2,
        spriteHeight = 48
    ) {
        super();
        this.isPlayerSprite = spritePath === "assets/sprites/player.png";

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

    public tweenToEntity(durationMs: number): void {
        this.moveStartX = this.position.x;
        this.moveStartY = this.position.y;
        this.moveElapsedMs = 0;
        this.moveDurationMs = durationMs;
    }

    public updateTween(deltaMs: number): void {
        if (this.moveDurationMs <= 0) return;
        this.moveElapsedMs = Math.min(this.moveElapsedMs + deltaMs, this.moveDurationMs);
        const t = this.moveElapsedMs / this.moveDurationMs;
        // Linear interpolation keeps the visual speed consistent between tiles.
        this.position.set(
            this.moveStartX + (this.entity.x * TILE_SIZE - this.moveStartX) * t,
            this.moveStartY + (this.entity.y * TILE_SIZE - this.moveStartY) * t
        );
        if (t === 1) this.moveDurationMs = 0;
    }

    public setDirection(direction: Direction): void {
        if (!this.sprite || !this.spritePath) {
            return;
        }

        if (this.direction === direction) {
            return;
        }

        if (this.isPlayerSprite) {
            // The current player art is a single front-facing image.
            // Mirror it for horizontal travel until directional assets exist.
            this.direction = direction;
            this.sprite.scale.x = direction === "left" ? -Math.abs(this.sprite.scale.x) : Math.abs(this.sprite.scale.x);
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