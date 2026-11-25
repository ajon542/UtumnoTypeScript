import { OriginalUniqueRegistry } from "../data/OriginalUniqueRegistry";
import { originalGroupTarget } from "../data/OriginalMonsterGroups";
import { ORIGINAL_MONSTER_BY_ID } from "../data/OriginalMonsterCatalog";
import { VisibilitySystem } from "./VisibilitySystem";
import { MonsterType, MONSTER_DEFINITIONS } from "../data/MonsterConfig";
import { originalMonsterAttempts } from "../data/OriginalPopulationRules";
import { TileType } from "../dungeon/Tile";
import { canWalkAt } from "./StairCollision";
import { DungeonLevel } from "../dungeon/DungeonLevel";
import { Monster } from "../entities/Monster";
import { originalMonsterDistance } from "./OriginalMonsterAwareness";
import { rollMonsterType } from "../data/MonsterSpawnSelection";
export class MonsterSpawner {
    /** Survives floor regeneration, but a new spawner starts an independent run. */
    public readonly uniqueRegistry = new OriginalUniqueRegistry();
    public spawn(level: DungeonLevel, playerX: number, playerY: number,
        options: { ignoreUniqueHistory?: boolean } = {}): Monster[] {
        const monsters: Monster[] = [];
        const ignoreSlain = options.ignoreUniqueHistory === true;

            this.uniqueRegistry.beginLevel();
            const available: {x:number;y:number}[] = [];
            for (let y = 1; y < level.height - 1; y++) {
                for (let x = 1; x < level.width - 1; x++) {
                    if (level.getTile(x, y)?.type !== TileType.Floor || !canWalkAt(level, x, y)) continue;
                    // Source alloc_monster(0, TRUE, depth): no artificial arrival exclusion.
                    // Only the occupied player tile and non-naked tiles are invalid.
                    if (x === playerX && y === playerY) continue;
                    available.push({x, y});
                }
            }
            const attempts = originalMonsterAttempts(level.depth);
            for (let i = 0; i < attempts && available.length; i++) {
                const index = Math.floor(Math.random() * available.length);
                const [position] = available.splice(index, 1);
                const type = rollMonsterType(level.depth, Math.random, t => this.uniqueRegistry.canSpawn(t, ignoreSlain));
                const spawned = new Monster(position.x, position.y, type, level.depth);
                this.uniqueRegistry.track(spawned, ignoreSlain);
                spawned.initializeOriginalSleep();
                monsters.push(spawned);
                this.addCompanions(level, spawned, Math.random, (x,y) => available.some(p => p.x === x && p.y === y), (x,y,companionType) => {
                    const near = available.findIndex(p => p.x === x && p.y === y);
                    if (near < 0) return null;
                    available.splice(near,1);
                    const companion = new Monster(x,y,companionType,level.depth);
                    companion.initializeOriginalSleep();
                    monsters.push(companion);
                    return companion;
                });
            }
            return monsters;
    }

    /** Explicitly selected leader, using the same group/escort algorithm as generation. */
    public spawnSelectedArenaGroup(level: DungeonLevel, x: number, y: number, type: MonsterType,
        px: number, py: number, existing: readonly Monster[], sleeping: boolean, companions: boolean,
        blocked: (x:number,y:number)=>boolean): Monster[] {
        if (!this.uniqueRegistry.canSpawn(type)) return [];
        const leader = new Monster(x,y,type,level.depth);
        this.uniqueRegistry.track(leader);
        if (sleeping) leader.initializeOriginalSleep();
        const result = [leader];
        if (companions) {
            const empty = (x:number,y:number): boolean => level.getTile(x,y)?.type === TileType.Floor &&
                (x !== px || y !== py) && !blocked(x,y) &&
                ![...existing,...result].some(m => !m.isDead && m.x===x && m.y===y);
            this.addCompanions(level,leader,Math.random,empty,(x,y,t) => {
                if (!empty(x,y)) return null;
                const member = new Monster(x,y,t,level.depth);
                if (sleeping) member.initializeOriginalSleep();
                result.push(member); return member;
            });
        }
        return result;
    }

    /** Source alloc_monster(MAX_SIGHT+5,FALSE,depth), one allocation attempt
     * with source FRIENDS groups, no forced sleep. Checks player and occupied
     * spaces; never moves existing monsters. */
    public spawnReinforcement(level: DungeonLevel, playerX: number, playerY: number,
        existing: readonly Monster[], random: () => number = Math.random, blocked: readonly {x:number;y:number}[] = []): Monster[] {
        const spots = this.originalCandidatePositions(level, playerX, playerY, existing, 15, blocked);
        if (!spots.length) return [];
        const spot = spots[Math.min(spots.length-1, Math.floor(random() * spots.length))];
        return this.spawnOriginalGroupAt(level, spot, existing, false, random, playerX, playerY, blocked);
    }

    /** Source summon_specific placement near the player, adapted to currently
     * available walkable tiles; groups are not multiplied for summon traps. */
    public spawnNearPlayer(level: DungeonLevel, playerX: number, playerY: number,
        existing: readonly Monster[], random: () => number = Math.random, blocked: readonly {x:number;y:number}[] = []): Monster[] {
        const spots = this.originalCandidatePositions(level, playerX, playerY, existing, 0, blocked)
            .filter(p => Math.max(Math.abs(p.x-playerX), Math.abs(p.y-playerY)) <= 4);
        if (!spots.length) return [];
        const spot = spots[Math.min(spots.length-1, Math.floor(random() * spots.length))];
        const type = rollMonsterType(level.depth, random, t => this.uniqueRegistry.canSpawn(t));
        const monster = new Monster(spot.x, spot.y, type, level.depth);
        this.uniqueRegistry.track(monster);
        return [monster];
    }

    private originalCandidatePositions(level: DungeonLevel, px: number, py: number,
        existing: readonly Monster[], minDistance: number, blockedPositions: readonly {x:number;y:number}[] = []): {x:number; y:number}[] {
        const occupied = new Set([...existing.filter(m => !m.isDead), ...blockedPositions].map(m => `${m.x},${m.y}`));
        const spots: {x:number;y:number}[] = [];
        for (let y=1; y<level.height-1; y++) for (let x=1; x<level.width-1; x++) {
            if (level.getTile(x,y)?.type !== TileType.Floor || !canWalkAt(level,x,y)) continue;
            if ((x===px && y===py) || occupied.has(`${x},${y}`)) continue;
            if (originalMonsterDistance(x,y,px,py) <= minDistance) continue;
            spots.push({x,y});
        }
        return spots;
    }

    private spawnOriginalGroupAt(level: DungeonLevel, position: {x:number;y:number},
        existing: readonly Monster[], forceSleep: boolean, random: () => number, playerX: number, playerY: number, blockedPositions: readonly {x:number;y:number}[]): Monster[] {
        const type = rollMonsterType(level.depth, random, t => this.uniqueRegistry.canSpawn(t));
        const monster = new Monster(position.x, position.y, type, level.depth);
        this.uniqueRegistry.track(monster);
        if (forceSleep) monster.initializeOriginalSleep(random);
        const result = [monster];
        const blocked = new Set([...existing.filter(m=>!m.isDead), ...blockedPositions].map(m=>`${m.x},${m.y}`));
        blocked.add(`${position.x},${position.y}`);
        const empty = (x:number,y:number) => canWalkAt(level,x,y) && level.getTile(x,y)?.type === TileType.Floor && !blocked.has(`${x},${y}`) && (x !== playerX || y !== playerY);
        this.addCompanions(level, monster, random, empty, (x,y,type) => {
            if (!empty(x,y)) return null;
            const member = new Monster(x,y,type,level.depth);
            if (forceSleep) member.initializeOriginalSleep(random);
            result.push(member);
            blocked.add(`${x},${y}`);
            return member;
        });
        return result;
    }

    /** Source place_monster_aux/group. Escort selection uses the active pool,
     * exact original racial type and leader native-depth cap. Never recurse
     * into escort placement or admit unique escorts. */
    private addCompanions(level: DungeonLevel, leader: Monster,
        random: () => number, empty: (x:number,y:number)=>boolean, place: (x:number,y:number,type:MonsterType)=>Monster|null): void {
        const definition = MONSTER_DEFINITIONS[leader.type];
        const flags = definition.originalFlags ?? ORIGINAL_MONSTER_BY_ID.get(definition.originalId ?? -1)?.flags ?? [];
        const directions = [[-1,-1],[0,-1],[1,-1],[-1,0],[1,0],[-1,1],[0,1],[1,1]];
        const group = (root: Monster) => {
            const target = originalGroupTarget(level.depth, MONSTER_DEFINITIONS[root.type].originalDepth ?? level.depth, random);
            const queue = [root];
            for (let q=0; q<queue.length && queue.length<target; q++) {
                for (const [dx,dy] of directions) {
                    if (queue.length>=target) break;
                    const member=place(queue[q].x+dx,queue[q].y+dy,root.type);
                    if (member) queue.push(member);
                }
            }
        };
        if (flags.includes('FRIENDS') && !flags.includes('UNIQUE')) group(leader);
        if (!flags.includes('ESCORT')) return;
        const source = ORIGINAL_MONSTER_BY_ID.get(definition.originalId ?? -1);
        if (!source) return;
        const allowed = new Set((Object.keys(MONSTER_DEFINITIONS).map(Number) as MonsterType[]).filter(type => {
            const race = MONSTER_DEFINITIONS[type];
            const data = ORIGINAL_MONSTER_BY_ID.get(race.originalId ?? -1);
            return type !== leader.type && !!data && data.nativeDepth > 0 && data.nativeDepth <= source.nativeDepth &&
                !data.flags.includes('UNIQUE') && data.sourceTypes[0] === source.sourceTypes[0];
        }));
        if (!allowed.size) return;
        const visibility = new VisibilitySystem(level);
        const scatter: {x:number;y:number}[] = [];
        for (let y=leader.y-3;y<=leader.y+3;y++) for(let x=leader.x-3;x<=leader.x+3;x++) {
            if (level.getTile(x,y) && originalMonsterDistance(x,y,leader.x,leader.y)<=3 && visibility.hasLineOfSight(leader.x,leader.y,x,y)) scatter.push({x,y});
        }
        if (!scatter.length) return;
        for (let attempt=0;attempt<50;attempt++) {
            const spot=scatter[Math.floor(random()*scatter.length)];
            // The source checks empty grids before selecting the race. The
            // caller's placement callback also enforces existing occupancy.
            if (!empty(spot.x,spot.y)) continue;
            const type=rollMonsterType(source.nativeDepth,random,t=>allowed.has(t));
            if (!allowed.has(type)) continue;
            const escort=place(spot.x,spot.y,type);
            if (escort && (flags.includes('ESCORTS') || (MONSTER_DEFINITIONS[type].originalFlags ?? ORIGINAL_MONSTER_BY_ID.get(MONSTER_DEFINITIONS[type].originalId ?? -1)?.flags)?.includes('FRIENDS'))) group(escort);
        }
    }

}
