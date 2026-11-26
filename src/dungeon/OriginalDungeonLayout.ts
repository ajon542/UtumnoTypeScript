import { DungeonLevel } from "./DungeonLevel";
import { Room, RoomType } from "./Room";
import { TileType } from "./Tile";
import { applyOriginalRoomLighting } from "./OriginalRoomLighting";
import { placeOriginalStairs } from "./OriginalStairPlacement";

/** AngbandPlus consts.h / generate.cpp: a full level is 198x66 tiles,
 * with 11x11 room blocks and 50 room-building attempts. This is a
 * rendering-compatible adaptation of the *layout* principles, not yet a
 * byte-for-byte port of room_build/build_tunnel or the vault definitions.
 * Its rectangular Room metadata is required by the existing stair/content/UI
 * adapters, while the actual floorplan permits occasional irregular chambers.
 */
export const ORIGINAL_DUNGEON_WIDTH = 198;
export const ORIGINAL_DUNGEON_HEIGHT = 66;
export const ORIGINAL_ROOM_BLOCK = 11;
export const ORIGINAL_ROOM_ATTEMPTS = 50;

export class OriginalDungeonLayout {
    constructor(private readonly random: () => number = Math.random) {}

    public generate(width: number, height: number, depth: number): DungeonLevel {
        if (width < 50 || height < 30) throw new Error("Original dungeon needs at least 50x30 tiles");
        // Bounded regeneration instead of the original's unbounded placement loop.
        for (let attempt = 0; attempt < 8; attempt++) {
            const level = this.generateTerrain(width, height, depth);
            if (placeOriginalStairs(level, this.random)) {
                applyOriginalRoomLighting(level, this.random);
                return level;
            }
        }
        throw new Error("Unable to allocate original directional staircases after eight layouts");
    }

    private generateTerrain(width: number, height: number, depth: number): DungeonLevel {
        const level = new DungeonLevel(width, height, depth);
        const blockRows = Math.floor(height / ORIGINAL_ROOM_BLOCK);
        const blockCols = Math.floor(width / ORIGINAL_ROOM_BLOCK);
        for (let attempt = 0; attempt < ORIGINAL_ROOM_ATTEMPTS; attempt++) {
            const bx = this.int(0, blockCols - 1);
            const by = this.int(0, blockRows - 1);
            const cx = bx * ORIGINAL_ROOM_BLOCK + Math.floor(ORIGINAL_ROOM_BLOCK / 2);
            const cy = by * ORIGINAL_ROOM_BLOCK + Math.floor(ORIGINAL_ROOM_BLOCK / 2);
            // The original's trivial rooms can be much wider than tall.
            const w = this.int(7, 20);
            const h = this.int(5, 9);
            const x = Math.max(2, Math.min(width - w - 2, cx - Math.floor(w / 2)));
            const y = Math.max(2, Math.min(height - h - 2, cy - Math.floor(h / 2)));
            const room = new Room(x, y, w, h, RoomType.Ordinary);
            if (level.rooms.some(r => this.near(r, room, 2))) continue;
            this.carveRoom(level, room, depth);
            level.rooms.push(room);
        }
        // Very unlucky deterministic seeds still need two safe stair chambers.
        if (level.rooms.length < 2) {
            for (const [x,y] of [[4,4],[width-16,height-14]]) {
                const room = new Room(x,y,11,9);
                if (!level.rooms.some(r => this.near(r, room, 2))) {
                    this.rect(level, room.x, room.y, room.width, room.height);
                    level.rooms.push(room);
                }
            }
        }
        if (level.rooms.length < 2) throw new Error("Unable to place two dungeon chambers");
        // Source shuffles the room centres before connecting them, rather than
        // joining each chamber to the previous one in placement order.
        const sequence = [...level.rooms];
        for (let i = sequence.length - 1; i > 0; i--) {
            const j = this.int(0, i);
            [sequence[i], sequence[j]] = [sequence[j], sequence[i]];
        }
        for (let i = 1; i < sequence.length; i++) this.tunnel(level, sequence[i-1], sequence[i]);
        if (sequence.length > 3) this.tunnel(level, sequence[sequence.length-1], sequence[0]);
        // A handful of alternate routes make retreat and exploration less linear.
        for (let i=0; i<Math.floor(sequence.length / 5); i++) {
            const origin = sequence[this.int(0, sequence.length-1)];
            const neighbors = sequence.filter(r => r !== origin).sort((a,b) =>
                this.distance(origin,a) - this.distance(origin,b));
            if (neighbors.length) this.tunnel(level, origin, neighbors[this.int(0, Math.min(2,neighbors.length-1))]);
        }
        return level;
    }

    private carveRoom(level: DungeonLevel, room: Room, depth: number): void {
        this.rect(level, room.x, room.y, room.width, room.height);
        // Very shallow floors overwhelmingly use ordinary rooms in the source.
        // Introduce modest variety at depth, without implementing the source's
        // larger vault/nest/pit population rules prematurely.
        if (depth < 3 || this.random() > Math.min(0.17, depth / 200)) return;
        if (room.width < 11 || room.height < 7) return;
        if (this.random() < .5) {
            // Cross-chamber corners; preserve the central passage.
            for (let y=room.y; y<room.y+room.height; y++) for (let x=room.x; x<room.x+room.width; x++) {
                if (Math.abs(x-room.centerX)>2 && Math.abs(y-room.centerY)>1)
                    level.setTileType(x,y,TileType.Wall);
            }
        } else {
            // A restrained column pattern; not in the 3x3 middle.
            for (let y=room.y+1; y<room.y+room.height-1; y+=3) {
                for (let x=room.x+2; x<room.x+room.width-2; x+=4) {
                    if (Math.abs(x-room.centerX)>1 || Math.abs(y-room.centerY)>1)
                        level.setTileType(x,y,TileType.Wall);
                }
            }
        }
    }

    private rect(level: DungeonLevel, x: number, y: number, w: number, h: number): void {
        for (let cy=y; cy<y+h; cy++) for (let cx=x; cx<x+w; cx++)
            level.setTileType(cx,cy,TileType.Floor);
    }

    private tunnel(level: DungeonLevel, a: Room, b: Room): void {
        let x=a.centerX, y=a.centerY;
        const endX=b.centerX, endY=b.centerY;
        // A bounded angular tunnel with intermittent direction changes,
        // inspired by generate.cpp DUN_TUN_CHG=30 / DUN_TUN_RND=10.
        let preferX = this.random() < .5;
        for (let step=0; step < level.width + level.height + 16 && (x!==endX || y!==endY); step++) {
            if (this.random() < .30) preferX = !preferX;
            if ((preferX && x!==endX) || y===endY) x += Math.sign(endX-x);
            else y += Math.sign(endY-y);
            if (x<=0 || y<=0 || x>=level.width-1 || y>=level.height-1) break;
            level.setTileType(x,y,TileType.Floor);
        }
    }

    private distance(a: Room,b: Room): number {
        return Math.abs(a.centerX-b.centerX)+Math.abs(a.centerY-b.centerY);
    }
    private near(a: Room,b: Room, padding: number): boolean {
        return a.x-padding<=b.x+b.width && a.x+a.width+padding>=b.x &&
            a.y-padding<=b.y+b.height && a.y+a.height+padding>=b.y;
    }
    private int(min: number,max: number): number {
        return min + Math.floor(Math.max(0,Math.min(.999999999,this.random())) * (max-min+1));
    }
}
