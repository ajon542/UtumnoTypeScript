import { originalMoveDirections, originalRandomDirection, originalMonsterWillRun } from "./OriginalMonsterMovement";
import { applyOriginalMonsterBlows } from "./OriginalMonsterCombat";
import { tryOriginalMonsterSpell, blinkOriginalMonster } from "./OriginalMonsterSpells";
import { chebyshevDistance } from "./MeleeRange";
import { originalMonsterDistance, originalMonsterSensesPlayer } from "./OriginalMonsterAwareness";
import { canWalkAt } from "./StairCollision";
import { GridTransit, crossesInTransit } from "./MovementTransit";

import { DungeonLevel } from "../dungeon/DungeonLevel";
import { Monster, rollDice } from "../entities/Monster";
import { MONSTER_DEFINITIONS } from "../data/MonsterConfig";
import { Player } from "../entities/Player";
import { PathfindingSystem } from "./PathfindingSystem";
import { VisibilitySystem } from "./VisibilitySystem";
import { MONSTER_DETECTION_RANGE } from "../core/GameConfig";

export class MonsterSystem {
    private readonly pathfinding: PathfindingSystem;
    private readonly lineOfSight: VisibilitySystem;
    private readonly spawnPositions = new Map<Monster, { x: number; y: number }>();
    private readonly wanderChance = 0.3;
    private readonly wanderRange = 4;
    private playerInFlight: GridTransit | null = null;

    /** Game supplies the player's still-animated movement segment before
     * each monster action. Headless bot leaves this unset. */
    public setPlayerInFlight(step: GridTransit | null): void { this.playerInFlight = step; }

    private blockedByPlayerMotion(fromX:number,fromY:number,toX:number,toY:number): boolean {
        if (!this.playerInFlight) return false;
        const motion=this.playerInFlight;
        if (toX===motion.from.x && toY===motion.from.y) return true;
        return crossesInTransit({from:{x:fromX,y:fromY},to:{x:toX,y:toY}},motion);
    }

    constructor(
        private readonly level: DungeonLevel
    ) {
        this.pathfinding = new PathfindingSystem(level);
        this.lineOfSight = new VisibilitySystem(level);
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

            // Original AngbandPlus uses mon_will_run() inside get_moves(), not
            // the legacy HP-threshold flee/regeneration state machine.
            // Keep these mechanisms completely separate.
            if (!monster.originalMode) {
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
            }

            const distance = this.getDistance(
                monster.x,
                monster.y,
                player.x,
                player.y
            );

            if (monster.immobile && !monster.originalMode) continue;
            let seesPlayer = false;
            if (monster.originalMode) {
                const sourceDistance = originalMonsterDistance(monster.x, monster.y, player.x, player.y);
                const awareness = MONSTER_DEFINITIONS[monster.type].originalAwareness ?? 0;
                seesPlayer = sourceDistance <= 10 && this.lineOfSight.hasLineOfSight(
                    monster.x, monster.y, player.x, player.y);
                // Source awareness is immediate and racial, not 6-tile path hearing
                // and not a 7-action last-seen memory. Sleeping monsters only
                // progress toward waking when they can sense the player.
                if (!originalMonsterSensesPlayer(sourceDistance, awareness, seesPlayer)) continue;
                if (monster.processOriginalSleep?.(sourceDistance)) continue;
            } else if (distance > MONSTER_DETECTION_RANGE) {
                this.wander(monster, monsters, player);
                continue;
            }

            if (monster.originalMode) {
                // Source melee2.cpp: spells are attempted before random movement,
                // approach and melee, using the same earned monster action.
                if (tryOriginalMonsterSpell(monster, player, this.level, monsters)) continue;
                const target = { x: player.x, y: player.y };
                const randomMovement = monster.originalRandomMovement > 0 && Math.random() * 100 < monster.originalRandomMovement;
                if (randomMovement) {
                    this.moveOriginalRandom(monster, player, monsters);
                } else {
                    const definition = MONSTER_DEFINITIONS[monster.type];
                    const fleeing = originalMonsterWillRun({
                        distance: originalMonsterDistance(monster.x, monster.y, player.x, player.y), afraid: false, // Fear status is not yet represented by Monster.
                        playerLevel: player.level,
                        playerHealth: player.health, playerMaxHealth: player.maxHealth,
                        monsterLevel: definition.originalDepth ?? 1,
                        monsterHealth: monster.health, monsterMaxHealth: monster.maxHealth
                    });
                    if (fleeing || monster.immobile || seesPlayer || definition.originalFlags?.includes("PASS_WALL")) {
                        // Source-ordered local decisions when the monster sees the
                        // player, must flee, or cannot move. Unseen but sensed
                        // targets use terrain-aware routing to avoid wall loops.
                        const moved = this.moveOriginal(monster, player, monsters,
                            originalMoveDirections(monster.x, monster.y, target.x, target.y, fleeing));
                        if (moved || fleeing || monster.immobile) continue;
                    }
                    {
                        // Route around terrain and other monsters rather than pressing into a wall.
                        const occupied = new Set(monsters.filter(m => m !== monster && !m.isDead)
                            .map(m => `${m.x},${m.y}`));
                        if (this.playerInFlight) occupied.add(`${this.playerInFlight.from.x},${this.playerInFlight.from.y}`);
                        const route = this.pathfinding.findPathWithin(
                            { x: monster.x, y: monster.y }, target, undefined, occupied);
                        const next = route?.[0];
                        if (next && next.x === player.x && next.y === player.y) {
                            if (monster.originalBlows) this.attackOriginal(monster, player, monsters);
                        } else if (next && !monster.immobile &&
                            !this.blockedByPlayerMotion(monster.x,monster.y,next.x,next.y)) {
                            monster.x = next.x; monster.y = next.y;
                        } else if (seesPlayer) {
                            // Local original fallback for temporarily blocked corridors.
                            this.moveOriginal(monster, player, monsters,
                                originalMoveDirections(monster.x, monster.y, target.x, target.y));
                        }
                    }
                }
            } else if (distance === 1) {
                player.takeDamage(monster.damage);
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

    private wanderOriginal(monster: Monster, player: Player, monsters: Monster[]): void {
        const spawn = this.spawnPositions.get(monster);
        if (!spawn) return;
        const [dx, dy] = originalRandomDirection();
        if (this.getDistance(monster.x + dx, monster.y + dy, spawn.x, spawn.y) > this.wanderRange) return;
        this.moveOriginal(monster, player, monsters, [[dx, dy]]);
    }

    /** Random movements draw a new direction only if the previous attempt failed. */
    private moveOriginalRandom(monster: Monster, player: Player, monsters: Monster[]): void {
        for (let i = 0; i < 4; i++) {
            if (this.moveOriginal(monster, player, monsters, [originalRandomDirection()])) return;
        }
    }

    /** AngbandPlus melee2.cpp tries ordered local moves instead of legacy BFS.
     * Source door/wall abilities are not faked in the current tile model.
     */
    private attackOriginal(monster: Monster, player: Player, monsters: Monster[]): void {
        if (applyOriginalMonsterBlows(monster, player)) {
            // melee1.cpp: thieves teleport after finishing all blows.
            blinkOriginalMonster(monster, player, monsters, this.level, Math.random, 25);
        }
    }

    private moveOriginal(
        monster: Monster, player: Player, monsters: Monster[],
        choices: readonly (readonly [number, number])[]
    ): boolean {
        for (const [dx, dy] of choices) {
            const x = monster.x + dx;
            const y = monster.y + dy;
            const passWall = MONSTER_DEFINITIONS[monster.type].originalFlags?.includes("PASS_WALL");
            // The tile model has no permanent-vs-minable distinction: preserve
            // map border walls as impassable, allow ordinary interior walls.
            const canEnter = canWalkAt(this.level, x, y) ||
                (passWall && x > 0 && y > 0 && x < this.level.width - 1 && y < this.level.height - 1 &&
                 this.level.getTile(x, y) !== undefined);
            if (!canEnter) continue;
            if (x === player.x && y === player.y) {
                // melee2.cpp: attack only when the selected, legal move
                // lands on the player's grid. NEVER_MOVE monsters can attack.
                if (monster.originalBlows) this.attackOriginal(monster, player, monsters);
                return true;
            }
            if (monster.immobile) continue;
            if (this.blockedByPlayerMotion(monster.x,monster.y,x,y)) continue;
            if (monsters.some(other => other !== monster && !other.isDead && other.x === x && other.y === y)) continue;
            monster.x = x;
            monster.y = y;
            return true;
        }
        return false;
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
