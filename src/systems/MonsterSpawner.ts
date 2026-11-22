import { OriginalUniqueRegistry } from "../data/OriginalUniqueRegistry";
import { ORIGINAL_DROP_FLAGS } from "../data/OriginalPopulationData";
import { originalGroupTarget } from "../data/OriginalMonsterGroups";
import { MONSTER_DEFINITIONS } from "../data/MonsterConfig";
import { isOriginalMonsterMode } from "../data/OriginalMonsterMode";
import { originalMonsterAttempts } from "../data/OriginalPopulationRules";
import { TileType } from "../dungeon/Tile";
import { canWalkAt } from "./StairCollision";
import { DungeonLevel } from "../dungeon/DungeonLevel";
import { Monster } from "../entities/Monster";
import { originalMonsterDistance } from "./OriginalMonsterAwareness";
import { rollMonsterType } from "../data/MonsterSpawnSelection";
import { rollRoomMonsterCount } from "../data/RoomContentConfig";
import { findMonsterSpawnPosition } from "./DungeonContentPlacement";
export class MonsterSpawner {
    /** Survives floor regeneration, but a new spawner starts an independent run. */
    public readonly uniqueRegistry = new OriginalUniqueRegistry();
    public spawn(level: DungeonLevel, playerX: number, playerY: number): Monster[] {
        const monsters: Monster[] = [];

        if (isOriginalMonsterMode()) {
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
                const type = rollMonsterType(level.depth, Math.random, t => this.uniqueRegistry.canSpawn(t));
                const spawned = new Monster(position.x, position.y, type, level.depth);
                this.uniqueRegistry.track(spawned);
                spawned.initializeOriginalSleep();
                monsters.push(spawned);
                const sourceId = MONSTER_DEFINITIONS[type]?.originalId;
                const flags = sourceId === undefined ? [] : ORIGINAL_DROP_FLAGS[sourceId] ?? [];
                // Source FRIENDS groups grow breadth-first from the parent.
                // Total includes the first monster; size adjusts for native
                // depth vs dungeon depth (monster.cpp:place_monster_group).
                if (flags.includes("FRIENDS")) {
                    const target = originalGroupTarget(level.depth, MONSTER_DEFINITIONS[type].originalDepth ?? level.depth);
                    const queue = [position];
                    let produced = 1;
                    const directions = [[-1,-1], [0,-1], [1,-1], [-1,0], [1,0], [-1,1], [0,1], [1,1]];
                    for (let q = 0; q < queue.length && produced < target; q++) {
                        const origin = queue[q];
                        for (const [dx, dy] of directions) {
                            if (produced >= target) break;
                            const near = available.findIndex(p => p.x === origin.x + dx && p.y === origin.y + dy);
                            if (near < 0) continue;
                            const [spot] = available.splice(near, 1);
                            const companion = new Monster(spot.x, spot.y, type, level.depth);
                            companion.initializeOriginalSleep();
                            monsters.push(companion);
                            queue.push(spot);
                            produced++;
                        }
                    }
                }
            }
            return monsters;
        }

        // Skip the first room because the player normally
        // enters the dungeon here.
        for (let i = 1; i < level.rooms.length; i++) {
            const room = level.rooms[i];

            const monsterCount = rollRoomMonsterCount(room.type);
            if (monsterCount === null) continue;

            for (let j = 0; j < monsterCount; j++) {
                const position = findMonsterSpawnPosition(level, room, monsters, playerX, playerY);

                if (!position) {
                    continue;
                }

                const monsterType = rollMonsterType(level.depth);

                monsters.push(
                    new Monster(
                        position.x,
                        position.y,
                        monsterType,
                        level.depth
                    )
                );
            }
        }

        return monsters;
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
        existing: readonly Monster[], random: () => number = Math.random): Monster[] {
        const spots = this.originalCandidatePositions(level, playerX, playerY, existing, 0)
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
        const race = MONSTER_DEFINITIONS[type];
        const monster = new Monster(position.x, position.y, type, level.depth);
        this.uniqueRegistry.track(monster);
        if (forceSleep) monster.initializeOriginalSleep(random);
        const result = [monster];
        const flags = race.originalId === undefined ? [] : ORIGINAL_DROP_FLAGS[race.originalId] ?? [];
        if (!flags.includes("FRIENDS")) return result;
        const target = originalGroupTarget(level.depth, race.originalDepth ?? level.depth, random);
        const blocked = new Set([...existing.filter(m=>!m.isDead), ...blockedPositions].map(m=>`${m.x},${m.y}`));
        blocked.add(`${position.x},${position.y}`);
        const queue = [position];
        const dirs = [[-1,-1],[0,-1],[1,-1],[-1,0],[1,0],[-1,1],[0,1],[1,1]];
        for (let i=0; i<queue.length && result.length<target; i++) {
            for (const [dx,dy] of dirs) {
                if (result.length>=target) break;
                const x=queue[i].x+dx,y=queue[i].y+dy;
                if (!canWalkAt(level,x,y) || level.getTile(x,y)?.type !== TileType.Floor || blocked.has(`${x},${y}`) || (x === playerX && y === playerY)) continue;
                const member = new Monster(x,y,type,level.depth);
                if (forceSleep) member.initializeOriginalSleep(random);
                result.push(member);queue.push({x,y});blocked.add(`${x},${y}`);
            }
        }
        return result;
    }

}
