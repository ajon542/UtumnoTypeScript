import { Container } from "pixi.js";
import { GroundItem } from "../entities/GroundItem";
import { EntityRenderer } from "./EntityRenderer";
import { TILE_SIZE } from "../core/GameConfig";

export class GroundItemRendererManager {
    private readonly renderers = new Map<GroundItem, EntityRenderer>();

    constructor(private readonly world: Container) {}

    public add(groundItem: GroundItem): void {
        const renderer = new EntityRenderer(groundItem, 0xc49a55, "assets/sprites/loot-bag.png", TILE_SIZE, TILE_SIZE);
        renderer.zIndex = groundItem.y;
        this.renderers.set(groundItem, renderer);
        this.world.addChild(renderer);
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
        for (const renderer of this.renderers.values()) renderer.destroy();
        this.renderers.clear();
    }
}
