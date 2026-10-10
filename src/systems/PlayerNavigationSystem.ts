import { DungeonLevel } from "../dungeon/DungeonLevel";
import { VisibilityState } from "../dungeon/Tile";
import { Player } from "../entities/Player";
import { Monster } from "../entities/Monster";
import { PathfindingSystem } from "./PathfindingSystem";
export class PlayerNavigationSystem {
    private readonly pathfinding: PathfindingSystem;
    constructor(private readonly level: DungeonLevel) {
        this.pathfinding = new PathfindingSystem(level);
    }
    public followDestination(
        player: Player,
        monsters: Monster[],
        destination: { x: number; y: number },
        movePlayer: (deltaX: number, deltaY: number) => void,
        getCurrentLevel: () => DungeonLevel
    ): boolean {
        if (player.x === destination.x && player.y === destination.y) return true;
        const step = this.pathfinding.findNextStep(
            { x: player.x, y: player.y }, destination
        );
        if (!step) return true;
        const tile = this.level.getTile(step.x, step.y);
        if (!tile || tile.visibility === VisibilityState.Unexplored) return true;
        const oldX = player.x;
        const oldY = player.y;
        movePlayer(step.x - oldX, step.y - oldY);
        if (getCurrentLevel() !== this.level) return false;
        const monsterOnStep = monsters.some(monster => monster.x === step.x && monster.y === step.y);
        if (player.x === oldX && player.y === oldY && !monsterOnStep) return true;
        return player.x === destination.x && player.y === destination.y;
    }
}
