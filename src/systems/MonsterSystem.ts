import type { CombatObserver } from "./CombatTelemetry";
import { originalMoveDirections, originalRandomDirection, originalMonsterWillRun } from "./OriginalMonsterMovement";
import { applyOriginalMonsterBlows } from "./OriginalMonsterCombat";
import { tryOriginalReproduction } from "./OriginalReproduction";
import { UtilitySpellWorld } from "./OriginalUtilitySpells";
import { tryOriginalMonsterSpell, blinkOriginalMonster } from "./OriginalMonsterSpells";
import { originalMonsterDistance, originalMonsterSensesPlayer } from "./OriginalMonsterAwareness";
import { canWalkAt } from "./StairCollision";
import { GridTransit, visuallyCrosses } from "./MovementTransit";

import { DungeonLevel } from "../dungeon/DungeonLevel";
import { Monster, rollDice } from "../entities/Monster";
import { MONSTER_DEFINITIONS } from "../data/MonsterConfig";
import { Player } from "../entities/Player";
import { PathfindingSystem } from "./PathfindingSystem";
import { VisibilitySystem } from "./VisibilitySystem";

export class MonsterSystem {
    private readonly pathfinding: PathfindingSystem;
    private readonly lineOfSight: VisibilitySystem;
    private playerInFlight: GridTransit | null = null;
    private spellWorld?: UtilitySpellWorld;
    public observer?: CombatObserver;
    public onSpellFeedback?: (spell:string,damage:number,fearApplied:boolean)=>void;

    private reproductionBlocked: (x: number, y: number) => boolean = () => false;
    public setReproductionBlocked(blocked: (x: number, y: number) => boolean): void { this.reproductionBlocked = blocked; }

    public setSpellWorld(world: UtilitySpellWorld): void { this.spellWorld = world; }

    /** Game supplies the player's still-animated movement segment before
     * each monster action. Headless bot leaves this unset. */
    public setPlayerInFlight(step: GridTransit | null): void { this.playerInFlight = step; }

    private blockedByPlayerMotion(fromX:number,fromY:number,toX:number,toY:number): boolean {
        if (!this.playerInFlight) return false;
        const motion=this.playerInFlight;
        if (toX===motion.from.x && toY===motion.from.y) return true;
        return visuallyCrosses({from:{x:fromX,y:fromY},to:{x:toX,y:toY}},motion);
    }

    constructor(
        private readonly level: DungeonLevel
    ) {
        this.pathfinding = new PathfindingSystem(level);
        this.lineOfSight = new VisibilitySystem(level);
    }


    public update(monsters: Monster[], player: Player): void {
        // Offspring cannot act in the same energy tick in which they are born.
        const initialCount = monsters.length;
        for (let i = 0; i < initialCount; i++) {
            const monster = monsters[i];
            if (monster.isDead) {
                continue;
            }

            if (!monster.canAct()) {
                continue;
            }

            this.observer?.({kind:"monster-energy-action", monster:monster.type, x:monster.x,y:monster.y});
            const sourceDistance = originalMonsterDistance(monster.x, monster.y, player.x, player.y);
            const awareness = MONSTER_DEFINITIONS[monster.type].originalAwareness ?? 0;
            const seesPlayer = sourceDistance <= 10 && this.lineOfSight.hasLineOfSight(
                monster.x, monster.y, player.x, player.y);
            if (!originalMonsterSensesPlayer(sourceDistance, awareness, seesPlayer)) continue;
            if (monster.processOriginalSleep(sourceDistance)) continue;
            if(monster.originalConfusion>0)monster.processOriginalConfusion();
            const offspring = tryOriginalReproduction(monster, player, this.level, monsters, Math.random,
                (x,y) => (this.playerInFlight?.from.x === x && this.playerInFlight?.from.y === y) || this.reproductionBlocked(x,y));
            if (offspring) { monsters.push(offspring); continue; }

            {
                // Source melee2.cpp: spells are attempted before random movement,
                // approach and melee, using the same earned monster action.
                const world = this.spellWorld;
                if (tryOriginalMonsterSpell(monster, player, this.level, monsters, Math.random, world && {
                    ...world, playerTransitOrigin: this.playerInFlight?.from,
                    playerTeleported: () => { this.playerInFlight = null; world.playerTeleported(); }
                }, this.observer, this.onSpellFeedback)) continue;
                const target = { x: player.x, y: player.y };
                const randomMovement = monster.originalConfusion>0 || (monster.originalRandomMovement > 0 && Math.random() * 100 < monster.originalRandomMovement);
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
            }
        }
    }


    /** Random movements draw a new direction only if the previous attempt failed. */
    private moveOriginalRandom(monster: Monster, player: Player, monsters: Monster[]): void {
        for (let i = 0; i < 4; i++) {
            if (this.moveOriginal(monster, player, monsters, [originalRandomDirection()])) return;
        }
    }

    /** AngbandPlus melee2.cpp tries ordered local moves instead of BFS.
     * Source door/wall abilities are not faked in the current tile model.
     */
    private attackOriginal(monster: Monster, player: Player, monsters: Monster[]): void {
        if (applyOriginalMonsterBlows(monster, player, Math.random, this.observer)) {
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

}
