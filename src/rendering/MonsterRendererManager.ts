import { Container } from "pixi.js";
import { DungeonLevel } from "../dungeon/DungeonLevel";
import { VisibilityState } from "../dungeon/Tile";
import { Monster, MonsterType } from "../entities/Monster";
import { TILE_SIZE } from "../core/GameConfig";
import { Direction, EntityRenderer } from "./EntityRenderer";

export class MonsterRendererManager {
    private readonly renderers = new Map<Monster, EntityRenderer>();

    constructor(private readonly world: Container) {}

    public initialize(monsters: Monster[], level: DungeonLevel): void {
        this.renderers.clear();
        for (const monster of monsters) {
            const spritePath = `assets/sprites/${MonsterType[monster.type].toLowerCase()}-down.png`;
            const size = monster.type === MonsterType.Rat
                ? TILE_SIZE
                : monster.type === MonsterType.Goblin
                    ? TILE_SIZE * 1.5
                    : TILE_SIZE * 2;
            const renderer = new EntityRenderer(monster, this.getMonsterColor(monster), spritePath, size, size);
            renderer.zIndex = monster.y;
            this.renderers.set(monster, renderer);
            this.world.addChild(renderer);
        }
        this.updateVisibility(monsters, level);
    }

    public update(
        monsters: Monster[],
        previousPositions: ReadonlyMap<Monster, { x: number; y: number }>,
        level: DungeonLevel
    ): void {
        for (const monster of monsters) {
            const renderer = this.renderers.get(monster);
            if (!renderer) continue;
            const previous = previousPositions.get(monster);
            if (previous) {
                let direction: Direction | undefined;
                if (monster.x > previous.x) direction = "right";
                else if (monster.x < previous.x) direction = "left";
                else if (monster.y > previous.y) direction = "down";
                else if (monster.y < previous.y) direction = "up";
                if (direction) renderer.setDirection(direction);
            }
            if (previous && (monster.x !== previous.x || monster.y !== previous.y)) {
                const distance = Math.abs(monster.x - previous.x) + Math.abs(monster.y - previous.y);
                if (distance === 1) {
                    // A monster may act only every N AI ticks (rats: 2).
                    // Match the visual travel time to its actual action cadence,
                    // not the global 500 ms AI tick, to avoid a stop-start gait.
                    renderer.tweenToEntity(500 * monster.actionInterval);
                } else {
                    // Teleports should not slide across the dungeon.
                    renderer.updatePosition();
                }
            }
            renderer.zIndex = monster.y;
        }
        this.updateVisibility(monsters, level);
    }

    public updateTweens(deltaMs: number): void {
        for (const renderer of this.renderers.values()) {
            renderer.updateTween(deltaMs);
        }
    }

    public updateVisibility(monsters: Monster[], level: DungeonLevel): void {
        for (const monster of monsters) {
            const renderer = this.renderers.get(monster);
            if (!renderer) continue;
            const tile = level.getTile(monster.x, monster.y);
            renderer.visible = tile?.visibility === VisibilityState.Visible;
        }
    }

    public updateCombatEffects(deltaMs: number, target: Monster | null): void {
        for (const [monster, renderer] of this.renderers) {
            renderer.setTargeted(monster === target);
            renderer.setHealthBar(monster.health, monster.maxHealth, monster === target || monster.health < monster.maxHealth);
            renderer.updateCombatEffects(deltaMs);
        }
    }

    public showHit(monster: Monster, attackerX: number, attackerY: number): void {
        this.renderers.get(monster)?.showHit(attackerX, attackerY);
    }

    public remove(monster: Monster): void {
        const renderer = this.renderers.get(monster);
        if (!renderer) return;
        this.world.removeChild(renderer);
        renderer.destroy();
        this.renderers.delete(monster);
    }

    private getMonsterColor(monster: Monster): number {
        switch (monster.type) {
            case MonsterType.Rat: return 0xcc3333;
            case MonsterType.Goblin: return 0x33aa44;
            case MonsterType.Orc: return 0x8b4513;
        }
    }
}
