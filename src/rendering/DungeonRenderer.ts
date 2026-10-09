import { Assets, Container, Graphics, Sprite } from "pixi.js";
import { TILE_SIZE } from "../core/GameConfig";
import { DungeonLevel } from "../dungeon/DungeonLevel";
import { Tile, TileType, VisibilityState } from "../dungeon/Tile";

export class DungeonRenderer extends Container {

    private readonly tileRenderers = new Map<Tile, Container>();

    constructor(private readonly level: DungeonLevel) {
        super();

        this.createTiles();
        this.updateVisibility();
    }

    public updateVisibility(): void {
        for (const [tile, container] of this.tileRenderers) {
            container.visible = tile.visibility !== VisibilityState.Unexplored;

            if (!container.visible) {
                continue;
            }

            container.alpha = tile.visibility === VisibilityState.Explored ? 0.45 : 1;
        }
    }

    private createTiles(): void {
        const floorTexture = Assets.get("assets/tiles/floor.png");
        const corridorTexture = Assets.get("assets/tiles/corridor.png");
        const wallTexture = Assets.get("assets/tiles/wall.png");

        for (let y = 0; y < this.level.height; y++) {
            for (let x = 0; x < this.level.width; x++) {
                const tile = this.level.getTile(x, y);

                if (!tile) {
                    continue;
                }

                if (tile.type === TileType.Wall) {
                    const neighbors = [
                        this.level.getTile(x - 1, y),
                        this.level.getTile(x + 1, y),
                        this.level.getTile(x, y - 1),
                        this.level.getTile(x, y + 1)
                    ];

                    const bordersFloor = neighbors.some(
                        neighbor => neighbor && neighbor.type !== TileType.Wall
                    );

                    if (!bordersFloor) {
                        continue;
                    }
                }

                const container = new Container();
                container.position.set(x * TILE_SIZE, y * TILE_SIZE);

                const isRoom = this.level.rooms.some(room =>
                    x >= room.x &&
                    x < room.x + room.width &&
                    y >= room.y &&
                    y < room.y + room.height
                );
                let texture = wallTexture;

                switch (tile.type) {
                    case TileType.Floor:
                    case TileType.StairsUp:
                    case TileType.StairsDown:
                        texture = isRoom ? floorTexture : corridorTexture;
                        break;

                    case TileType.Wall:
                        texture = wallTexture;
                        break;
                }

                const sprite = new Sprite(texture);
                sprite.width = TILE_SIZE;
                sprite.height = TILE_SIZE;

                container.addChild(sprite);

                if (tile.type === TileType.StairsUp || tile.type === TileType.StairsDown) {
                    const marker = new Graphics();
                    marker.rect(3, 3, TILE_SIZE - 6, TILE_SIZE - 6);
                    marker.fill(tile.type === TileType.StairsUp ? 0x4488ff : 0xffaa00);
                    container.addChild(marker);
                }

                this.tileRenderers.set(tile, container);
                this.addChild(container);
            }
        }
    }
}