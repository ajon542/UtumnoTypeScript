import { Container } from "pixi.js";
import { TILE_SIZE } from "../core/GameConfig";
import { DungeonLevel } from "../dungeon/DungeonLevel";
import { VisibilityState } from "../dungeon/Tile";
import { TreasureChest } from "../entities/TreasureChest";
import { EntityRenderer } from "./EntityRenderer";

export class TreasureChestRendererManager {
    private readonly renderers = new Map<TreasureChest, EntityRenderer>();

    constructor(private readonly world: Container) {}

    public add(chest: TreasureChest, level: DungeonLevel): void {
        const renderer = new EntityRenderer(
            chest,
            0xb8860b,
            "assets/sprites/treasure-chest.png",
            TILE_SIZE * 1.5,
            TILE_SIZE * 1.5
        );
        renderer.zIndex = chest.y;
        renderer.visible = chest.detected || level.getTile(chest.x, chest.y)?.visibility === VisibilityState.Visible;
        this.renderers.set(chest, renderer);
        this.world.addChild(renderer);
    }

    public remove(chest: TreasureChest): void {
        const renderer = this.renderers.get(chest);
        if (!renderer) return;
        this.world.removeChild(renderer);
        renderer.destroy();
        this.renderers.delete(chest);
    }

    public updateVisibility(level: DungeonLevel, blind = false): void {
        for (const [chest, renderer] of this.renderers) {
            renderer.visible = (!blind && chest.detected) || level.getTile(chest.x, chest.y)?.visibility === VisibilityState.Visible;
        }
    }

    public clear(): void {
        for (const renderer of this.renderers.values()) {
            this.world.removeChild(renderer);
            renderer.destroy();
        }
        this.renderers.clear();
    }
}