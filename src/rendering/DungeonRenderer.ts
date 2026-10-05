import { Container, Graphics } from "pixi.js";
import { DungeonLevel } from "../dungeon/DungeonLevel";
import { TileType } from "../dungeon/Tile";

export class DungeonRenderer extends Container {
    private readonly tileSize = 16;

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
                        graphic.rect(0, 0, this.tileSize, this.tileSize);
                        graphic.fill(0x555555);
                        break;

                    case TileType.StairsUp:
                        graphic.rect(0, 0, this.tileSize, this.tileSize);
                        graphic.fill(0x4488ff);
                        break;

                    case TileType.StairsDown:
                        graphic.rect(0, 0, this.tileSize, this.tileSize);
                        graphic.fill(0xffaa00);
                        break;

                    default:
                        graphic.rect(0, 0, this.tileSize, this.tileSize);
                        graphic.fill(0x181818);
                        break;
                }

                graphic.position.set(
                    x * this.tileSize,
                    y * this.tileSize
                );

                this.addChild(graphic);
            }
        }
    }
}