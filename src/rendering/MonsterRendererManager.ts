import { Container, Text } from "pixi.js";
import { GridTransit, GridPosition, visuallyCrosses } from "../systems/MovementTransit";
import { DungeonLevel } from "../dungeon/DungeonLevel";
import { energyAtSpeed, ORIGINAL_ENERGY_PER_ACTION, ORIGINAL_ENERGY_STEP_MS } from "../systems/OriginalEnergy";
import { VisibilityState } from "../dungeon/Tile";
import { Monster } from "../entities/Monster";
import { Player } from "../entities/Player";
import { MONSTER_DEFINITIONS } from "../data/MonsterConfig";
import { originalMonsterRendered } from "../systems/OriginalMonsterVisibility";
import { Direction, EntityRenderer } from "./EntityRenderer";
import { TILE_SIZE } from "../core/GameConfig";

export class MonsterRendererManager {
    private readonly renderers = new Map<Monster, EntityRenderer>();
    private activeTransits = new Map<Monster, GridTransit>();

    // Several focused movement tests instantiate this class via Object.create()
    // without running field initializers. Keep real renderer collision tracking
    // intact while allowing those partial test instances to build the map lazily.
    private get transits(): Map<Monster, GridTransit> {
        return this.activeTransits ?? (this.activeTransits = new Map<Monster, GridTransit>());
    }

    constructor(private readonly world: Container) {}

    public clear(): void {
        for (const renderer of this.renderers.values()) {
            this.world.removeChild(renderer);
            renderer.destroy({ children: true });
        }
        this.renderers.clear();
        this.transits.clear();
    }

    public initialize(monsters: Monster[], level: DungeonLevel, player?: Player): void {
        this.clear();
        for (const monster of monsters) {
            const definition = MONSTER_DEFINITIONS[monster.type];
            const renderer = new EntityRenderer(monster, definition.color, definition.spritePath, definition.spriteSize, definition.spriteSize);
            if (monster.originalMode && definition.name) {
                // Keep the HUD-like crisp glyphs while reducing world-space labels to 8px.
                // High-resolution glyph rasterization matters at small sizes: the old
                // 8px font with a 1px stroke blurred the glyphs at game zoom levels.
                const label = new Text({
                    text: definition.name,
                    resolution: 4,
                    style: {
                        fontFamily: "Arial, sans-serif",
                        fontSize: 8,
                        fontWeight: "normal",
                        fill: 0xffffff,
                        align: "center",
                    },
                });
                label.anchor.set(0.5, 1);
                label.position.set(16, -17);
                label.roundPixels = true;
                label.eventMode = "none";
                renderer.addChild(label);
            }
            renderer.zIndex = monster.y;
            this.renderers.set(monster, renderer);
            this.world.addChild(renderer);
        }
        this.updateVisibility(monsters, level, player);
    }

    /** Add periodically spawned monsters without destroying active movement tweens. */
    public add(monsters: readonly Monster[], level: DungeonLevel, player?: Player): void {
        for (const monster of monsters) {
            if (this.renderers.has(monster)) continue;
            const race = MONSTER_DEFINITIONS[monster.type];
            const renderer = new EntityRenderer(monster, race.color, race.spritePath, race.spriteSize, race.spriteSize);
            if (monster.originalMode && race.name) {
                const label = new Text({text: race.name, resolution: 4,
                    style: {fontFamily: "Arial, sans-serif", fontSize: 8, fill: 0xffffff, align: "center"}});
                label.anchor.set(0.5, 1); label.position.set(16, -17); label.eventMode = "none";
                renderer.addChild(label);
            }
            renderer.zIndex = monster.y;
            this.renderers.set(monster, renderer);
            this.world.addChild(renderer);
        }
        this.updateVisibility(monsters as Monster[], level, player);
    }

    public update(
        monsters: Monster[],
        previousPositions: ReadonlyMap<Monster, { x: number; y: number }>,
        level: DungeonLevel,
        _player?: Player
    ): void {
        for (const monster of monsters) {
            const renderer = this.renderers.get(monster);
            if (!renderer) continue;
            const previous = previousPositions.get(monster);
            if (previous) {
                let direction: Direction | undefined;
                if (monster.x > previous.x) direction = "right";
                else if (monster.x < previous.x) direction = "left";
                else if (monster.y > previous.y) direction = "down";
                else if (monster.y < previous.y) direction = "up";
                if (direction) renderer.setDirection(direction);
            }
            if (previous && (monster.x !== previous.x || monster.y !== previous.y)) {
                const distance = Math.max(Math.abs(monster.x - previous.x), Math.abs(monster.y - previous.y));
                if (distance === 1) {
                    // Finish the approach smoothly, including the final tile into melee.
                    // Snapping at adjacency caused visible one-tile jumps.
                    // Match visual travel time to the next scheduled logical action.
                    // The previous 150ms tween could end before the normal-speed
                    // energy interval, causing robotic pauses.
                    const speed = MONSTER_DEFINITIONS[monster.type].originalSpeed ?? 110;
                    const travelMs = monster.originalMode
                        ? ORIGINAL_ENERGY_STEP_MS * ORIGINAL_ENERGY_PER_ACTION / energyAtSpeed(speed)
                        : 500 * monster.actionInterval;
                    // A movement is reported on a discrete energy tick, while
                    // frames may arrive slightly before/after that tick. Ending
                    // interpolation exactly at the expected next tick produces
                    // a tiny stop/start on each step. Let the visual segment
                    // overlap the next tick by up to ~one frame + one tick;
                    // tweenToEntity retargets from the current *rendered*
                    // position, without changing logical tile occupancy.
                    const continuityMs = monster.originalMode
                        ? Math.min(ORIGINAL_ENERGY_STEP_MS + 16, travelMs * 0.15)
                        : 0;
                    this.transits.set(monster, {from: previous, to: {x:monster.x,y:monster.y}});
                    renderer.tweenToEntity(travelMs + continuityMs);
                } else {
                    // Actual teleports should remain instantaneous.
                    renderer.updatePosition();
                    this.transits.delete(monster);
                }
            }
            renderer.zIndex = monster.y;
        }
        this.updateVisibility(monsters, level, _player);
    }

    public updateTweens(deltaMs: number): void {
        for (const [monster, renderer] of this.renderers) {
            renderer.updateTween(deltaMs);
            if (!renderer.isMovementTweenActive) this.transits.delete(monster);
        }
    }

    /** Monster source tiles are still physically occupied while the sprite
     * is leaving them. Prevent a player action from entering that tile. */
    public getMonsterLeaving(x: number, y: number): Monster | undefined {
        for (const [monster, movement] of this.transits) {
            if (!monster.isDead && movement.from.x === x && movement.from.y === y)
                return monster;
        }
        return undefined;
    }

    /** Check active rendered monster paths, not only intersections of integer
     * tile-to-tile segments. Retargeted tweens may start midway through a tile. */
    public crossesMovingMonster(from: GridPosition, to: GridPosition): boolean {
        for (const [monster, transit] of this.transits) {
            if (monster.isDead) continue;
            const renderer = this.renderers?.get(monster);
            const renderedFrom = renderer?.position
                ? {x: renderer.position.x / TILE_SIZE, y: renderer.position.y / TILE_SIZE}
                : transit.from;
            if (visuallyCrosses({from,to}, {from: renderedFrom, to: transit.to})) return true;
        }
        return false;
    }

    public updateVisibility(monsters: Monster[], level: DungeonLevel, player?: Player): void {
        for (const monster of monsters) {
            const renderer = this.renderers.get(monster);
            if (!renderer) continue;
            const tile = level.getTile(monster.x, monster.y);
            renderer.visible = originalMonsterRendered(monster, tile?.visibility, player);
        }
    }

    public updateCombatEffects(deltaMs: number, target: Monster | null): void {
        for (const [monster, renderer] of this.renderers) {
            renderer.setTargeted(monster === target);
            // Original-monster playtest: always show HP with the compact name label.
            renderer.setHealthBar(monster.health, monster.maxHealth,
                monster.originalMode || monster === target || monster.health < monster.maxHealth);
            renderer.updateCombatEffects(deltaMs);
        }
    }

    public showHit(monster: Monster, attackerX: number, attackerY: number): void {
        this.renderers.get(monster)?.showHit(attackerX, attackerY);
    }

    public remove(monster: Monster): void {
        const renderer = this.renderers.get(monster);
        if (!renderer) return;
        this.world.removeChild(renderer);
        renderer.destroy();
        this.renderers.delete(monster);
        this.transits.delete(monster);
    }
}
