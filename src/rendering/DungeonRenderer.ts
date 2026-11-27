import { Assets, Container, Graphics, Sprite, Texture } from "pixi.js";
import { TILE_SIZE } from "../core/GameConfig";
import { DungeonLevel } from "../dungeon/DungeonLevel";
import { Tile, TileType, VisibilityState } from "../dungeon/Tile";
import { TOWN_STAIR_HALF_WIDTH } from "../systems/StairFootprint";
import { TOWN_PATH_WEAR_TEXTURES } from "./TownTextureManifest";

export class DungeonRenderer extends Container {

    private readonly tileRenderers = new Map<Tile, Container>();
    private readonly ownedLightTextures: Texture[] = [];
    // Stair illustrations render above terrain, but inherit their anchor tile's fog state.
    private readonly stairRenderers = new Map<Tile, Sprite>();
    private readonly doorRenderers = new Map<Tile, { art: Graphics; type: TileType }>();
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

    // Per-light animation uses the existing frame update, with no new ticker or timers.
    private torchTimeMs = 0;
    private readonly torchGlowLayers: Array<{ sprite: Sprite; phase: number }> = [];
    private readonly townSmoke: Array<{ sprite: Graphics; x: number; y: number; phase: number }> = [];

    private readonly visibilityTargets = new Map<Tile, number>();
    private readonly visibilityFadeMs = 140;

    public updateVisibility(immediate = false): void {
        for (const [tile, container] of this.tileRenderers) {
            const target = tile.visibility === VisibilityState.Unexplored
                ? 0
                : tile.visibility === VisibilityState.Explored ? 0.45 : 1;
            this.visibilityTargets.set(tile, target);
            if (tile.visibility === VisibilityState.Visible) this.updateDoorArt(tile, container);
            const stair = this.stairRenderers.get(tile);
            if (stair) {
                if (immediate) {
                    stair.alpha = target;
                    stair.visible = target > 0;
                } else if (target > 0) {
                    stair.visible = true;
                }
            }

            if (immediate) {
                container.alpha = target;
                container.visible = target > 0;
            } else if (target > 0) {
                // Keep newly revealed tiles visible while they fade in.
                container.visible = true;
            }
        }
    }

    /** Provisional pixel-art overlay on the existing floor, sharing its fog. */
    private updateDoorArt(tile: Tile, container: Container): void {
        let entry = this.doorRenderers.get(tile);
        if (!tile.isDoor) {
            if (entry) { container.removeChild(entry.art); entry.art.destroy(); this.doorRenderers.delete(tile); }
            return;
        }
        if (entry?.type === tile.type) return;
        if (!entry) {
            entry = { art: new Graphics(), type: tile.type };
            this.doorRenderers.set(tile, entry);
            container.addChild(entry.art);
        }
        entry.type = tile.type;
        const g = entry.art;
        g.clear();
        const u = TILE_SIZE / 32;
        const rect = (x: number, y: number, w: number, h: number, color: number) =>
            g.rect(x*u,y*u,w*u,h*u).fill(color);
        const horizontal = this.level.getTile(tile.x-1,tile.y)?.type === TileType.Wall &&
            this.level.getTile(tile.x+1,tile.y)?.type === TileType.Wall;
        // The bar crosses the corridor, not its direction of travel.
        const bar = (x: number,y: number,w: number,h: number,color: number) =>
            horizontal ? rect(x,y,w,h,color) : rect(y,x,h,w,color);
        bar(1,10,4,12,0x3b3027); bar(27,10,4,12,0x3b3027);
        bar(2,11,2,10,0xa58c67); bar(28,11,2,10,0xa58c67);
        if (tile.type === TileType.DoorClosed) {
            bar(5,11,22,10,0x3a2519); bar(5,12,22,8,0x865335);
            for (const x of [10,16,22]) bar(x,12,1,8,0x52321e);
            bar(5,13,22,2,0x383c3e); bar(5,18,22,1,0x383c3e);
            bar(23,15,2,2,0xd5b26b);
        } else {
            bar(5,10,3,17,0x553721); bar(6,10,1,15,0xa07142);
        }
    }

    public updateVisibilityTween(deltaMs: number): void {
        this.torchTimeMs += Math.min(Math.max(deltaMs, 0), 100);
        const seconds = this.torchTimeMs / 1000;
        // Smooth, visibly perceptible firelight, without abrupt flashes.
        // Modulate the whole pre-rendered warm glow, keeping its radius and hue.
        const intensity = (phase: number): number => {
            const wave = 0.55 * Math.sin(seconds * 2.1 + phase)
                + 0.30 * Math.sin(seconds * 3.7 + phase * 1.41)
                + 0.15 * Math.sin(seconds * 5.3 + phase * 0.67);
            return 0.92 + 0.08 * wave; // subtle firelight flicker
        };
        for (const layer of this.torchGlowLayers) {
            layer.sprite.alpha = intensity(layer.phase);
        }
        for (const puff of this.townSmoke) {
            const cycle = ((seconds * 0.24 + puff.phase) % 1 + 1) % 1;
            puff.sprite.position.set(puff.x + Math.sin(seconds * 0.8 + puff.phase * 5) * 2 + cycle * 3,
                puff.y - cycle * 28);
            puff.sprite.alpha = Math.sin(cycle * Math.PI) * 0.82;
            puff.sprite.scale.set(0.6 + cycle * 0.9);
        }
        const step = Math.min(Math.max(deltaMs, 0) / this.visibilityFadeMs, 1);
        for (const [tile, target] of this.visibilityTargets) {
            const container = this.tileRenderers.get(tile);
            if (!container || container.alpha === target) continue;
            const difference = target - container.alpha;
            // A fixed fade rate avoids resetting the transition on every move.
            const change = Math.min(Math.abs(difference), step);
            container.alpha += Math.sign(difference) * change;
            if (container.alpha <= 0 && target === 0) container.visible = false;
            const stair = this.stairRenderers.get(tile);
            if (stair) {
                stair.alpha = container.alpha;
                stair.visible = container.visible;
            }
        }
    }

    public override destroy(options?: Parameters<Container["destroy"]>[0]): void {
        DungeonRenderer.activeRenderers.delete(this);
        super.destroy(options);
        for (const texture of this.ownedLightTextures) texture.destroy(true);
        this.ownedLightTextures.length = 0;
        this.tileRenderers.clear();
        this.stairRenderers.clear();
        this.doorRenderers.clear();
        this.visibilityTargets.clear();
        this.torchGlowLayers.length = 0;
        this.townSmoke.length = 0;
    }

    // Only walls touching walkable dungeon tiles are drawn; others form the black void.
    // Only exposed masonry is drawn; solid interior walls remain hidden.
    private isVisibleWall(x: number, y: number): boolean {
        const tile = this.level.getTile(x, y);
        if (!tile || tile.type !== TileType.Wall) return false;
        return [[-1, 0], [1, 0], [0, -1], [0, 1]].some(([dx, dy]) => {
            const neighbor = this.level.getTile(x + dx, y + dy);
            return neighbor != null && (neighbor.isWalkable || neighbor.isDoor);
        });
    }

    /** Select visible architectural ruins on room edges, without blocking the centre. */
    private dungeonRuins(): Map<string, string> {
        const placements = new Map<string, string>();
        if (this.level.depth === 0 || this.level.terrainStyle === "courtyard") return placements;
        const floor = (x: number, y: number): boolean =>
            this.level.getTile(x, y)?.type === TileType.Floor;
        const wall = (x: number, y: number): boolean =>
            this.level.getTile(x, y)?.type === TileType.Wall;
        const safe = (x: number, y: number): boolean => {
            if (!floor(x, y)) return false;
            for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) {
                const t = this.level.getTile(x + dx, y + dy);
                if (t?.type === TileType.StairsUp || t?.type === TileType.StairsDown) return false;
            }
            return true;
        };
        this.level.rooms.forEach((room, index) => {
            if (room.width < 5 || room.height < 5) return;
            const hash = (Math.imul(room.x + 29, 73856093) ^
                Math.imul(room.y + 13, 19349663) ^
                Math.imul(this.level.depth + index + 1, 83492791)) >>> 0;
            // Roughly two thirds of rooms receive one small ruin grouping.
            if (hash % 3 === 0) return;
            // Anchor the artwork fully inside the room. A tall column extends
            // upward from its base, so it needs more clearance above than rubble.
            const isColumn = (hash >>> 9) % 5 === 0;
            const candidates = [
                { x: room.x + 1, y: room.y + (isColumn ? 3 : 1), dx: 1, dy: 1 },
                { x: room.x + room.width - 2, y: room.y + (isColumn ? 3 : 1), dx: -1, dy: 1 },
                { x: room.x + 1, y: room.y + room.height - 2, dx: 1, dy: -1 },
                { x: room.x + room.width - 2, y: room.y + room.height - 2, dx: -1, dy: -1 },
            ];
            const clearFootprint = (x: number, y: number): boolean => {
                const top = isColumn ? 2 : 0;
                for (let yy = y - top; yy <= y; yy++) {
                    for (let xx = x - 1; xx <= x + 1; xx++) {
                        if (!safe(xx, yy)) return false;
                    }
                }
                return true;
            };
            const eligible = candidates.filter(c => clearFootprint(c.x, c.y));
            if (!eligible.length) return;
            const c = eligible[(hash >>> 5) % eligible.length];
            placements.set(`${c.x},${c.y}`,
                isColumn ? 'column-damaged' :
                (hash >>> 11) % 2 === 0 ? 'rubble-small' : 'rubble-large');
            // Keep one carefully positioned object per decorated room.
        });
        return placements;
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


        // Stable wall sconces. Lights are chosen once per dungeon, not per frame.
        // Every light touches a walkable floor tile; no map generation changes.
        const torches: Array<{ x: number; y: number }> = [];
        for (let ty = 1; ty < this.level.height - 1; ty++) {
            for (let tx = 1; tx < this.level.width - 1; tx++) {
                if (this.level.getTile(tx, ty)?.type !== TileType.Wall || !this.isVisibleWall(tx, ty)) continue;
                const walkable = [[0, 1], [0, -1], [1, 0], [-1, 0]].some(([dx, dy]) => {
                    const n = this.level.getTile(tx + dx, ty + dy);
                    return n != null && (n.isWalkable || n.isDoor);
                });
                if (!walkable) continue;
                const hash = (Math.imul(tx + 31, 73856093) ^ Math.imul(ty + 19, 19349663)) >>> 0;
                if (hash % 19 !== 0) continue;
                if (torches.some(t => (t.x - tx) ** 2 + (t.y - ty) ** 2 < 49)) continue;
                torches.push({ x: tx, y: ty });
            }
        }

        // Cast from the exposed face of each lantern, not the centre of its wall.
        // This prevents a sconce from illuminating the room behind its masonry.
        const lanternSources = torches.map(t => {
            const face = ([[0, 1], [0, -1], [1, 0], [-1, 0]] as const).find(([dx, dy]) => {
                const neighbor = this.level.getTile(t.x + dx, t.y + dy);
                return neighbor != null && (neighbor.isWalkable || neighbor.isDoor);
            }) ?? [0, 1] as const;
            return { x: t.x, y: t.y, dx: face[0], dy: face[1],
                sx: t.x + 0.5 + face[0] * 0.51,
                sy: t.y + 0.5 + face[1] * 0.51 };
        });
        const lightReaches = (source: typeof lanternSources[number], wx: number, wy: number): boolean => {
            const vx = wx - source.sx;
            const vy = wy - source.sy;
            // Only light the exposed side of the wall.
            if (vx * source.dx + vy * source.dy < -0.01) return false;
            const distance = Math.hypot(vx, vy);
            const steps = Math.ceil(distance * 5);
            for (let step = 1; step < steps; step++) {
                const fraction = step / steps;
                const tile = this.level.getTile(
                    Math.floor(source.sx + vx * fraction),
                    Math.floor(source.sy + vy * fraction));
                if (!tile || !tile.isWalkable) return false;
            }
            return true;
        };

        // Town-only welcoming shop lighting and signposted routes. Dungeon visuals stay untouched.
        const town = this.level.depth === 0;
        const courtyard = this.level.terrainStyle === "courtyard";
        const outdoor = town || courtyard;
        // The outdoor town is lit by the same warm lamps, with naturally darker
        // unlit earth; no changes to dungeon lighting or gameplay.

        const shops = town ? [
            { x: 10, y: 9, kind: "weapons" },
            { x: 30, y: 9, kind: "armour" },
            { x: 10, y: 22, kind: "general" },
            { x: 30, y: 22, kind: "alchemy" },
        ] : [];
        const pathTiles = new Set<string>();
        const townTerrain = outdoor ? {
            grass: Array.from({length: 64}, (_, i) => Assets.get(`assets/town/organic-${i}.png`)),
            dirt: Array.from({length: 12}, (_, i) => Assets.get(`assets/town/dirt-${i}.png`)),
            cobble: Array.from({length: 12}, (_, i) => Assets.get(`assets/town/cobble-${i}.png`)),
        } : null;
        // Static, source-free illumination on the town's main paths.
        // These are not physical torches and do not spawn flame sprites.
        const townAmbientPools = town ? [
            { x: 15, y: 13 }, { x: 25, y: 13 },
            { x: 14, y: 24 }, { x: 25, y: 24 },
        ] : [];
        if (town) {
            // Stone paths turn around the central square, never crossing building footprints.
            const segments = [
                [[19, 20], [19, 13], [10, 13], [10, 10]],
                [[19, 20], [21, 13], [30, 13], [30, 10]],
                [[19, 20], [14, 20], [14, 25], [10, 25], [10, 23]],
                [[19, 20], [25, 20], [25, 25], [30, 25], [30, 23]],
            ];
            for (const nodes of segments) {
                for (let i = 1; i < nodes.length; i++) {
                    const [ax, ay] = nodes[i - 1];
                    const [bx, by] = nodes[i];
                    const steps = Math.max(Math.abs(bx - ax), Math.abs(by - ay));
                    for (let n = 0; n <= steps; n++) {
                        const px = Math.round(ax + (bx - ax) * n / steps);
                        const py = Math.round(ay + (by - ay) * n / steps);
                        for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) {
                            if (Math.abs(dx) + Math.abs(dy) > 1) continue;
                            if (this.level.getTile(px + dx, py + dy)?.type === TileType.Floor)
                                pathTiles.add(`${px + dx},${py + dy}`);
                        }
                    }
                }
            }
            // Two sconces per doorway, on the front wall.
            for (const shop of shops) {
                torches.push({ x: shop.x - 2, y: shop.y }, { x: shop.x + 2, y: shop.y });
            }
        }

        if (courtyard) {
            // A broad cobbled oval, weathered edges and a grass perimeter. No
            // buildings or props alter the collision grid or the combat arena.
            const cx = (this.level.width - 1) / 2, cy = (this.level.height - 1) / 2;
            for (let y = 1; y < this.level.height - 1; y++) for (let x = 1; x < this.level.width - 1; x++) {
                if (((x-cx)/11)**2 + ((y-cy)/9)**2 <= 1) pathTiles.add(`${x},${y}`);
            }
        }
        const ruins = this.dungeonRuins();
        // Room membership is immutable for a generated floor. Build it once rather
        // than scanning every room for every rendered tile on every transition.
        const roomMask = new Uint8Array(this.level.width * this.level.height);
        for (const room of this.level.rooms) {
            for (let ry = Math.max(0, room.y); ry < Math.min(this.level.height, room.y + room.height); ry++) {
                for (let rx = Math.max(0, room.x); rx < Math.min(this.level.width, room.x + room.width); rx++) {
                    roomMask[ry * this.level.width + rx] = 1;
                }
            }
        }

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

                const isRoom = roomMask[y * this.level.width + x] !== 0;
                let texture = wallTexture;
                let wallMask = 0;

                switch (tile.stairFacing ? TileType.Wall : tile.type) {
                    case TileType.Floor:
                    case TileType.DoorClosed:
                    case TileType.DoorOpen:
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
                            return neighbor === undefined || neighbor.isWalkable || neighbor.isDoor;
                        };
                        wallMask = (open(x, y - 1) ? 1 : 0)
                            | (open(x + 1, y) ? 2 : 0)
                            | (open(x, y + 1) ? 4 : 0)
                            | (open(x - 1, y) ? 8 : 0);
                        texture = wallTexture;
                        break;
                    }
                }

                // Outside, the town uses living ground instead of dungeon flagstones.
                // Keep the route readable: cobbles on paths, soft dirt shoulders,
                // grass and earth elsewhere. All variants are deterministic.
                const townGround = outdoor && townTerrain && (
                    tile.type === TileType.Floor || tile.type === TileType.StairsUp || tile.type === TileType.StairsDown);
                if (townGround) {
                    const h = (Math.imul(x + 71, 73856093) ^ Math.imul(y + 17, 19349663)) >>> 0;
                    const onPath = pathTiles.has(`${x},${y}`);
                    const nearPath = !onPath && [[1,0],[-1,0],[0,1],[0,-1],[1,1],[-1,-1],[-1,1],[1,-1]]
                        .some(([dx,dy]) => pathTiles.has(`${x+dx},${y+dy}`));
                    // One continuous 8x8-tile weathering field: dirt is painted
                    // within the grass texture, never selected as whole square tiles.
                    // Adjacent tiles sample matching edges of the same field.
                    // Continuous organic grass under every path: the cobbles are a
                    // transparent, neighbor-aware overlay, not hard-edged floor tiles.
                    texture = townTerrain.grass[((y & 7) * 8) + (x & 7)];
                }
                const sprite = new Sprite(texture);
                sprite.width = TILE_SIZE;
                sprite.height = TILE_SIZE;

                container.addChild(sprite);
                if (townGround) {
                    // Each 3x3 path neighborhood selects a pre-rendered 32px
                    // weathered edge. The overlay contains partial cobbles that
                    // dissolve into the grass across tile boundaries.
                    const offsets = [[0,-1],[1,-1],[1,0],[1,1],[0,1],[-1,1],[-1,0],[-1,-1]];
                    let neighbors = 0;
                    for (let i = 0; i < offsets.length; i++) {
                        const [dx, dy] = offsets[i];
                        if (pathTiles.has(`${x + dx},${y + dy}`)) neighbors |= 1 << i;
                    }
                    const maskId = neighbors + (pathTiles.has(`${x},${y}`) ? 256 : 0);
                    if (maskId !== 0) {
                        const pathOverlay = new Sprite(Assets.get(`assets/town/path-blend-${maskId}.png`));
                        pathOverlay.width = TILE_SIZE;
                        pathOverlay.height = TILE_SIZE;
                        container.addChild(pathOverlay);
                        // A continuous, translucent weathering field breaks the
                        // repetitive brickwork with moss, dirt and missing grout.
                        // Apply it only to established path tiles, so grass edges
                        // keep their organic neighbor-aware blending.
                        if (pathTiles.has(`${x},${y}`)) {
                            const wear = new Sprite(Assets.get(TOWN_PATH_WEAR_TEXTURES[((y & 7) * 8) + (x & 7)]));
                            wear.width = TILE_SIZE;
                            wear.height = TILE_SIZE;
                            container.addChild(wear);
                        }
                    }
                }
                // Illustration-derived ground detail, with soft alpha edges.
                // These are actual painted clusters sampled from the approved
                // village artwork, not vector flowers or repetitive tile stamps.
                if (townGround && tile.type === TileType.Floor) {
                    const seed = (Math.imul(x + 113, 1597334677) ^ Math.imul(y + 47, 3812015801)) >>> 0;
                    const onWalkway = pathTiles.has(`${x},${y}`);
                    const byEntrance = shops.some(shop =>
                        Math.abs(x - shop.x) <= 2 && Math.abs(y - (shop.y + 1)) <= 2);
                    const nearStairs = town && Math.abs(x - 20) <= 2 && Math.abs(y - 20) <= 2;
                    if (!byEntrance && !nearStairs) {
                        if (!onWalkway && seed % 5 === 1) {
                            const detail = new Sprite(Assets.get(`assets/town/illustrated-grass-${seed % 12}.png`));
                            detail.width = TILE_SIZE * 2.5;
                            detail.height = TILE_SIZE * 2.5;
                            detail.x = -TILE_SIZE * .75 + ((seed >>> 8) % 9) - 4;
                            detail.y = -TILE_SIZE * .75 + ((seed >>> 13) % 9) - 4;
                            detail.alpha = .72;
                            container.addChild(detail);
                        } else if (onWalkway && seed % 13 === 2) {
                            const detail = new Sprite(Assets.get(`assets/town/illustrated-path-${seed % 6}.png`));
                            detail.width = TILE_SIZE * 1.35;
                            detail.height = TILE_SIZE * 1.35;
                            detail.x = -TILE_SIZE * .175;
                            detail.y = -TILE_SIZE * .175;
                            detail.alpha = .43;
                            container.addChild(detail);
                        }
                    }
                }

                if (tile.isWalkable || tile.isDoor) {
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
                    if (!outdoor) container.addChild(overlay);
                }


                if (tile.stairFacing) {
                    const kind = tile.type === TileType.StairsUp ? "up" : "down";
                    const stair = new Sprite(Assets.get(`assets/tiles/dungeon-stairs-${kind}-${tile.stairFacing.toLowerCase()}.png`));
                    stair.width = TILE_SIZE;
                    stair.height = TILE_SIZE;
                    container.addChild(stair);
                }

                // Continuous wall-occluded lighting, rasterized at sub-tile resolution.
                // A linear-filtered alpha texture removes the hard-edged Graphics rectangles
                // while preserving actual masonry occlusion and the established falloff.
                const cx = x + 0.5;
                const cy = y + 0.5;
                const near = lanternSources.filter(t => {
                    const dx = cx - (t.x + 0.5);
                    const dy = cy - (t.y + 0.5);
                    return dx * dx + dy * dy < 49;
                });
                if (near.length > 0) {
                    // 16x16 sub-tile lighting is linearly filtered when displayed.
                    // This reduces ray casts by 56% versus the former 24x24 grid,
                    // retaining wall occlusion, radius, colour and falloff.
                    // Full 198x66 dungeons contain several times more illuminated
                    // tiles; use a smaller linearly filtered light mask there.
                    // Town and compact maps retain the original quality.
                    const resolution = this.level.width >= 150 ? 10 : 16;
                    const canvas = document.createElement("canvas");
                    canvas.width = resolution;
                    canvas.height = resolution;
                    const context = canvas.getContext("2d");
                    if (context) {
                        const pixels = context.createImageData(resolution, resolution);
                        let lit = false;
                        for (let py = 0; py < resolution; py++) {
                            for (let px = 0; px < resolution; px++) {
                                const wx = x + (px + 0.5) / resolution;
                                const wy = y + (py + 0.5) / resolution;
                                let strength = 0;
                                // Fast lighting: one occlusion ray per texel/light instead of
                                // 4-13 nearly identical rays. Keep wall occlusion,
                                // radius, colour and falloff unchanged.
                                // This trades sub-texel edge antialiasing for dramatically
                                // faster synchronous dungeon transitions.
                                for (const t of near) {
                                    const dx = wx - t.sx;
                                    const dy = wy - t.sy;
                                    const distanceSquared = dx * dx + dy * dy;
                                    if (distanceSquared >= 6.2 * 6.2) continue;
                                    if (!lightReaches(t, wx, wy)) continue;
                                    const dist = Math.sqrt(distanceSquared);
                                    strength += 4 * Math.max(0, 1 - dist / 6.2) ** 1.5;
                                }
                                const alpha = Math.min(0.28, strength * 0.08);
                                const offset = (py * resolution + px) * 4;
                                pixels.data[offset] = 255;
                                pixels.data[offset + 1] = 192;
                                pixels.data[offset + 2] = 120;
                                pixels.data[offset + 3] = Math.round(alpha * 255);
                                if (alpha > 0.006) lit = true;
                            }
                        }
                        if (lit) {
                            context.putImageData(pixels, 0, 0);
                            const lightTexture = Texture.from(canvas);
                            this.ownedLightTextures.push(lightTexture);
                            const glow = new Sprite(lightTexture);
                            glow.width = TILE_SIZE;
                            glow.height = TILE_SIZE;
                            container.addChild(glow);
                            const source = near.reduce((best, t) =>
                                (cx - t.x - 0.5) ** 2 + (cy - t.y - 0.5) ** 2 <
                                (cx - best.x - 0.5) ** 2 + (cy - best.y - 0.5) ** 2 ? t : best);
                            this.torchGlowLayers.push({ sprite: glow,
                                phase: source.x * 1.37 + source.y * 2.17 });
                        }
                    }
                }
                if (town && townAmbientPools.length > 0 && townGround) {
                    const ambient = new Graphics();
                    const steps = 6;
                    const cell = TILE_SIZE / steps;
                    for (let gy = 0; gy < steps; gy++) for (let gx = 0; gx < steps; gx++) {
                        const wx = x + (gx + 0.5) / steps;
                        const wy = y + (gy + 0.5) / steps;
                        let strength = 0;
                        for (const pool of townAmbientPools) {
                            const dist = Math.hypot(wx - pool.x - 0.5, wy - pool.y - 0.5);
                            strength += Math.max(0, 1 - dist / 5.2) ** 1.8;
                        }
                        const alpha = Math.min(0.12, strength * 0.12);
                        if (alpha > 0.004) ambient.rect(gx * cell, gy * cell, cell, cell)
                            .fill({ color: 0xffbf76, alpha });
                    }
                    container.addChild(ambient);
                }
                // Directional iron lanterns, using the existing torch positions and light pools.
                if (tile.type === TileType.Wall && torches.some(t => t.x === x && t.y === y)) {
                    const facing = ([
                        { dx: 0, dy: 1, side: "top" },
                        { dx: 0, dy: -1, side: "bottom" },
                        { dx: 1, dy: 0, side: "left" },
                        { dx: -1, dy: 0, side: "right" },
                    ] as const).find(({ dx, dy }) => {
                        const neighbor = this.level.getTile(x + dx, y + dy);
                        return neighbor != null && (neighbor.isWalkable || neighbor.isDoor);
                    })?.side ?? "top";
                    const lantern = new Sprite(Assets.get(`assets/dungeon/lantern-${facing}.png`));
                    lantern.anchor.set(0.5, 0.5);
                    lantern.width = TILE_SIZE * 0.9;
                    lantern.height = TILE_SIZE * 1.2;
                    lantern.position.set(TILE_SIZE * 0.5, TILE_SIZE * 0.5);
                    container.addChild(lantern);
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
                if (tile.isWalkable || tile.isDoor) {
                    const solid = (nx: number, ny: number): boolean =>
                        this.level.getTile(nx, ny)?.isWalkable === false && !this.level.getTile(nx, ny)?.isDoor;
                    const shadow = new Graphics();
                    const t = TILE_SIZE;
                    // Soft 3-step contact shadows. Neighboring strips touch
                    // naturally, without corner caps or outlined rectangles.
                    const strips = [
                        { inset: 0, thickness: 2, alpha: 0.34 },
                        { inset: 2, thickness: 2, alpha: 0.20 },
                        { inset: 4, thickness: 2, alpha: 0.10 },
                        { inset: 6, thickness: 2, alpha: 0.04 },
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

                // The illustration is anchored to the floor tile so the existing
                // tile visibility/fog fades apply without a new visibility system.
                if (!outdoor && tile.type === TileType.Floor) {
                    const ruin = ruins.get(`${x},${y}`);
                    if (ruin) {
                        const prop = new Sprite(Assets.get(`assets/dungeon/${ruin}.png`));
                        const isColumn = ruin.startsWith("column-");
                        prop.width = TILE_SIZE * (isColumn ? 1.2 : 1.35);
                        prop.height = TILE_SIZE * (isColumn ? 2.2 : 0.85);
                        prop.anchor.set(0.5, 1);
                        prop.position.set(TILE_SIZE * 0.5, TILE_SIZE * 0.97);
                        container.addChild(prop);
                    }
                }

                this.tileRenderers.set(tile, container);
                this.addChild(container);
            }
        }
        // Preserve the illustrated town entrance exactly as before.
        if (town) for (let sy = 1; sy < this.level.height - 1; sy++) {
            for (let sx = 1; sx < this.level.width - 1; sx++) {
                const tile = this.level.getTile(sx, sy);
                if (tile?.type !== TileType.StairsDown && tile?.type !== TileType.StairsUp) continue;
                const artwork = new Sprite(Assets.get(tile.type === TileType.StairsDown
                    ? "assets/tiles/stairs-down-final.png"
                    : "assets/tiles/stairs-up-final.png"));
                // 3x3 artwork is centred on the existing stair interaction tile.
                // Only the illustration changes; the interaction footprint is unchanged.
                artwork.position.set((sx - TOWN_STAIR_HALF_WIDTH) * TILE_SIZE, (sy - 1) * TILE_SIZE);
                artwork.width = TILE_SIZE * (TOWN_STAIR_HALF_WIDTH * 2 + 1);
                artwork.height = TILE_SIZE * 3;
                // Draw the whole illustration above the terrain tile containers.
                // Parenting it to one tile lets neighboring tiles overdraw its edges.
                // Its alpha/visibility is instead synchronized with the anchor tile.
                this.stairRenderers.set(tile, artwork);
                this.addChild(artwork);
            }
        }
        // Night Variation town: complete illustrated storefronts cropped from the approved
        // reference artwork. Rendered only at depth zero; collision and shop logic are unchanged.
        if (town) {
            const kinds = ["weapons", "armour", "general", "alchemy"];
            const sites = [{ x: 5, y: 4 }, { x: 25, y: 4 },
                { x: 5, y: 17 }, { x: 25, y: 17 }];
            for (let i = 0; i < sites.length; i++) {
                const site = sites[i];
                const kind = kinds[i];
                // A broken-edged cobblestone apron joins the painted storefront
                // pavement to the town's existing stone and pathway tiles.
                const apron = new Sprite(Assets.get("assets/town/stone-apron.png"));
                apron.position.set(site.x * TILE_SIZE - 25, site.y * TILE_SIZE + 5.4 * TILE_SIZE);
                apron.width = 10 * TILE_SIZE + 50;
                apron.height = 3.2 * TILE_SIZE;
                this.addChild(apron);
                const building = new Sprite(Assets.get(`assets/town/${kind}-storefront.png`));
                // Match the existing 10-tile-wide building footprint; illustration includes
                // roof, sign, windows, doorway, and exterior goods as a single coherent sprite.
                building.position.set(site.x * TILE_SIZE - 8, site.y * TILE_SIZE - 7);
                building.width = 10 * TILE_SIZE + 16;
                building.height = 7.4 * TILE_SIZE;
                this.addChild(building);
                // The illustrated chimney is near the left side on weapons/general,
                // and near the right side on armour/alchemy. Position in WORLD
                // coordinates using the storefront's displayed dimensions; a Pixi
                // Sprite's children use texture-local units and were misplaced before.
                const chimneyX = building.x + building.width * (i % 2 === 0 ? 0.20 : 0.80);
                const chimneyY = building.y + building.height * 0.045;
                for (let p = 0; p < 5; p++) {
                    const puff = new Graphics();
                    puff.circle(0, 0, 3.0 + p * 0.6).fill({
                        color: kind === "alchemy" ? 0xb9a0ce : 0xb6b2ac,
                        alpha: 0.40
                    });
                    puff.position.set(chimneyX, chimneyY);
                    // A sibling in the same world-space parent as the building.
                    // This keeps the particles aligned with the camera and avoids
                    // the child-coordinate scaling problem.
                    this.addChild(puff);
                    this.townSmoke.push({ sprite: puff, x: chimneyX,
                        y: chimneyY, phase: p / 5 + i * 0.13 });
                }
            }
        }

    }
}