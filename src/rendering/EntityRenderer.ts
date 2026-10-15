import { Assets, Container, Graphics, Sprite } from "pixi.js";
import { Entity } from "../entities/Entity";
import { TILE_SIZE } from "../core/GameConfig";
export type Direction = "up" | "down" | "left" | "right";

export class EntityRenderer extends Container {

    private sprite?: Sprite;
    private readonly targetRing = new Graphics();
    private readonly healthBar = new Graphics();
    private recoilTimeMs = 0;
    private recoilX = 0;
    private recoilY = 0;
    private readonly recoilDurationMs = 140;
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

        this.targetRing.circle(TILE_SIZE / 2, TILE_SIZE / 2, TILE_SIZE * 0.43).stroke({ color: 0xff4444, width: 3 });
        this.targetRing.visible = false;
        this.healthBar.visible = false;
        this.addChild(this.targetRing, this.healthBar);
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

    public setTargeted(targeted: boolean): void {
        this.targetRing.visible = targeted;
    }

    public setHealthBar(health: number, maxHealth: number, show: boolean): void {
        this.healthBar.visible = show;
        if (!show) return;
        const fraction = Math.max(0, Math.min(1, health / Math.max(1, maxHealth)));
        const color = fraction > 0.6 ? 0x39b76d : fraction > 0.3 ? 0xe8a33d : 0xe04a4a;
        // The player sprite extends above its tile; keep the bar above the head.
        const barY = this.isPlayerSprite ? -24 : -12;
        this.healthBar.clear().rect(0, barY, TILE_SIZE, 6).fill(0x341b1b)
            .rect(0, barY, TILE_SIZE * fraction, 6).fill(color);
    }

    public showHit(attackerX: number, attackerY: number): void {
        const dx = this.entity.x - attackerX;
        const dy = this.entity.y - attackerY;
        const length = Math.hypot(dx, dy) || 1;
        this.recoilX = dx / length;
        this.recoilY = dy / length;
        this.recoilTimeMs = this.recoilDurationMs;
    }

    public updateCombatEffects(deltaMs: number): void {
        this.recoilTimeMs = Math.max(0, this.recoilTimeMs - deltaMs);
        if (!this.sprite) return;
        const progress = 1 - this.recoilTimeMs / this.recoilDurationMs;
        const offset = this.recoilTimeMs > 0 ? Math.sin(progress * Math.PI) * 5 : 0;
        this.sprite.position.set(
            TILE_SIZE / 2 + this.recoilX * offset,
            TILE_SIZE + (this.isPlayerSprite ? 4 : 0) + this.recoilY * offset
        );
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