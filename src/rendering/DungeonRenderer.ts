import { Assets, Container, Sprite } from "pixi.js";
import { TILE_SIZE } from "../core/GameConfig";
import { DungeonLevel } from "../dungeon/DungeonLevel";
import { Tile, TileType, VisibilityState } from "../dungeon/Tile";

export class DungeonRenderer extends Container {

    private readonly tileRenderers = new Map<Tile, Container>();

    constructor(private readonly level: DungeonLevel) {
        super();

        this.createTiles();
        this.updateVisibility(true);
    }

    private readonly visibilityTargets = new Map<Tile, number>();
    private readonly visibilityFadeMs = 140;

    public updateVisibility(immediate = false): void {
        for (const [tile, container] of this.tileRenderers) {
            const target = tile.visibility === VisibilityState.Unexplored
                ? 0
                : tile.visibility === VisibilityState.Explored ? 0.45 : 1;
            this.visibilityTargets.set(tile, target);

            if (immediate) {
                container.alpha = target;
                container.visible = target > 0;
            } else if (target > 0) {
                // Keep newly revealed tiles visible while they fade in.
                container.visible = true;
            }
        }
    }

    public updateVisibilityTween(deltaMs: number): void {
        const step = Math.min(Math.max(deltaMs, 0) / this.visibilityFadeMs, 1);
        for (const [tile, target] of this.visibilityTargets) {
            const container = this.tileRenderers.get(tile);
            if (!container || container.alpha === target) continue;
            const difference = target - container.alpha;
            // A fixed fade rate avoids resetting the transition on every move.
            const change = Math.min(Math.abs(difference), step);
            container.alpha += Math.sign(difference) * change;
            if (container.alpha <= 0 && target === 0) container.visible = false;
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
                    const stairTexture = Assets.get(tile.type === TileType.StairsUp
                        ? "assets/tiles/stairs-up.png"
                        : "assets/tiles/stairs-down.png");
                    const stairs = new Sprite(stairTexture);
                    stairs.width = TILE_SIZE;
                    stairs.height = TILE_SIZE;
                    container.addChild(stairs);
                }

                this.tileRenderers.set(tile, container);
                this.addChild(container);
            }
        }
    }
}