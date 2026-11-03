import { DungeonLevel } from "../dungeon/DungeonLevel";
import { Monster } from "../entities/Monster";
import { Player } from "../entities/Player";

/** Minimal dependencies let dungeon population be tested without Pixi rendering. */
export interface DungeonMonsterSource {
    spawn(level: DungeonLevel, playerX: number, playerY: number): Monster[];
}

export interface DungeonChestSource {
    spawn(level: DungeonLevel, player: Player, monsters: Monster[]): void;
}

/**
 * Coordinates dungeon content in two phases. The caller must keep the existing
 * renderer initialization between phases: that ordering is intentional.
 * No random draws or entity creation occur in this coordinator.
 */
export class DungeonContentOrchestrator {
    constructor(
        private readonly monsters: DungeonMonsterSource,
        private readonly chests: DungeonChestSource
    ) {}

    public createMonsters(level: DungeonLevel, player: Player): Monster[] {
        return level.depth === 0 ? [] : this.monsters.spawn(level, player.x, player.y);
    }

    public createChests(level: DungeonLevel, player: Player, monsters: Monster[]): void {
        this.chests.spawn(level, player, monsters);
    }
}
