import { applyOriginalMonsterBlows } from "./OriginalMonsterCombat";
import { chebyshevDistance } from "./MeleeRange";
import { canWalkAt } from "./StairCollision";

import { DungeonLevel } from "../dungeon/DungeonLevel";
import { Monster, rollDice } from "../entities/Monster";
import { MONSTER_DEFINITIONS } from "../data/MonsterConfig";
import { Player } from "../entities/Player";
import { PathfindingSystem } from "./PathfindingSystem";
import { MONSTER_DETECTION_RANGE } from "../core/GameConfig";

export class MonsterSystem {
    private readonly pathfinding: PathfindingSystem;
    private readonly spawnPositions = new Map<Monster, { x: number; y: number }>();
    private readonly wanderChance = 0.3;
    private readonly wanderRange = 4;

    constructor(
        private readonly level: DungeonLevel
    ) {
        this.pathfinding = new PathfindingSystem(level);
    }


    public update(monsters: Monster[], player: Player, mode: "all" | "original" | "legacy" = "all"): void {
        for (const monster of monsters) {
            if (mode !== "all" && monster.originalMode !== (mode === "original")) continue;
            if (monster.isDead) {
                continue;
            }

            if (!this.spawnPositions.has(monster)) {
                this.spawnPositions.set(monster, {
                    x: monster.x,
                    y: monster.y
                });
            }

            if (!monster.canAct()) {
                continue;
            }

            const behavior = MONSTER_DEFINITIONS[monster.type].behavior;
            const healthPercentage = monster.health / monster.maxHealth;

            if (behavior.fleeDecision === "chance-once") {
                if (!monster.hasDecidedToFlee && healthPercentage < behavior.fleeBelowHealth) {
                    monster.hasDecidedToFlee = true;
                    monster.isFleeing = Math.random() < behavior.fleeChance;
                }
            } else if (healthPercentage < behavior.fleeBelowHealth) {
                monster.isFleeing = true;
            }

            if (monster.isFleeing) {
                if (behavior.regenerationEveryFleeActions > 1) {
                    monster.regenerationCounter++;

                    if (monster.regenerationCounter >= behavior.regenerationEveryFleeActions) {
                        monster.regenerate();
                        monster.regenerationCounter = 0;
                    }
                } else if (behavior.regenerationEveryFleeActions === 1) {
                    monster.regenerate();
                }

                if (behavior.recoverAtHealth !== null &&
                    monster.health / monster.maxHealth >= behavior.recoverAtHealth) {
                    monster.isFleeing = false;
                } else {
                    const distance = this.getDistance(
                        monster.x,
                        monster.y,
                        player.x,
                        player.y
                    );

                    if (distance <= MONSTER_DETECTION_RANGE) {
                        this.flee(monster, monsters, player);
                    }

                    continue;
                }
            }

            const distance = this.getDistance(
                monster.x,
                monster.y,
                player.x,
                player.y
            );

            if (monster.immobile) {
                if (distance === 1 && monster.originalBlows) applyOriginalMonsterBlows(monster, player);
                continue;
            }
            if (distance > MONSTER_DETECTION_RANGE) {
                this.wander(monster, monsters, player);
                continue;
            }

            if (distance === 1) {
                // Resolve all original melee blows and their effects.
                if (monster.originalBlows) applyOriginalMonsterBlows(monster, player);
                else player.takeDamage(monster.damage);
                continue;
            }

            if (monster.originalMode && monster.originalRandomMovement > 0 &&
                Math.random() * 100 < monster.originalRandomMovement) {
                this.randomStep(monster, monsters, player);
            } else {
                this.moveTowardPlayer(monster, player, monsters);
            }
        }
    }


    private flee(
        monster: Monster,
        monsters: Monster[],
        player: Player
    ): void {
        const directions = [
            { x: 0, y: -1 },
            { x: 0, y: 1 },
            { x: -1, y: 0 },
            { x: 1, y: 0 }
        ];

        const currentDistance = this.getDistance(
            monster.x,
            monster.y,
            player.x,
            player.y
        );

        const possibleMoves = directions
            .map(direction => ({
                x: monster.x + direction.x,
                y: monster.y + direction.y
            }))
            .filter(position => {
                const tile = this.level.getTile(position.x, position.y);

                if (!tile?.isWalkable || !canWalkAt(this.level, position.x, position.y)) {
                    return false;
                }

                if (position.x === player.x && position.y === player.y) {
                    return false;
                }

                return !monsters.some(
                    other =>
                        other !== monster &&
                        other.x === position.x &&
                        other.y === position.y
                );
            })
            .filter(position =>
                this.getDistance(
                    position.x,
                    position.y,
                    player.x,
                    player.y
                ) > currentDistance
            );

        if (possibleMoves.length === 0) {
            return;
        }

        const nextPosition = possibleMoves[
            Math.floor(Math.random() * possibleMoves.length)
        ];

        monster.x = nextPosition.x;
        monster.y = nextPosition.y;
    }

    private wander(
        monster: Monster,
        monsters: Monster[],
        player: Player
    ): void {
        if (Math.random() >= this.wanderChance) {
            return;
        }

        const spawn = this.spawnPositions.get(monster);
        if (!spawn) {
            return;
        }

        const directions = [
            { x: 0, y: -1 },
            { x: 0, y: 1 },
            { x: -1, y: 0 },
            { x: 1, y: 0 }
        ];

        const direction = directions[
            Math.floor(Math.random() * directions.length)
        ];

        const nextX = monster.x + direction.x;
        const nextY = monster.y + direction.y;

        if (this.getDistance(nextX, nextY, spawn.x, spawn.y) > this.wanderRange) {
            return;
        }

        const tile = this.level.getTile(nextX, nextY);
        if (!tile?.isWalkable || !canWalkAt(this.level, nextX, nextY)) {
            return;
        }

        if (nextX === player.x && nextY === player.y) {
            return;
        }

        const occupied = monsters.some(
            other =>
                other !== monster &&
                other.x === nextX &&
                other.y === nextY
        );

        if (occupied) {
            return;
        }

        monster.x = nextX;
        monster.y = nextY;
    }

    /** Source RAND_25/RAND_50: movement occasionally ignores pursuit. */
    private randomStep(monster: Monster, monsters: Monster[], player: Player): void {
        const directions = [[0, -1], [0, 1], [-1, 0], [1, 0]];
        const [dx, dy] = directions[Math.floor(Math.random() * directions.length)];
        const x = monster.x + dx;
        const y = monster.y + dy;
        if (x === player.x && y === player.y) return;
        if (!this.level.getTile(x, y)?.isWalkable || !canWalkAt(this.level, x, y)) return;
        if (monsters.some(other => other !== monster && other.x === x && other.y === y)) return;
        monster.x = x;
        monster.y = y;
    }

    private moveTowardPlayer(
        monster: Monster,
        player: Player,
        monsters: Monster[]
    ): void {
        const nextStep = this.pathfinding.findNextStep(
            { x: monster.x, y: monster.y },
            { x: player.x, y: player.y }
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
        return chebyshevDistance({ x: x1, y: y1 }, { x: x2, y: y2 });
    }
}
