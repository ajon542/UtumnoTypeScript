import { DungeonLevel } from "./DungeonLevel";
import { Room } from "./Room";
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

        this.placeStairs(level);

        return level;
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