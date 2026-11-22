import { canWalkAt } from "./StairCollision";
import { DungeonLevel } from "../dungeon/DungeonLevel";
import { isOriginalMonsterMode } from "../data/OriginalMonsterMode";

export interface Position {
    x: number;
    y: number;
}

export class PathfindingSystem {
    constructor(
        private readonly level: DungeonLevel
    ) {}

    public findNextStep(
        start: Position,
        target: Position
    ): Position | undefined {
        const queue: Position[] = [start];

        const visited = new Set<string>();
        visited.add(this.getKey(start.x, start.y));

        const previous = new Map<string, Position>();

        const directions: Position[] = [
            { x: 0, y: -1 }, { x: 0, y: 1 }, { x: -1, y: 0 }, { x: 1, y: 0 },
            ...(isOriginalMonsterMode() ? [
                { x: -1, y: -1 }, { x: 1, y: -1 },
                { x: -1, y: 1 }, { x: 1, y: 1 }
            ] : [])
        ];

        while (queue.length > 0) {
            const current = queue.shift();

            if (!current) {
                break;
            }

            if (
                current.x === target.x &&
                current.y === target.y
            ) {
                return this.getFirstStep(
                    start,
                    target,
                    previous
                );
            }

            for (const direction of directions) {
                const next: Position = {
                    x: current.x + direction.x,
                    y: current.y + direction.y
                };

                const key = this.getKey(next.x, next.y);

                if (visited.has(key)) {
                    continue;
                }

                const tile = this.level.getTile(
                    next.x,
                    next.y
                );

                if (!tile?.isWalkable || !canWalkAt(this.level, next.x, next.y)) {
                    continue;
                }

                visited.add(key);
                previous.set(key, current);
                queue.push(next);
            }
        }

        return undefined;
    }

    public findPath(start: Position, target: Position, occupied: ReadonlySet<string>): Position[] | undefined {
        const queue: Position[] = [start];
        let head = 0;
        const previous = new Map<string, Position>();
        const visited = new Set<string>([this.getKey(start.x, start.y)]);
        const directions = [
            { x: 0, y: -1 }, { x: 0, y: 1 }, { x: -1, y: 0 }, { x: 1, y: 0 },
            ...(isOriginalMonsterMode() ? [
                { x: -1, y: -1 }, { x: 1, y: -1 },
                { x: -1, y: 1 }, { x: 1, y: 1 }
            ] : [])
        ];
        while (head < queue.length) {
            const current = queue[head++];
            if (current.x === target.x && current.y === target.y) {
                const path: Position[] = [];
                let cursor = current;
                while (cursor.x !== start.x || cursor.y !== start.y) {
                    path.unshift(cursor);
                    const parent = previous.get(this.getKey(cursor.x, cursor.y));
                    if (!parent) return undefined;
                    cursor = parent;
                }
                return path;
            }
            for (const direction of directions) {
                const next = { x: current.x + direction.x, y: current.y + direction.y };
                const key = this.getKey(next.x, next.y);
                if (visited.has(key) || occupied.has(key) || !canWalkAt(this.level, next.x, next.y)) continue;
                visited.add(key);
                previous.set(key, current);
                queue.push(next);
            }
        }
        return undefined;
    }

    /** Bounded eight-way shortest route for the optional hybrid monster AI.
     * Diagonal destination-only collision matches existing original movement.
     * The limit is used for *hearing* so walls obstruct awareness by route length.
     * Does not alter the legacy four-way pathfinder.
     */
    public findPathWithin(
        start: Position, target: Position, maxSteps?: number,
        occupied: ReadonlySet<string> = new Set<string>()
    ): Position[] | undefined {
        if (start.x === target.x && start.y === target.y) return [];
        const directions = [
            { x: 1, y: 1 }, { x: 1, y: 0 }, { x: 0, y: 1 },
            { x: -1, y: 1 }, { x: 1, y: -1 }, { x: -1, y: 0 },
            { x: 0, y: -1 }, { x: -1, y: -1 }
        ];
        const key = (pos: Position) => `${pos.x},${pos.y}`;
        const queue: Array<{ position: Position; steps: number }> = [{position: start, steps: 0}];
        const visited = new Set<string>([key(start)]);
        const previous = new Map<string, Position>();
        let head = 0;
        while (head < queue.length) {
            const { position, steps } = queue[head++];
            if (maxSteps !== undefined && steps >= maxSteps) continue;
            for (const direction of directions) {
                const next = { x: position.x + direction.x, y: position.y + direction.y };
                const nextKey = key(next);
                if (visited.has(nextKey) || occupied.has(nextKey) || !canWalkAt(this.level, next.x, next.y)) continue;
                visited.add(nextKey);
                previous.set(nextKey, position);
                if (next.x === target.x && next.y === target.y) {
                    const path = [next];
                    let cursor = position;
                    while (cursor.x !== start.x || cursor.y !== start.y) {
                        path.unshift(cursor);
                        const parent = previous.get(key(cursor));
                        if (!parent) return undefined;
                        cursor = parent;
                    }
                    return path;
                }
                queue.push({ position: next, steps: steps + 1 });
            }
        }
        return undefined;
    }

    private getFirstStep(
        start: Position,
        target: Position,
        previous: Map<string, Position>
    ): Position | undefined {
        let current = target;

        while (true) {
            const parent = previous.get(
                this.getKey(current.x, current.y)
            );

            if (!parent) {
                return undefined;
            }

            if (
                parent.x === start.x &&
                parent.y === start.y
            ) {
                return current;
            }

            current = parent;
        }
    }

    private getKey(x: number, y: number): string {
        return `${x},${y}`;
    }
}