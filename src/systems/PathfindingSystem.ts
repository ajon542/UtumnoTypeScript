import { DungeonLevel } from "../dungeon/DungeonLevel";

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
            { x: 0, y: -1 },
            { x: 0, y: 1 },
            { x: -1, y: 0 },
            { x: 1, y: 0 }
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

                if (!tile?.isWalkable) {
                    continue;
                }

                visited.add(key);
                previous.set(key, current);
                queue.push(next);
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