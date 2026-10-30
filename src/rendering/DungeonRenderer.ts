import { Assets, Container, Graphics, Sprite } from "pixi.js";
import { TILE_SIZE } from "../core/GameConfig";
import { DungeonLevel } from "../dungeon/DungeonLevel";
import { Tile, TileType, VisibilityState } from "../dungeon/Tile";

export class DungeonRenderer extends Container {

    private readonly tileRenderers = new Map<Tile, Container>();
    private readonly wallDebug = new Container();
    private static showWallDebug = false;
    private static debugKeyInstalled = false;
    private static readonly activeRenderers = new Set<DungeonRenderer>();

    constructor(private readonly level: DungeonLevel) {
        super();

        this.createTiles();
        this.addChild(this.wallDebug);
        DungeonRenderer.activeRenderers.add(this);
        if (!DungeonRenderer.debugKeyInstalled) {
            DungeonRenderer.debugKeyInstalled = true;
            window.addEventListener("keydown", event => {
                if (event.code !== "F8") return;
                event.preventDefault();
                DungeonRenderer.showWallDebug = !DungeonRenderer.showWallDebug;
                for (const renderer of DungeonRenderer.activeRenderers) {
                    renderer.wallDebug.visible = DungeonRenderer.showWallDebug;
                }
            });
        }
        this.wallDebug.visible = DungeonRenderer.showWallDebug;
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

    public override destroy(options?: Parameters<Container["destroy"]>[0]): void {
        DungeonRenderer.activeRenderers.delete(this);
        super.destroy(options);
    }

    // Only walls touching walkable dungeon tiles are drawn; others form the black void.
    // Only exposed masonry is drawn; solid interior walls remain hidden.
    private isVisibleWall(x: number, y: number): boolean {
        const tile = this.level.getTile(x, y);
        if (!tile || tile.type !== TileType.Wall) return false;
        return [[-1, 0], [1, 0], [0, -1], [0, 1]].some(([dx, dy]) => {
            const neighbor = this.level.getTile(x + dx, y + dy);
            return neighbor != null && neighbor.type !== TileType.Wall;
        });
    }

    private createTiles(): void {
        const floorTexture = Assets.get("assets/tiles/floor.png");
        // Brick masonry texture; floor contact shadows provide depth without outlines.
        const wallTexture = Assets.get("assets/tiles/wall-edge-0.png");
        // 8x8-tile weathering fields. Neighbouring room tiles sample adjacent
        // pieces of the same field, so cracks and discoloration cross grout.
        const weather = Array.from({ length: 4 }, (_, group) =>
            Array.from({ length: 64 }, (_, i) =>
                Assets.get(`assets/tiles/weather-${group}-${i}.png`)));


        for (let y = 0; y < this.level.height; y++) {
            for (let x = 0; x < this.level.width; x++) {
                const tile = this.level.getTile(x, y);

                if (!tile) {
                    continue;
                }

                if (tile.type === TileType.Wall && !this.isVisibleWall(x, y)) {
                    continue;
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
                let wallMask = 0;

                switch (tile.type) {
                    case TileType.Floor:
                    case TileType.StairsUp:
                    case TileType.StairsDown:
                        texture = floorTexture;
                        break;

                    case TileType.Wall: {
                        // N=1, E=2, S=4, W=8. Calculate the entire exposed
                        // boundary once, then render it independently of the bricks.
                        // Distinguish solid-but-culled walls from actual exposed space.
                        // A neighboring solid wall never creates a new rim, even when
                        // that neighbor is intentionally not rendered.
                        const open = (nx: number, ny: number): boolean => {
                            const neighbor = this.level.getTile(nx, ny);
                            return neighbor === undefined || neighbor.type !== TileType.Wall;
                        };
                        wallMask = (open(x, y - 1) ? 1 : 0)
                            | (open(x + 1, y) ? 2 : 0)
                            | (open(x, y + 1) ? 4 : 0)
                            | (open(x - 1, y) ? 8 : 0);
                        texture = wallTexture;
                        break;
                    }
                }

                const sprite = new Sprite(texture);
                sprite.width = TILE_SIZE;
                sprite.height = TILE_SIZE;

                container.addChild(sprite);

                if (tile.type === TileType.Floor ||
                    tile.type === TileType.StairsUp || tile.type === TileType.StairsDown) {
                    // Choose one field per 8x8 tile region, with continuous
                    // artwork inside each region. Stable across redraws.
                    const rx = Math.floor(x / 8);
                    const ry = Math.floor(y / 8);
                    const group = ((Math.imul(rx, 73856093) ^
                        Math.imul(ry, 19349663)) >>> 0) % 4;
                    const part = ((y % 8) * 8) + (x % 8);
                    const overlay = new Sprite(weather[group][part]);
                    overlay.width = TILE_SIZE;
                    overlay.height = TILE_SIZE;
                    container.addChild(overlay);
                }


                // A small silhouette bevel only at masonry corners facing the
                // black void. Do not touch floor-facing corners or internal joins.
                // This is an opaque void-coloured cutout, not a grey outline.
                if (tile.type === TileType.Wall) {
                    const voidAt = (nx: number, ny: number): boolean => {
                        const neighbor = this.level.getTile(nx, ny);
                        return neighbor === undefined ||
                            (neighbor.type === TileType.Wall && !this.isVisibleWall(nx, ny));
                    };
                    const bevel = 4;
                    const t = TILE_SIZE;
                    const cut = new Graphics();
                    if (voidAt(x - 1, y) && voidAt(x, y - 1) && voidAt(x - 1, y - 1))
                        cut.poly([0, 0, bevel, 0, 0, bevel]).fill(0x000000);
                    if (voidAt(x + 1, y) && voidAt(x, y - 1) && voidAt(x + 1, y - 1))
                        cut.poly([t, 0, t - bevel, 0, t, bevel]).fill(0x000000);
                    if (voidAt(x - 1, y) && voidAt(x, y + 1) && voidAt(x - 1, y + 1))
                        cut.poly([0, t, bevel, t, 0, t - bevel]).fill(0x000000);
                    if (voidAt(x + 1, y) && voidAt(x, y + 1) && voidAt(x + 1, y + 1))
                        cut.poly([t, t, t - bevel, t, t, t - bevel]).fill(0x000000);
                    container.addChild(cut);
                }

                // Dimensional masonry: no bright frame around the tiles.
                // Use restrained contact shadows on the FLOOR, so the wall
                // texture remains continuous through corners and junctions.
                if (tile.type !== TileType.Wall) {
                    const solid = (nx: number, ny: number): boolean =>
                        this.level.getTile(nx, ny)?.type === TileType.Wall;
                    const shadow = new Graphics();
                    const t = TILE_SIZE;
                    // Soft 3-step contact shadows. Neighboring strips touch
                    // naturally, without corner caps or outlined rectangles.
                    const strips = [
                        { inset: 0, thickness: 2, alpha: 0.27 },
                        { inset: 2, thickness: 2, alpha: 0.15 },
                        { inset: 4, thickness: 2, alpha: 0.07 },
                    ];
                    for (const { inset, thickness, alpha } of strips) {
                        if (solid(x, y - 1)) shadow.rect(0, inset, t, thickness).fill({ color: 0x050708, alpha });
                        if (solid(x, y + 1)) shadow.rect(0, t - inset - thickness, t, thickness).fill({ color: 0x050708, alpha });
                        if (solid(x - 1, y)) shadow.rect(inset, 0, thickness, t).fill({ color: 0x050708, alpha });
                        if (solid(x + 1, y)) shadow.rect(t - inset - thickness, 0, thickness, t).fill({ color: 0x050708, alpha });
                    }
                    container.addChild(shadow);
                }

                if (tile.type === TileType.Wall && wallMask !== 0) {
                    // F8 diagnostic: cyan = floor-facing rim, red = map boundary.
                    // Hidden neighboring walls are deliberately never rimmed.
                    const debug = new Graphics();
                    debug.position.set(x * TILE_SIZE, y * TILE_SIZE);
                    const mark = (bit: number, nx: number, ny: number, side: number): void => {
                        if (!(wallMask & bit)) return;
                        const neighbor = this.level.getTile(nx, ny);
                        const color = neighbor === undefined ? 0xff5757 : 0x34e6ed;
                        if (side === 0) debug.rect(4, 0, TILE_SIZE - 8, 2).fill(color);
                        if (side === 1) debug.rect(TILE_SIZE - 2, 4, 2, TILE_SIZE - 8).fill(color);
                        if (side === 2) debug.rect(4, TILE_SIZE - 2, TILE_SIZE - 8, 2).fill(color);
                        if (side === 3) debug.rect(0, 4, 2, TILE_SIZE - 8).fill(color);
                    };
                    mark(1, x, y - 1, 0);
                    mark(2, x + 1, y, 1);
                    mark(4, x, y + 1, 2);
                    mark(8, x - 1, y, 3);
                    this.wallDebug.addChild(debug);
                }

                if (tile.type === TileType.StairsUp || tile.type === TileType.StairsDown) {
                    const stairs = new Sprite(Assets.get(tile.type === TileType.StairsUp
                        ? "assets/tiles/stairs-up.png"
                        : "assets/tiles/stairs-down.png"));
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