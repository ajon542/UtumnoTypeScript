import { Container, Graphics } from "pixi.js";
import { TILE_SIZE } from "../core/GameConfig";
import { DungeonLevel } from "../dungeon/DungeonLevel";
import {
    Tile,
    TileType,
    VisibilityState
} from "../dungeon/Tile";

export class DungeonRenderer extends Container {
    private readonly tileGraphics =
        new Map<Tile, Graphics>();

    constructor(
        private readonly level: DungeonLevel
    ) {
        super();

        this.createTiles();
        this.updateVisibility();
    }

    public updateVisibility(): void {
        for (const [tile, graphic] of this.tileGraphics) {
            this.renderTile(graphic, tile);
        }
    }

    private createTiles(): void {
        for (let y = 0; y < this.level.height; y++) {
            for (let x = 0; x < this.level.width; x++) {
                const tile = this.level.getTile(x, y);

                if (!tile) {
                    continue;
                }

                const graphic = new Graphics();

                graphic.position.set(
                    x * TILE_SIZE,
                    y * TILE_SIZE
                );

                this.tileGraphics.set(tile, graphic);

                this.addChild(graphic);
            }
        }
    }

    private renderTile(
        graphic: Graphics,
        tile: Tile
    ): void {
        graphic.clear();

        if (
            tile.visibility ===
            VisibilityState.Unexplored
        ) {
            return;
        }

        graphic.rect(
            0,
            0,
            TILE_SIZE,
            TILE_SIZE
        );

        if (
            tile.visibility ===
            VisibilityState.Explored
        ) {
            graphic.fill(this.getExploredColor(tile));
            return;
        }

        graphic.fill(this.getVisibleColor(tile));
    }

    private getVisibleColor(tile: Tile): number {
        switch (tile.type) {
            case TileType.Floor:
                return 0x555555;

            case TileType.StairsUp:
                return 0x4488ff;

            case TileType.StairsDown:
                return 0xffaa00;

            default:
                return 0x181818;
        }
    }

    private getExploredColor(tile: Tile): number {
        switch (tile.type) {
            case TileType.Floor:
                return 0x282828;

            case TileType.StairsUp:
                return 0x224477;

            case TileType.StairsDown:
                return 0x775500;

            default:
                return 0x101010;
        }
    }
}