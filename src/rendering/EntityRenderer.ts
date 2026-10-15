import { Assets, Container, Graphics, Sprite, Text } from "pixi.js";
import { Entity } from "../entities/Entity";
import { TILE_SIZE } from "../core/GameConfig";
export type Direction = "up" | "down" | "left" | "right";

export class EntityRenderer extends Container {

    private sprite?: Sprite;
    private readonly targetRing = new Graphics();
    private readonly healthBar = new Graphics();
    private readonly damageText = new Text({ text: "", style: { fill: 0xffe29b, fontSize: 18, fontWeight: "bold", stroke: { color: 0x1b1010, width: 3 } } });
    private damageTimeMs = 0;
    private hitTimeMs = 0;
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
        this.damageText.anchor.set(0.5, 1);
        this.damageText.position.set(TILE_SIZE / 2, -16);
        this.damageText.visible = false;
        this.addChild(this.targetRing, this.healthBar, this.damageText);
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
        this.healthBar.clear().rect(0, -12, TILE_SIZE, 6).fill(0x341b1b)
            .rect(0, -12, TILE_SIZE * fraction, 6).fill(color);
    }

    public showDamage(damage: number): void {
        this.damageText.text = damage > 0 ? `-${damage}` : "MISS";
        this.damageText.style.fill = damage > 0 ? 0xffe29b : 0xd5d5d5;
        this.damageText.visible = true;
        this.damageTimeMs = 650;
        this.hitTimeMs = 160;
    }

    public updateCombatEffects(deltaMs: number): void {
        this.damageTimeMs = Math.max(0, this.damageTimeMs - deltaMs);
        this.hitTimeMs = Math.max(0, this.hitTimeMs - deltaMs);
        this.damageText.visible = this.damageTimeMs > 0;
        this.damageText.y = -16 - (650 - this.damageTimeMs) * 0.025;
        this.damageText.alpha = Math.min(1, this.damageTimeMs / 200);
        if (this.sprite) this.sprite.tint = this.hitTimeMs > 0 ? 0xff8888 : 0xffffff;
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