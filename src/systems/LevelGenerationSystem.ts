import { DungeonGenerator } from "../dungeon/DungeonGenerator";
import { TownGenerator } from "../dungeon/TownGenerator";
import { DungeonLevel } from "../dungeon/DungeonLevel";
import { Player } from "../entities/Player";

export class LevelGenerationSystem {
    constructor(
        private readonly dungeonGenerator: DungeonGenerator,
        private readonly townGenerator: TownGenerator
    ) {}

    generate(depth: number, enteringFrom: "up" | "down", existingPlayer?: Player): { level: DungeonLevel; player: Player } {
        const level = depth === 0
            ? this.townGenerator.generate()
            : this.dungeonGenerator.generate(60, 40, depth);
        const spawnRoom = enteringFrom === "up"
            ? level.rooms[0]
            : level.rooms[level.rooms.length - 1];
        if (!spawnRoom) {
            throw new Error("Dungeon generation produced no rooms.");
        }
        const player = existingPlayer ?? new Player(spawnRoom.centerX, spawnRoom.centerY);
        if (!existingPlayer) player.addGold(1000);
        player.x = depth === 0 ? 20 : spawnRoom.centerX;
        player.y = depth === 0 ? 19 : spawnRoom.centerY;
        return { level, player };
    }
}
