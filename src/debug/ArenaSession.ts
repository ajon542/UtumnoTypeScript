import type { Application } from "pixi.js";
import { Game } from "../core/Game";
import type { MonsterType } from "../data/MonsterConfig";

/** The live run is parked, never re-generated or copied into the arena. */
export class ArenaSession {
    private arena: Game | null = null;
    constructor(private readonly normal: Game, private readonly app: Application) {}
    public get currentGame(): Game { return this.arena ?? this.normal; }
    public get active(): boolean { return this.arena !== null; }
    public enter(depth: number): void {
        if (this.arena) throw new Error("Exit the current arena before changing its depth.");
        if (!Number.isInteger(depth) || depth < 1 || depth > 100) throw new Error("Arena depth must be 1–100.");
        this.normal.setRuntimeSuspended(true);
        try { this.arena = new Game(this.app, depth); }
        catch (error) { this.normal.setRuntimeSuspended(false); throw error; }
    }
    public exit(): void {
        if (!this.arena) return;
        this.arena.dispose();
        this.arena = null;
        this.normal.setRuntimeSuspended(false);
    }
    public reset(): void { if (!this.arena) throw new Error("Enter the arena first."); this.arena.resetArena(); }
    public clear(): void { if (!this.arena) throw new Error("Enter the arena first."); this.arena.clearArenaMonsters(); }
    public spawn(type: MonsterType, quantity: number, distance: number, sleeping: boolean, companions: boolean): number {
        if (!this.arena) throw new Error("Enter the arena first.");
        return this.arena.spawnArenaMonsters(type,quantity,distance,sleeping,companions);
    }
}
