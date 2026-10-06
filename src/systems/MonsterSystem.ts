import { DungeonLevel } from "../dungeon/DungeonLevel";
import { Monster } from "../entities/Monster";
import { Player } from "../entities/Player";
import { PathfindingSystem } from "./PathfindingSystem";
import { MONSTER_DETECTION_RANGE } from "../core/GameConfig";

export class MonsterSystem {
    private readonly pathfinding: PathfindingSystem;

    constructor(
        private readonly level: DungeonLevel
    ) {
        this.pathfinding = new PathfindingSystem(level);
    }

    public update(
        monsters: Monster[],
        player: Player
    ): void {
        for (const monster of monsters) {

            if (!monster.canAct()) {
                continue;
            }
            const distance = this.getDistance(
                monster.x,
                monster.y,
                player.x,
                player.y
            );

            if (distance > MONSTER_DETECTION_RANGE) {
                continue;
            }

            if (distance === 1) {
                player.takeDamage(
                    monster.damage
                );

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
        const nextStep =
            this.pathfinding.findNextStep(
                {
                    x: monster.x,
                    y: monster.y
                },
                {
                    x: player.x,
                    y: player.y
                }
            );

        if (!nextStep) {
            return;
        }

        const occupied = monsters.some(
            other =>
                other !== monster &&
                other.x === nextStep.x &&
                other.y === nextStep.y
        );

        if (occupied) {
            return;
        }

        if (
            nextStep.x === player.x &&
            nextStep.y === player.y
        ) {
            return;
        }

        monster.x = nextStep.x;
        monster.y = nextStep.y;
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