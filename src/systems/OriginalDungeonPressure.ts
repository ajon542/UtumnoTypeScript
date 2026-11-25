import { DungeonLevel } from "../dungeon/DungeonLevel";
import { TileType, VisibilityState } from "../dungeon/Tile";
import { Monster } from "../entities/Monster";
import { Player } from "../entities/Player";
import { MonsterSpawner } from "./MonsterSpawner";
import { originalMonsterDistance } from "./OriginalMonsterAwareness";
import { canWalkAt } from "./StairCollision";

/** Original AngbandPlus consts.h MAX_M_ALLOC_CHANCE and MAX_SIGHT. */
export const ORIGINAL_REINFORCEMENT_CHANCE = 160;
/** dungeon.cpp process_world() executes only when game_turn % 10 === 0. */
export const ORIGINAL_WORLD_PROCESS_INTERVAL = 10;
export const ORIGINAL_REINFORCEMENT_MIN_DISTANCE = 15; // alloc_monster(MAX_SIGHT + 5,...)

/** object.cpp pick_trap: 0x10 + rand_int(16), regardless of shallow depth.
 * The original creates invisible/untyped traps and chooses the type on reveal. */
export const ORIGINAL_TRAP_KINDS = [
    "TRAP_DOOR", "OPEN_PIT", "SPIKED_PIT", "POISON_PIT", "SUMMON", "TELEPORT",
    "FIRE", "ACID", "DART_SLOW", "DART_STR", "DART_DEX", "DART_CON",
    "GAS_BLIND", "GAS_CONFUSE", "GAS_POISON", "GAS_SLEEP"
] as const;
export type OriginalTrapKind = typeof ORIGINAL_TRAP_KINDS[number];
export interface OriginalTrap { x: number; y: number; known: boolean; kind?: OriginalTrapKind; removed?: boolean; }
export interface OriginalTrapOutcome { kind: OriginalTrapKind; moved: boolean; descend: boolean; addedMonsters: Monster[]; damage: number; }
const capped = (random: () => number): number => Math.min(0.999999999, Math.max(0, random()));
const r0 = (n: number, random: () => number): number => Math.floor(capped(random) * n);
const r1 = (n: number, random: () => number): number => r0(Math.max(1, n), random) + 1;
const dice = (count: number, sides: number, random: () => number): number => {
    let total = 0;
    for (let i = 0; i < count; i++) total += r1(sides, random);
    return total;
};

/** Rendering-independent encounter-pressure coordinator shared by browser and bot.
 * A fresh instance owns exactly one dungeon floor. Monsters and unique registry
 * remain owned by MonsterSpawner. No clock advances while in town. */
export class OriginalDungeonPressure {
    public readonly traps = new Map<string, OriginalTrap>();
    private worldTicks = 0;

    constructor(
        private readonly level: DungeonLevel,
        private readonly spawner: MonsterSpawner,
        private readonly monsters: Monster[],
        private readonly player: Player,
        private readonly random: () => number = Math.random,
        private readonly additionalOccupied: () => readonly {x:number;y:number}[] = () => []
    ) {}

    /** generate.cpp: k=clamp(depth/3,2,10); randint(k) hidden traps.
     * Spawns only on naked floor (not player/monster/stair/chest/loot), with
     * a finite candidate set to avoid a loop on small or packed floors. */
    public generateTraps(blocked: readonly {x: number; y: number}[] = []): void {
        this.traps.clear();
        if (this.level.depth <= 0) return;
        const k = Math.max(2, Math.min(10, Math.floor(this.level.depth / 3)));
        const count = r1(k, this.random);
        const blockedKeys = new Set([...blocked, ...this.additionalOccupied()].map(p => `${p.x},${p.y}`));
        blockedKeys.add(`${this.player.x},${this.player.y}`);
        for (const m of this.monsters) if (!m.isDead) blockedKeys.add(`${m.x},${m.y}`);
        const available: {x: number; y: number}[] = [];
        for (let y = 1; y < this.level.height - 1; y++) {
            for (let x = 1; x < this.level.width - 1; x++) {
                if (this.level.getTile(x, y)?.type === TileType.Floor && canWalkAt(this.level, x, y) &&
                    !blockedKeys.has(`${x},${y}`)) available.push({ x, y });
            }
        }
        for (let i = 0; i < count && available.length; i++) {
            const [position] = available.splice(r0(available.length, this.random), 1);
            this.traps.set(`${position.x},${position.y}`, { ...position, known: false });
        }
        console.log(`[UTUMNO][BALANCE][TRAPS][GENERATE] Depth ${this.level.depth} | Count ${this.traps.size}`);
    }

    /** dungeon.cpp process_world returns unless game_turn % 10 == 0.
     * The host calls this once per fixed simulation step, but only one in ten
     * calls may attempt generation. A successful chance places a single race and its source
     * FRIENDS group beyond 15 original-distance tiles, awake (slp=false). */
    public worldStep(): Monster[] {
        if (this.level.depth <= 0) return [];
        this.worldTicks++;
        // Source process_world returns for nine of every ten game turns.
        // Do not consume RNG on skipped turns: this is critical for parity.
        if (this.worldTicks % ORIGINAL_WORLD_PROCESS_INTERVAL !== 0) return [];
        if (r0(ORIGINAL_REINFORCEMENT_CHANCE, this.random) !== 0) return [];
        const added = this.spawner.spawnReinforcement(
            this.level, this.player.x, this.player.y, this.monsters, this.random, [...[...this.traps.values()].filter(t => !t.removed), ...this.additionalOccupied()]);
        this.monsters.push(...added);
        if (added.length) {
            const parent = added[0];
            const parentDistance = originalMonsterDistance(parent.x,parent.y,this.player.x,this.player.y);
            const nearest = Math.min(...added.map(m => originalMonsterDistance(m.x,m.y,this.player.x,this.player.y)));
            // No RNG: diagnostic evidence for unexpected on-screen group pop-in.
            console.log(`[UTUMNO][BALANCE][MONSTER][PERIODIC_SPAWN] Depth ${this.level.depth} | Tick ${this.worldTicks} | Added ${added.length} | Total ${this.monsters.filter(m => !m.isDead).length} | Parent (${parent.x},${parent.y}) | ParentDistance ${parentDistance} | NearestGroupDistance ${nearest} | Tiles ${added.map(m=>`${m.x},${m.y}`).join(';')}`);
        }
        return added;
    }

    /** Scroll summon uses the same source-backed near-player allocator as summon traps.
     * It must register uniques in the live registry and exclude occupied loot/trap tiles. */
    public summonNearby(): Monster[] {
        const added: Monster[] = [];
        // cmd6.cpp re-evaluates randint(3) on every loop condition.
        for (let i = 0; i < r1(3, this.random); i++) {
            const blocked = [...this.additionalOccupied(), ...[...this.traps.values()].filter(t => !t.removed)];
            const next = this.spawner.spawnNearPlayer(this.level, this.player.x, this.player.y, this.monsters, this.random, blocked);
            this.monsters.push(...next);
            added.push(...next);
        }
        return added;
    }

    /** Source GF_MAKE_TRAP: hidden traps on naked floor in radius one.
     * Trap creation is not observable merely because hidden traps are placed. */
    public createAdjacentTraps(): number {
        const occupied = new Set([...this.additionalOccupied(), ...this.monsters.filter(m => !m.isDead), this.player].map(p => `${p.x},${p.y}`));
        let count = 0;
        for (let y = this.player.y - 1; y <= this.player.y + 1; y++) {
            for (let x = this.player.x - 1; x <= this.player.x + 1; x++) {
                const key = `${x},${y}`;
                const trap = this.traps.get(key);
                if (occupied.has(key) || (trap && !trap.removed) ||
                    this.level.getTile(x, y)?.type !== TileType.Floor || !canWalkAt(this.level, x, y)) continue;
                this.traps.set(key, { x, y, known: false });
                count++;
            }
        }
        return count;
    }

    /** Source GF_KILL_DOOR: remove adjacent traps, identify only if visible. */
    public destroyAdjacentTraps(): boolean {
        let observed = false;
        for (const trap of this.traps.values()) {
            if (trap.removed || originalMonsterDistance(trap.x, trap.y, this.player.x, this.player.y) > 1) continue;
            trap.removed = true;
            if (!this.player.isBlind && this.level.getTile(trap.x, trap.y)?.visibility === VisibilityState.Visible) observed = true;
        }
        return observed;
    }

    /** Detection assigns the original trap type without triggering its effect. */
    public revealTrap(trap: OriginalTrap): boolean {
        if (trap.removed || trap.known) return false;
        if (!trap.kind) trap.kind = ORIGINAL_TRAP_KINDS[r0(ORIGINAL_TRAP_KINDS.length, this.random)];
        trap.known = true;
        return true;
    }

    public triggerAt(x: number, y: number): OriginalTrapOutcome | null {
        const trap = this.traps.get(`${x},${y}`);
        if (!trap || trap.removed) return null;
        if (!trap.kind) trap.kind = ORIGINAL_TRAP_KINDS[r0(ORIGINAL_TRAP_KINDS.length, this.random)];
        trap.known = true;
        const kind = trap.kind;
        const hpBefore = this.player.health;
        let moved = false, descend = false;
        let addedMonsters: Monster[] = [];
        const harm = (amount: number): void => this.player.takeDamage(amount);
        switch (kind) {
            case "TRAP_DOOR":
                if (!this.player.effectiveStatusDefenses.featherFall) harm(dice(2, 8, this.random));
                descend = true;
                break;
            case "OPEN_PIT":
                if (!this.player.effectiveStatusDefenses.featherFall) harm(dice(2, 6, this.random));
                break;
            case "SPIKED_PIT":
            case "POISON_PIT": {
                if (this.player.effectiveStatusDefenses.featherFall) break;
                let amount = dice(2, 6, this.random);
                if (r0(2, this.random) === 0) {
                    amount *= 2;
                    this.player.applyOriginalCut(r1(amount, this.random));
                    if (kind === "POISON_PIT" && !this.player.effectiveStatusDefenses.poisonResistance && !this.player.effectiveStatusDefenses.poisonOpposition) {
                        this.player.applyOriginalPoisonTurns(r1(amount * 2, this.random));
                        amount *= 2;
                    }
                }
                harm(amount);
                break;
            }
            case "SUMMON": {
                trap.removed = true; // source consumes the trap before summoning
                const count = 2 + r1(3, this.random);
                for (let i = 0; i < count; i++) {
                    const added = this.spawner.spawnNearPlayer(
                        this.level, this.player.x, this.player.y, this.monsters, this.random);
                    this.monsters.push(...added);
                    addedMonsters.push(...added);
                }
                break;
            }
            case "TELEPORT": {
                const spots: {x: number; y: number}[] = [];
                for (let cy = 1; cy < this.level.height - 1; cy++) {
                    for (let cx = 1; cx < this.level.width - 1; cx++) {
                        if (!canWalkAt(this.level, cx, cy) ||
                            this.monsters.some(m => !m.isDead && m.x === cx && m.y === cy)) continue;
                        if (originalMonsterDistance(cx, cy, x, y) > 10) spots.push({ x: cx, y: cy });
                    }
                }
                if (spots.length) {
                    const dest = spots[r0(spots.length, this.random)];
                    this.player.x = dest.x; this.player.y = dest.y;
                    moved = true;
                }
                break;
            }
            case "FIRE": this.player.takeOriginalElementalDamage("FIRE", dice(4, 6, this.random)); break;
            case "ACID": this.player.takeOriginalElementalDamage("ACID", dice(4, 6, this.random)); break;
            case "DART_SLOW":
            case "DART_STR":
            case "DART_DEX":
            case "DART_CON": {
                // Original test_hit(125, player AC, true): 5% auto miss and
                // 5% auto hit; otherwise roll 0..124 against AC*3/4.
                const roll = r0(100, this.random);
                const hit = roll < 5 ? true : roll >= 10 && r0(125, this.random) >= Math.floor(this.player.defensePower * 3 / 4);
                if (hit) {
                    harm(dice(1, 4, this.random));
                    if (kind === "DART_SLOW") this.player.applyOriginalSlowTurns(20 + r0(20, this.random));
                    if (kind === "DART_STR") this.player.applyOriginalStatDrain("STR", this.random);
                    if (kind === "DART_DEX") this.player.applyOriginalStatDrain("DEX", this.random);
                    if (kind === "DART_CON") this.player.applyOriginalStatDrain("CON", this.random);
                }
                break;
            }
            case "GAS_BLIND":
                if (!this.player.effectiveStatusDefenses.blindnessResistance) this.player.applyOriginalSpellStatus("BLIND", 25 + r0(50, this.random));
                break;
            case "GAS_CONFUSE":
                if (!this.player.effectiveStatusDefenses.confusionResistance) this.player.applyOriginalSpellStatus("CONF", 10 + r0(20, this.random));
                break;
            case "GAS_POISON":
                if (!this.player.effectiveStatusDefenses.poisonResistance && !this.player.effectiveStatusDefenses.poisonOpposition)
                    this.player.applyOriginalPoisonTurns(10 + r0(20, this.random));
                break;
            case "GAS_SLEEP":
                if (!this.player.effectiveStatusDefenses.freeAction) this.player.applyOriginalSleepTurns(5 + r0(10, this.random));
                break;
        }
        const damage = Math.max(0, hpBefore - this.player.health);
        console.log(`[UTUMNO][BALANCE][TRAP][TRIGGER] ${kind} | Depth ${this.level.depth} | Position ${x},${y} | Damage ${damage} | Player ${this.player.health}/${this.player.maxHealth}`);
        return { kind, moved, descend, addedMonsters, damage };
    }
}
