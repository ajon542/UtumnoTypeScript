import { DungeonLevel } from "../dungeon/DungeonLevel";
import { Monster } from "../entities/Monster";
import { Player } from "../entities/Player";

export class MonsterSystem {
    private readonly detectionRange = 5;

    constructor(
        private readonly level: DungeonLevel
    ) {}

    public update(
        monsters: Monster[],
        player: Player
    ): void {
        for (const monster of monsters) {
            const distance = this.getDistance(
                monster.x,
                monster.y,
                player.x,
                player.y
            );

            if (distance > this.detectionRange) {
                continue;
            }

            if (distance === 1) {
                player.takeDamage(1);
                continue;
            }

            this.moveTowardPlayer(
                monster,
                player,
                monsters
            );
        }
    }

    private moveTowardPlayer(
        monster: Monster,
        player: Player,
        monsters: Monster[]
    ): void {
        const deltaX = player.x - monster.x;
        const deltaY = player.y - monster.y;

        let moveX = 0;
        let moveY = 0;

        if (Math.abs(deltaX) > Math.abs(deltaY)) {
            moveX = Math.sign(deltaX);
        } else {
            moveY = Math.sign(deltaY);
        }

        const targetX = monster.x + moveX;
        const targetY = monster.y + moveY;

        const tile = this.level.getTile(
            targetX,
            targetY
        );

        if (!tile?.isWalkable) {
            return;
        }

        if (
            targetX === player.x &&
            targetY === player.y
        ) {
            return;
        }

        const occupied = monsters.some(
            other =>
                other !== monster &&
                other.x === targetX &&
                other.y === targetY
        );

        if (occupied) {
            return;
        }

        monster.x = targetX;
        monster.y = targetY;
    }

    private getDistance(
        x1: number,
        y1: number,
        x2: number,
        y2: number
    ): number {
        return (
            Math.abs(x1 - x2) +
            Math.abs(y1 - y2)
        );
    }
}