'use strict';
if (require.main === module) require('./validation/console-status.cjs').installValidationConsole(__filename);
const assert = require('node:assert/strict');
const fs = require('node:fs');
const ts = require('typescript');
require.extensions['.ts'] = (mod, filename) => mod._compile(ts.transpileModule(fs.readFileSync(filename, 'utf8'), {
    fileName: filename, compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 }
}).outputText, filename);
const { OriginalDungeonLayout } = require('../src/dungeon/OriginalDungeonLayout.ts');
const { originalStairArrival, placeOriginalStairs, stairApproach } = require('../src/dungeon/OriginalStairPlacement.ts');
const { TileType, STAIR_DIRECTIONS } = require('../src/dungeon/Tile.ts');
const { canWalkAt } = require('../src/systems/StairCollision.ts');
const { stairAtEntrance } = require('../src/systems/StairFootprint.ts');
const { createLevelRandom } = require('../src/systems/SeededLevelGeneration.ts');
const { TownGenerator } = require('../src/dungeon/TownGenerator.ts');
const { LevelGenerationSystem } = require('../src/systems/LevelGenerationSystem.ts');
const { DungeonLevel } = require('../src/dungeon/DungeonLevel.ts');
const { VisibilitySystem } = require('../src/systems/VisibilitySystem.ts');
const { Player } = require('../src/entities/Player.ts');
const dirs = [[0,1],[1,0],[0,-1],[-1,0]];
const signature = l => l.tiles.map(row => row.map(t => `${t.type}${t.stairFacing||'-'}`).join('')).join('\n');
const counts = { up: new Set(), down: new Set() };
const facings = { up: new Set(), down: new Set() };
let corridorStairs=0;
for (let seed=0;seed<300;seed++) {
    const depth = 1+seed%100;
    const level = new OriginalDungeonLayout(createLevelRandom(seed,depth)).generate(198,66,depth);
    const terrain=new OriginalDungeonLayout(createLevelRandom(seed,depth)).generateTerrain(198,66,depth);
    for(const t of level.tiles.flat()) {
        const before=terrain.getTile(t.x,t.y);
        if(t.stairFacing) assert.equal(before.type,TileType.Wall);
        else assert.equal(t.type,before.type);
        assert.equal(canWalkAt(level,t.x,t.y),canWalkAt(terrain,t.x,t.y));
    }
    const all=level.tiles.flat().filter(t=>t.type===TileType.StairsUp||t.type===TileType.StairsDown);
    for (const direction of ['up','down']) {
        const type=direction==='up'?TileType.StairsUp:TileType.StairsDown;
        const stairs=all.filter(t=>t.type===type);
        assert(stairs.length>=4&&stairs.length<=6, `seed ${seed}: ${direction} count`);
        counts[direction].add(stairs.length);
        for(const r of [0,0.25,0.5,0.75,0.999999]) {
            const p=originalStairArrival(level,direction,()=>r);
            assert(canWalkAt(level,p.x,p.y));
            assert.equal(stairAtEntrance(level,p.x,p.y,depth),direction);
        }
        for(const s of stairs) {
            assert(s.stairFacing in STAIR_DIRECTIONS);
            facings[direction].add(s.stairFacing);
            const approach=stairApproach(level,s);
            assert(approach);
            assert.equal(stairAtEntrance(level,approach.x,approach.y,depth),direction);
            assert(!canWalkAt(level,s.x,s.y));
            assert(!s.isWalkable);
            assert.equal(dirs.filter(([dx,dy])=>canWalkAt(level,s.x+dx,s.y+dy)).length,1);
            assert(all.every(o=>o===s||JSON.stringify(stairApproach(level,o))!==JSON.stringify(approach)));
            if(!level.rooms.some(r=>approach.x>=r.x&&approach.x<r.x+r.width&&approach.y>=r.y&&approach.y<r.y+r.height)) corridorStairs++;
        }
    }
    const start=originalStairArrival(level,'up',()=>0), key=(x,y)=>y*level.width+x;
    const queue=[start], seen=new Set([key(start.x,start.y)]);
    for(let i=0;i<queue.length;i++) for(const [dx,dy] of dirs) {
        const x=queue[i].x+dx,y=queue[i].y+dy,k=key(x,y);
        if(canWalkAt(level,x,y)&&!seen.has(k)){seen.add(k);queue.push({x,y});}
    }
    assert.equal(seen.size,level.tiles.flat().filter(t=>canWalkAt(level,t.x,t.y)).length,`seed ${seed}: disconnected floor`);
    if(seed%30===0) assert.equal(signature(level),signature(new OriginalDungeonLayout(createLevelRandom(seed,depth)).generate(198,66,depth)));
}
assert.deepEqual([...counts.up].sort(),[4,5,6]);
assert.deepEqual([...counts.down].sort(),[4,5,6]);
assert.deepEqual([...facings.up].sort(),['E','N','S','W']);
assert.deepEqual([...facings.down].sort(),['E','N','S','W']);
assert(corridorStairs>0);
console.log(`PASS 300 seeded layouts: all eight orientations, 4–6 stairs each way, ${corridorStairs} corridor stairs, zero floor changes, connected floors and deterministic replay`);
const corridor=new DungeonLevel(40,7,1);
for(let x=1;x<39;x++) corridor.setTileType(x,3,TileType.Floor);
assert(placeOriginalStairs(corridor,createLevelRandom(123,1)));
for(let x=1;x<39;x++) assert(canWalkAt(corridor,x,3));
for(const [facing,[dx,dy]] of Object.entries(STAIR_DIRECTIONS)) for(const type of [TileType.StairsUp,TileType.StairsDown]) {
    const fixture=new DungeonLevel(9,9,1);
    for(let y=1;y<8;y++) for(let x=1;x<8;x++) fixture.setTileType(x,y,TileType.Floor);
    fixture.setTileType(4,4,type);fixture.getTile(4,4).stairFacing=facing;
    assert.equal(stairAtEntrance(fixture,4+dx,4+dy,1),type===TileType.StairsUp?'up':'down');
    assert.equal(stairAtEntrance(fixture,4,4,1),null);
    for(const [ox,oy] of dirs) if(ox!==dx||oy!==dy) assert.equal(stairAtEntrance(fixture,4+ox,4+oy,1),null);
    assert(!new VisibilitySystem(fixture).hasLineOfSight(4+dx,4+dy,4-dx,4-dy));
    assert(new VisibilitySystem(fixture).hasLineOfSight(4+dx,4+dy,4,4));
    fixture.setTileType(4,4,TileType.Floor);assert(fixture.getTile(4,4).isWalkable);assert.equal(fixture.getTile(4,4).stairFacing,undefined);
}
console.log('PASS narrow corridor allocation, all directional entrance restrictions, visibility occlusion and tile replacement');
const generation=new LevelGenerationSystem(new TownGenerator()), player=new Player(0,0);
const before=player.inventory;
for(const [depth,direction] of [[1,'up'],[2,'up'],[1,'down'],[0,'down']]) {
    const result=generation.generate(depth,direction,player);
    assert.equal(result.player,player);assert.equal(player.inventory,before);
    assert.equal(stairAtEntrance(result.level,player.x,player.y,depth),direction);
    if(depth===0){const tile=result.level.getTile(player.x,player.y);assert.equal(tile.type,TileType.StairsDown);assert.equal(tile.stairFacing,undefined);assert(tile.isWalkable);}
}
console.log('PASS level transitions, matching return stairs, town entry and player identity');
