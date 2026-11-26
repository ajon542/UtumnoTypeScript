import type { Application } from "pixi.js";
import { Game } from "../core/Game";
import { MONSTER_DEFINITIONS, type MonsterType } from "../data/MonsterConfig";
import { createSeededRandom, isValidLevelSeed, withRandomSource } from "../systems/SeededLevelGeneration";
import type { ArenaProfile } from "../systems/ArenaProfile";

export type ArenaEncounter = ArenaScenario["encounter"];
export type ArenaSeriesMode = "repeat" | "gauntlet";
export type ArenaRoundResult = { round:number; seed:number; encounter:ArenaEncounter; outcome:"victory"|"defeat"|"timeout"; hp:number; stats:ReturnType<NonNullable<Game["arenaTelemetry"]>["summary"]> };
interface ArenaSeries {
    mode:ArenaSeriesMode; initial:ArenaScenario; encounters:ArenaEncounter[]; timeoutMs:number;
    index:number; running:boolean; phase:"combat"|"cooldown"|"finished"|"stopped"|"error"; cooldownMs:number; remainingMs:number; godMode:boolean; results:ArenaRoundResult[]; error?:string;
}
export interface ArenaScenario {
    version:1; depth:number; seed:number; player:ArenaProfile; godMode?:boolean;
    encounter:{type:MonsterType;quantity:number;distance:number;sleeping:boolean;companions:boolean;startingHP?:number};
}
/** The live run is parked, never mutated by the arena. Loadouts are reconstructed. */
export class ArenaSession {
    private arena: Game | null = null;
    private seed: number | undefined;
    private godMode = false;
    private series: ArenaSeries | null = null;
    public get godModeEnabled(): boolean { return this.arena?.arenaGodModeEnabled ?? this.godMode; }
    public get seriesRunning(): boolean { return this.series?.running ?? false; }
    public seriesReport() {
        const s=this.series;
        return s ? {mode:s.mode, running:s.running, round:s.index+1,total:s.encounters.length, timeoutMs:s.timeoutMs,
            phase:s.phase, cooldownMs:s.cooldownMs, remainingMs:s.remainingMs,
            initial:s.initial, encounters:s.encounters, godMode:s.godMode, results:s.results.slice(),error:s.error,
            victories:s.results.filter(r=>r.outcome==="victory").length, defeats:s.results.filter(r=>r.outcome==="defeat").length,
            timeouts:s.results.filter(r=>r.outcome==="timeout").length} : null;
    }
    public setGodMode(enabled:boolean):void {
        if(!this.arena)throw new Error("Enter the arena first.");
        if(this.seriesRunning)throw new Error("Stop the series before changing god mode.");
        this.arena.setArenaGodMode(enabled);this.godMode=enabled;
    }
    /** Copy the parked, real character into a new empty arena, never by reference. */
    public copyNormal(depth:number,seed:number):void {
        if(this.seriesRunning)throw new Error("Stop the series first.");
        const profile=this.normal.exportArenaPlayer();
        if(profile.hp<=0)throw new Error("Cannot copy a dead character.");
        this.replace(depth,seed,next=>next.importArenaPlayer(profile));this.series=null;
    }
    public startSeries(mode:ArenaSeriesMode,depth:number,seed:number,encounters:ArenaEncounter[],timeoutSeconds:number,cooldownSeconds=5):void {
        if(!this.arena)throw new Error("Enter the arena and configure a character first.");
        if(this.seriesRunning)throw new Error("Stop the current series first.");
        if(!["repeat","gauntlet"].includes(mode)||!Array.isArray(encounters)||!encounters.length||encounters.length>100||!Number.isInteger(timeoutSeconds)||timeoutSeconds<1||timeoutSeconds>3600)throw new Error("Invalid series (1–100 rounds, 1–3600 seconds per round).");
        if(!Number.isInteger(cooldownSeconds)||cooldownSeconds<0||cooldownSeconds>60)throw new Error("Cooldown must be 0–60 whole seconds.");
        const profile=this.arena.exportArenaPlayer();if(profile.hp<=0)throw new Error("Reset or copy a living character first.");
        const queue=encounters.map(e=>({...e}));queue.forEach(e=>this.validateEncounter(e));
        const initial:ArenaScenario={version:1,depth,seed,player:profile,godMode:this.godModeEnabled,encounter:queue[0]};
        this.startRound(initial);
        this.series={mode,initial,encounters:queue,timeoutMs:timeoutSeconds*1000,index:0,running:true,phase:"combat",cooldownMs:cooldownSeconds*1000,remainingMs:0,godMode:this.godMode,results:[]};
    }
    public stopSeries():void {
        if(!this.series?.running)return;
        this.series.running=false;this.series.phase="stopped";this.series.remainingMs=0;
        this.arena?.setArenaBetweenRounds(false);
    }
    public restartSeries():void {
        const s=this.series;if(!s||!this.arena)throw new Error("No series to restart.");
        const previous=this.godMode;this.godMode=s.godMode;
        try{this.startRound(s.initial);}catch(e){this.godMode=previous;throw e;}
        s.index=0;s.results=[];s.error=undefined;s.running=true;s.phase="combat";s.remainingMs=0;
    }
    /** Called by the developer ticker between game ticks. Player input/combat remains the real runtime. */
    public updateSeries(deltaMs=0):boolean {
        const s=this.series,g=this.arena;if(!s?.running||!g)return false;
        if(s.phase==="cooldown") {
            s.remainingMs=Math.max(0,s.remainingMs-(Number.isFinite(deltaMs)?Math.max(0,deltaMs):0));
            return s.remainingMs===0 ? this.advanceRound(s,g) : false;
        }
        g.resolveArenaGodMode();
        const state=g.arenaState(),stats=g.arenaTelemetry!.summary();
        const outcome=state.dead||state.player.hp<=0?"defeat":!state.monsters.some(m=>m.hp>0)?"victory":stats.elapsedMs>=s.timeoutMs?"timeout":null;
        if(!outcome)return false;
        s.results.push({round:s.index+1,seed:this.seed!,encounter:{...s.encounters[s.index]},outcome,hp:state.player.hp,stats});
        if(s.index+1>=s.encounters.length||(s.mode==="gauntlet"&&outcome!=="victory")){
            s.running=false;s.phase="finished";return true;
        }
        if(s.cooldownMs===0)return this.advanceRound(s,g);
        s.phase="cooldown";s.remainingMs=s.cooldownMs;g.setArenaBetweenRounds(true);
        return true;
    }
    private advanceRound(s:ArenaSeries,g:Game):boolean {
        const nextIndex=s.index+1, encounter=s.encounters[nextIndex];
        try {
            if(s.mode==="repeat")this.startRound({...s.initial,seed:(s.initial.seed+nextIndex)>>>0,encounter});
            else {g.clearArenaMonsters();g.resetArenaCombatTelemetry();if(!g.spawnArenaMonsters(encounter.type,encounter.quantity,encounter.distance,encounter.sleeping,encounter.companions,encounter.startingHP))throw new Error("No monsters placed for next wave.");g.setArenaBetweenRounds(false);}
            s.index=nextIndex;s.phase="combat";s.remainingMs=0;
        } catch(e) {this.arena?.setArenaBetweenRounds(false);s.running=false;s.phase="error";s.remainingMs=0;s.error=e instanceof Error?e.message:String(e);}
        return true;
    }
    private startRound(s:ArenaScenario):void {
        this.replace(s.depth,s.seed,next=>{next.importArenaPlayer(s.player);next.resetArenaCombatTelemetry();const e=s.encounter;if(!next.spawnArenaMonsters(e.type,e.quantity,e.distance,e.sleeping,e.companions,e.startingHP))throw new Error("No monsters placed.");},s.godMode??this.godMode);
    }
    private validateEncounter(e:ArenaEncounter):void {
        if(!e||!Object.prototype.hasOwnProperty.call(MONSTER_DEFINITIONS,e.type)||typeof e.type!=="number"||typeof e.sleeping!=="boolean"||typeof e.companions!=="boolean"||!Number.isInteger(e.quantity)||e.quantity<1||e.quantity>20||!Number.isInteger(e.distance)||e.distance<1||e.distance>12||(e.startingHP!==undefined&&(!Number.isInteger(e.startingHP)||e.startingHP<1||e.startingHP>100000)))throw new Error("Invalid encounter.");
    }
    private replace(depth:number,seed:number,setup:(next:Game)=>void,godMode=this.godModeEnabled):void {
        if(!Number.isInteger(depth)||depth<1||depth>100||!isValidLevelSeed(seed))throw new Error("Invalid depth or seed.");
        const old=this.arena,parked=old??this.normal;parked.setRuntimeSuspended(true);let next:Game|undefined;
        try {next=this.create(depth,seed);next.setArenaGodMode(godMode);setup(next);}
        catch(e){next?.dispose();parked.setRuntimeSuspended(false);throw e;}
        this.arena=next;this.seed=seed;this.godMode=godMode;old?.dispose();
    }
    constructor(private readonly normal: Game, private readonly app: Application) {}
    public get currentGame(): Game { return this.arena ?? this.normal; }
    public get active(): boolean { return this.arena !== null; }
    public enter(depth: number, seed?:number): void {
        if (this.arena) throw new Error("Exit the current arena before changing its depth.");
        if (!Number.isInteger(depth) || depth < 1 || depth > 100) throw new Error("Arena depth must be 1–100.");
        if(seed!==undefined&&!isValidLevelSeed(seed))throw new Error("Seed must be a uint32.");
        this.normal.setRuntimeSuspended(true);
        try { this.arena=this.create(depth,seed);this.arena.setArenaGodMode(this.godMode);this.seed=seed; }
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
        this.seed=undefined;this.godMode=false;this.series=null;
        this.normal.setRuntimeSuspended(false);
    }
    public reset(): void { if (!this.arena) throw new Error("Enter the arena first.");
        this.stopSeries();
        if(this.seed===undefined){this.arena.resetArena();return;}
        const old=this.arena;old.setRuntimeSuspended(true);try{this.arena=this.create(old.arenaState().depth,this.seed);this.arena.setArenaGodMode(this.godMode);}catch(e){old.setRuntimeSuspended(false);throw e;}old.dispose();
    }
    public clear(): void { if (!this.arena) throw new Error("Enter the arena first."); this.stopSeries(); this.arena.clearArenaMonsters(); }
    public spawn(type: MonsterType, quantity: number, distance: number, sleeping: boolean, companions: boolean, startingHP?:number): number {
        if (!this.arena) throw new Error("Enter the arena first.");
        if(this.seriesRunning)throw new Error("Stop the series before spawning manually.");
        return this.arena.spawnArenaMonsters(type,quantity,distance,sleeping,companions,startingHP);
    }
    public exportCombatLog() {
        if(!this.arena)throw new Error("Enter the arena first.");
        return {version:1,depth:this.arena.arenaState().depth,seed:this.seed??null,...this.arena.exportArenaCombatLog()};
    }
    public loadPlayer(profile:ArenaProfile,depth:number,seed:number):void {
        if(this.seriesRunning)throw new Error("Stop the series first.");
        this.replace(depth,seed,next=>next.importArenaPlayer(profile));this.series=null;
    }
    /** Import into a fresh seeded world, optionally spawning before time elapses. */
    public loadScenario(s:ArenaScenario,start=true):number {
        if(!s||s.version!==1||!Number.isInteger(s.depth)||s.depth<1||s.depth>100||!isValidLevelSeed(s.seed)||!s.encounter)throw new Error("Invalid scenario.");
        if(s.godMode!==undefined&&typeof s.godMode!=="boolean")throw new Error("Invalid God mode setting.");
        const e=s.encounter;if(typeof e.type!=="number"||!Object.prototype.hasOwnProperty.call(MONSTER_DEFINITIONS,e.type)||typeof e.sleeping!=="boolean"||typeof e.companions!=="boolean")throw new Error("Invalid encounter.");
        this.validateEncounter(e);
        if(this.seriesRunning)throw new Error("Stop the series first.");
        let count=0;this.replace(s.depth,s.seed,next=>{next.importArenaPlayer(s.player);if(start){count=next.spawnArenaMonsters(e.type,e.quantity,e.distance,e.sleeping,e.companions,e.startingHP);if(!count)throw new Error("No monsters placed.");}},s.godMode??this.godModeEnabled);this.series=null;return count;
    }
}
