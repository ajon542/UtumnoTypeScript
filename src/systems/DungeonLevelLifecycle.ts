import { DungeonLevel } from "../dungeon/DungeonLevel";
import { VisibilityState } from "../dungeon/Tile";
import { Monster } from "../entities/Monster";
import { Player } from "../entities/Player";
import { LevelGenerationSystem } from "./LevelGenerationSystem";
import { DungeonContentOrchestrator } from "./DungeonContentOrchestrator";
import { MovementSystem } from "./MovementSystem";
import { PlayerNavigationSystem } from "./PlayerNavigationSystem";
import { MonsterSystem } from "./MonsterSystem";
import { VisibilitySystem } from "./VisibilitySystem";

export interface InitializedDungeonLevel {
    monsters: Monster[];
    movement: MovementSystem;
    navigation: PlayerNavigationSystem;
    monsterSystem: MonsterSystem;
    visibility: VisibilitySystem;
}

/**
 * Coordinates the non-rendering level initialization sequence.
 * Generation remains separate so callers can preserve the balance-entry log
 * before monster spawning. Rendering and chest population remain subsequent
 * phases owned by Game and DungeonContentOrchestrator.
 */
export class DungeonLevelLifecycle {
    constructor(
        private readonly generation: Pick<LevelGenerationSystem, "generate">,
        private readonly content: Pick<DungeonContentOrchestrator, "createMonsters">
    ) {}

    public generate(depth: number, enteringFrom: "up" | "down", existingPlayer?: Player): { level: DungeonLevel; player: Player } {
        return this.generation.generate(depth, enteringFrom, existingPlayer);
    }

    public initialize(level: DungeonLevel, player: Player, revealMap?: (level: DungeonLevel) => void): InitializedDungeonLevel {
        const monsters = this.content.createMonsters(level, player);
        const movement = new MovementSystem(level);
        const navigation = new PlayerNavigationSystem(level);
        const monsterSystem = new MonsterSystem(level);
        const visibility = new VisibilitySystem(level);
        visibility.update(player);
        if (level.depth === 0) {
            for (const row of level.tiles) {
                for (const tile of row) {
                    tile.visibility = VisibilityState.Visible;
                }
            }
        }
        revealMap?.(level);
        return { monsters, movement, navigation, monsterSystem, visibility };
    }
}
