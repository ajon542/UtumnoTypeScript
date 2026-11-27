import { DungeonLevel } from "../dungeon/DungeonLevel";
import { TileType, VisibilityState } from "../dungeon/Tile";
import { Player } from "../entities/Player";
import { Monster } from "../entities/Monster";
import { PathfindingSystem } from "./PathfindingSystem";
import { canWalkAt } from "./StairCollision";
export class PlayerNavigationSystem {
    private readonly pathfinding: PathfindingSystem;
    constructor(private readonly level: DungeonLevel) {
        this.pathfinding = new PathfindingSystem(level);
    }
    public nextStepTowardAdjacent(
        player: Player,
        target: { x: number; y: number },
        monsters: Monster[]
    ): { x: number; y: number } | undefined {
        const directions = [
            { x: 0, y: -1 }, { x: 0, y: 1 },
            { x: -1, y: 0 }, { x: 1, y: 0 },
            ...[
                { x: -1, y: -1 }, { x: 1, y: -1 },
                { x: -1, y: 1 }, { x: 1, y: 1 }
            ]
        ];
        const occupied = new Set(monsters.filter(monster => !monster.isDead).map(monster => `${monster.x},${monster.y}`));
        let best: { x: number; y: number } | undefined;
        let bestLength = Infinity;
        for (const direction of directions) {
            const destination = { x: target.x + direction.x, y: target.y + direction.y };
            const tile = this.level.getTile(destination.x, destination.y);
            if (!tile?.isWalkable || !canWalkAt(this.level, destination.x, destination.y) ||
                occupied.has(`${destination.x},${destination.y}`)) continue;
            if (destination.x === player.x && destination.y === player.y) return destination;
            const path = this.pathfinding.findPath(
                { x: player.x, y: player.y }, destination, occupied
            );
            if (path && path.length < bestLength) {
                bestLength = path.length;
                best = path[0];
            }
        }
        return best;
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
        const wasClosed = tile.type === TileType.DoorClosed;
        const oldX = player.x;
        const oldY = player.y;
        movePlayer(step.x - oldX, step.y - oldY);
        if (getCurrentLevel() !== this.level) return false;
        const monsterOnStep = monsters.some(monster => monster.x === step.x && monster.y === step.y);
        // Opening a door spends an action without moving. Keep the route alive.
        if (wasClosed && this.level.getTile(step.x, step.y)?.type === TileType.DoorOpen) return false;
        if (player.x === oldX && player.y === oldY && !monsterOnStep) return true;
        return player.x === destination.x && player.y === destination.y;
    }
}
