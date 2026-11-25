import { Container } from "pixi.js";
import { GroundItem } from "../entities/GroundItem";
import { EntityRenderer } from "./EntityRenderer";
import { TILE_SIZE } from "../core/GameConfig";
import { DungeonLevel } from "../dungeon/DungeonLevel";
import { VisibilityState } from "../dungeon/Tile";

export class GroundItemRendererManager {
    private readonly renderers = new Map<GroundItem, EntityRenderer>();

    private level: DungeonLevel | null = null;
    constructor(private readonly world: Container) {}

    public setLevel(level: DungeonLevel): void { this.level = level; this.updateVisibility(level); }
    public updateVisibility(level: DungeonLevel, blind = false): void {
        for (const [item, renderer] of this.renderers) {
            renderer.visible = (!blind && item.isDetected) || level.getTile(item.x, item.y)?.visibility === VisibilityState.Visible;
        }
    }

    public add(groundItem: GroundItem): void {
        const renderer = new EntityRenderer(groundItem, 0xc49a55, "assets/sprites/loot-bag.png", TILE_SIZE, TILE_SIZE);
        // Ground loot is below actors on the same row, independent of insertion order.
        renderer.zIndex = groundItem.y - 0.25;
        this.renderers.set(groundItem, renderer);
        this.world.addChild(renderer);
        renderer.visible = groundItem.isDetected || this.level?.getTile(groundItem.x, groundItem.y)?.visibility === VisibilityState.Visible;
    }

    public remove(groundItem: GroundItem): void {
        const renderer = this.renderers.get(groundItem);
        if (!renderer) return;
        this.world.removeChild(renderer);
        renderer.destroy();
        this.renderers.delete(groundItem);
    }

    public clear(): void {
        // Called after Game has cleared the world during a level transition.
        for (const renderer of this.renderers.values()) {
            this.world.removeChild(renderer);
            renderer.destroy({ children: true });
        }
        this.renderers.clear();
        this.level = null;
    }
}
