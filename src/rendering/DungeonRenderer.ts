import { Container, Graphics } from "pixi.js";
import { DungeonLevel } from "../dungeon/DungeonLevel";
import { TileType } from "../dungeon/Tile";
import { TILE_SIZE } from "../core/GameConfig";

export class DungeonRenderer extends Container {

    constructor(level: DungeonLevel) {
        super();

        this.renderLevel(level);
    }

    private renderLevel(level: DungeonLevel): void {
        for (let y = 0; y < level.height; y++) {
            for (let x = 0; x < level.width; x++) {
                const tile = level.getTile(x, y);

                if (!tile) {
                    continue;
                }

                const graphic = new Graphics();

                switch (tile.type) {
                    case TileType.Floor:
                        graphic.rect(0, 0, TILE_SIZE, TILE_SIZE);
                        graphic.fill(0x555555);
                        break;

                    case TileType.StairsUp:
                        graphic.rect(0, 0, TILE_SIZE, TILE_SIZE);
                        graphic.fill(0x4488ff);
                        break;

                    case TileType.StairsDown:
                        graphic.rect(0, 0, TILE_SIZE, TILE_SIZE);
                        graphic.fill(0xffaa00);
                        break;

                    default:
                        graphic.rect(0, 0, TILE_SIZE, TILE_SIZE);
                        graphic.fill(0x181818);
                        break;
                }

                graphic.position.set(
                    x * TILE_SIZE,
                    y * TILE_SIZE
                );

                this.addChild(graphic);
            }
        }
    }
}