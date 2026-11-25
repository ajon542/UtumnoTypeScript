import type { Application } from "pixi.js";
import { Game } from "../core/Game";
import { MONSTER_DEFINITIONS, type MonsterType } from "../data/MonsterConfig";
import { createSeededRandom, isValidLevelSeed, withRandomSource } from "../systems/SeededLevelGeneration";
import type { ArenaProfile } from "../systems/ArenaProfile";

export interface ArenaScenario {
    version:1; depth:number; seed:number; player:ArenaProfile;
    encounter:{type:MonsterType;quantity:number;distance:number;sleeping:boolean;companions:boolean;startingHP?:number};
}
/** The live run is parked, never re-generated or copied into the arena. */
export class ArenaSession {
    private arena: Game | null = null;
    private seed: number | undefined;
    constructor(private readonly normal: Game, private readonly app: Application) {}
    public get currentGame(): Game { return this.arena ?? this.normal; }
    public get active(): boolean { return this.arena !== null; }
    public enter(depth: number, seed?:number): void {
        if (this.arena) throw new Error("Exit the current arena before changing its depth.");
        if (!Number.isInteger(depth) || depth < 1 || depth > 100) throw new Error("Arena depth must be 1–100.");
        if(seed!==undefined&&!isValidLevelSeed(seed))throw new Error("Seed must be a uint32.");
        this.normal.setRuntimeSuspended(true);
        try { this.arena=this.create(depth,seed);this.seed=seed; }
        catch (error) { this.normal.setRuntimeSuspended(false); throw error; }
    }
    private create(depth:number,seed?:number):Game {
        if(seed===undefined)return new Game(this.app,depth);
        const random=createSeededRandom(seed);return withRandomSource(random,()=>new Game(this.app,depth,random));
    }
    public exit(): void {
        if (!this.arena) return;
        this.arena.dispose();
        this.arena = null;
        this.seed=undefined;
        this.normal.setRuntimeSuspended(false);
    }
    public reset(): void { if (!this.arena) throw new Error("Enter the arena first.");
        if(this.seed===undefined){this.arena.resetArena();return;}
        const old=this.arena;old.setRuntimeSuspended(true);try{this.arena=this.create(old.arenaState().depth,this.seed);}catch(e){old.setRuntimeSuspended(false);throw e;}old.dispose();
    }
    public clear(): void { if (!this.arena) throw new Error("Enter the arena first."); this.arena.clearArenaMonsters(); }
    public spawn(type: MonsterType, quantity: number, distance: number, sleeping: boolean, companions: boolean, startingHP?:number): number {
        if (!this.arena) throw new Error("Enter the arena first.");
        return this.arena.spawnArenaMonsters(type,quantity,distance,sleeping,companions,startingHP);
    }
    /** Import into a fresh seeded world, then spawn before any simulated time elapses. */
    public loadScenario(s:ArenaScenario):number {
        if(!s||s.version!==1||!Number.isInteger(s.depth)||s.depth<1||s.depth>100||!isValidLevelSeed(s.seed)||!s.encounter)throw new Error("Invalid scenario.");
        const e=s.encounter;if(typeof e.type!=="number"||!Object.prototype.hasOwnProperty.call(MONSTER_DEFINITIONS,e.type)||typeof e.sleeping!=="boolean"||typeof e.companions!=="boolean")throw new Error("Invalid encounter.");
        const old=this.arena;const parked=old??this.normal;parked.setRuntimeSuspended(true);
        let next:Game|undefined;
        try{next=this.create(s.depth,s.seed);next.importArenaPlayer(s.player);const count=next.spawnArenaMonsters(e.type,e.quantity,e.distance,e.sleeping,e.companions,e.startingHP);if(!count)throw new Error("No monsters placed.");this.arena=next;this.seed=s.seed;old?.dispose();return count;}
        catch(err){next?.dispose();parked.setRuntimeSuspended(false);throw err;}
    }
}
