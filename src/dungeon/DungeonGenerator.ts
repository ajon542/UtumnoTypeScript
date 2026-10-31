import { DungeonLevel } from "./DungeonLevel";
import { Room, RoomType } from "./Room";
import { TileType } from "./Tile";

export class DungeonGenerator {
    private readonly minRoomSize = 5;
    private readonly maxRoomSize = 10;
    private readonly maxRooms = 15;
    private readonly maxAttempts = 100;

    public generate(
        width: number,
        height: number,
        depth: number
    ): DungeonLevel {
        const level = new DungeonLevel(width, height, depth);

        let attempts = 0;

        while (
            level.rooms.length < this.maxRooms &&
            attempts < this.maxAttempts
        ) {
            attempts++;

            const room = this.createRandomRoom(width, height);

            if (this.intersectsExistingRoom(room, level.rooms)) {
                continue;
            }

            this.carveRoom(level, room);

            const previousRoom = level.rooms[level.rooms.length - 1];

            if (previousRoom) {
                this.connectRooms(level, previousRoom, room);
            }

            level.rooms.push(room);
        }

        this.assignRoomTypes(level);
        this.placeStairs(level);
        this.placeDenProps(level);

        return level;
    }

    private assignRoomTypes(level: DungeonLevel): void {
        // Reserve the entry and exit chambers for safe staircase access.
        const eligible = level.rooms.slice(1, -1);
        for (const room of eligible) {
            const roll = Math.random();
            room.type = roll < 0.42 ? RoomType.Ordinary
                : roll < 0.70 ? RoomType.MonsterDen
                : roll < 0.90 ? RoomType.Guardroom
                : RoomType.TreasureChamber;
        }
        // A dungeon with enough rooms should have at least one meaningful find.
        if (eligible.length >= 4 && !eligible.some(room => room.type === RoomType.TreasureChamber)) {
            eligible[Math.floor(Math.random() * eligible.length)].type = RoomType.TreasureChamber;
        }
    }

    /** One solid piece of abandoned storage at most per den, tucked into a corner.
     * Never occupies the centre routes or staircase approach areas. */
    private placeDenProps(level: DungeonLevel): void {
        for (const room of level.rooms) {
            if (room.type !== RoomType.MonsterDen || room.width < 6 || room.height < 6) continue;
            const choices = [
                [room.x + 1, room.y + 1],
                [room.x + room.width - 2, room.y + 1],
                [room.x + 1, room.y + room.height - 2],
                [room.x + room.width - 2, room.y + room.height - 2]
            ];
            const start = Math.floor(Math.random() * choices.length);
            for (let i = 0; i < choices.length; i++) {
                const [x, y] = choices[(start + i) % choices.length];
                if (level.getTile(x, y)?.type !== TileType.Floor) continue;
                // Require the immediate surrounding 3x3 area to be ordinary floor.
                // This keeps props away from corridor cuts and special tiles.
                let clear = true;
                for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
                    if (level.getTile(x + dx, y + dy)?.type !== TileType.Floor) clear = false;
                }
                if (!clear) continue;
                level.solidProps.set(`${x},${y}`, Math.random() < 0.5 ? "storage-crates" : "storage-barrel");
                break;
            }
        }
    }

    private createRandomRoom(
        dungeonWidth: number,
        dungeonHeight: number
    ): Room {
        const width = this.randomInt(
            this.minRoomSize,
            this.maxRoomSize
        );

        const height = this.randomInt(
            this.minRoomSize,
            this.maxRoomSize
        );

        const x = this.randomInt(
            1,
            dungeonWidth - width - 2
        );

        const y = this.randomInt(
            1,
            dungeonHeight - height - 2
        );

        return new Room(x, y, width, height);
    }

    private intersectsExistingRoom(
        room: Room,
        rooms: Room[]
    ): boolean {
        return rooms.some(existingRoom =>
            room.intersects(existingRoom)
        );
    }

    private carveRoom(
        level: DungeonLevel,
        room: Room
    ): void {
        for (let y = room.y; y < room.y + room.height; y++) {
            for (let x = room.x; x < room.x + room.width; x++) {
                level.setTileType(x, y, TileType.Floor);
            }
        }
    }

    private connectRooms(
        level: DungeonLevel,
        first: Room,
        second: Room
    ): void {
        if (Math.random() < 0.5) {
            this.carveHorizontalCorridor(
                level,
                first.centerX,
                second.centerX,
                first.centerY
            );

            this.carveVerticalCorridor(
                level,
                first.centerY,
                second.centerY,
                second.centerX
            );
        } else {
            this.carveVerticalCorridor(
                level,
                first.centerY,
                second.centerY,
                first.centerX
            );

            this.carveHorizontalCorridor(
                level,
                first.centerX,
                second.centerX,
                second.centerY
            );
        }
    }

    private carveHorizontalCorridor(
        level: DungeonLevel,
        startX: number,
        endX: number,
        y: number
    ): void {
        const minX = Math.min(startX, endX);
        const maxX = Math.max(startX, endX);

        for (let x = minX; x <= maxX; x++) {
            level.setTileType(x, y, TileType.Floor);
        }
    }

    private carveVerticalCorridor(
        level: DungeonLevel,
        startY: number,
        endY: number,
        x: number
    ): void {
        const minY = Math.min(startY, endY);
        const maxY = Math.max(startY, endY);

        for (let y = minY; y <= maxY; y++) {
            level.setTileType(x, y, TileType.Floor);
        }
    }

    private randomInt(min: number, max: number): number {
        return Math.floor(
            Math.random() * (max - min + 1)
        ) + min;
    }

    private placeStairs(level: DungeonLevel): void {
        if (level.rooms.length < 2) {
            return;
        }

        const firstRoom = level.rooms[0];
        const lastRoom = level.rooms[level.rooms.length - 1];

        // Every dungeon level has stairs leading upward.
        // On depth 1, these lead back to town (depth 0).
        level.setTileType(
            firstRoom.centerX,
            firstRoom.centerY,
            TileType.StairsUp
        );

        level.setTileType(
            lastRoom.centerX,
            lastRoom.centerY,
            TileType.StairsDown
        );
    }
}