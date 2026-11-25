'use strict';
if (require.main === module) require('./validation/console-status.cjs').installValidationConsole(__filename);
const assert = require('node:assert/strict');
const { createRuntime } = require('./survival/headless-runtime.cjs');
const ts = require('typescript'), fs = require('fs');
require.extensions['.ts'] = (mod, filename) => mod._compile(ts.transpileModule(fs.readFileSync(filename,'utf8'), {fileName:filename,compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText,filename);
const { DungeonLevel } = require('../src/dungeon/DungeonLevel.ts');
const { Room } = require('../src/dungeon/Room.ts');
const { TileType, VisibilityState } = require('../src/dungeon/Tile.ts');
const { Monster, MonsterType } = require('../src/entities/Monster.ts');
const { Player } = require('../src/entities/Player.ts');
const { MONSTER_DEFINITIONS } = require('../src/data/MonsterConfig.ts');
const { getMonsterCapability, getOriginalMonsterCoverage } = require('../src/data/OriginalMonsterCapabilities.ts');
const { NEW_UTILITY_SPELLS, castOriginalUtilitySpell: cast, teleportOriginalMonster, teleportPlayerToMonster, darkenOriginalTerrain } = require('../src/systems/OriginalUtilitySpells.ts');
const { tryOriginalMonsterSpell } = require('../src/systems/OriginalMonsterSpells.ts');
const { VisibilitySystem } = require('../src/systems/VisibilitySystem.ts');
const { originalMonsterDistance: dist } = require('../src/systems/OriginalMonsterAwareness.ts');
const { ORIGINAL_ENERGY_STEP_MS } = require('../src/systems/OriginalEnergy.ts');
const min=()=>0, max=()=>0.99999;
const grid=(w=40,h=40)=>{const l=new DungeonLevel(w,h,10);for(let y=1;y<h-1;y++)for(let x=1;x<w-1;x++)l.setTileType(x,y,TileType.Floor);return l;};
const quiet=fn=>{const log=console.log;console.log=()=>{};try{return fn();}finally{console.log=log;}};
for(const spell of NEW_UTILITY_SPELLS) assert.equal(getMonsterCapability('spell',spell).status,'partial');
const coverage=getOriginalMonsterCoverage();
assert.equal(coverage.reviewCandidateCount,0);
assert(!coverage.reports.filter(r=>r.nativeDepth>0&&r.nativeDepth<=10).some(r=>r.blockers.some(b=>b.startsWith('spell:'))));
console.log('PASS all five utility handlers registered; no remaining depth 1–10 spell blockers');
{
 const l=grid(), p=new Player(11,10), m=new Monster(10,10,MonsterType.NoviceMage); const a=new Monster(1,1,MonsterType.Jackal);
 assert(teleportOriginalMonster(m,p,[m,a],l,min)); const d=dist(10,10,m.x,m.y); assert(d>=12&&d<=25);assert.notDeepEqual([m.x,m.y],[a.x,a.y]);
 const tiny=grid(4,4), m2=new Monster(1,1,MonsterType.NoviceMage), p2=new Player(2,1);
 assert(teleportOriginalMonster(m2,p2,[m2],tiny,min));
  m2.x=1;m2.y=1;const sealed=new DungeonLevel(3,3,10);sealed.setTileType(1,1,TileType.Floor);assert(!teleportOriginalMonster(m2,p2,[m2],sealed,min));
}
console.log('PASS long-range teleport distance, collision and finite fallback');
{
 const l=grid(), p=new Player(20,20), m=new Monster(10,10,MonsterType.NoviceMage), a=new Monster(9,9,MonsterType.Jackal);
 const blocked=[{x:10,y:9},{x:11,y:9},{x:9,y:10},{x:11,y:10},{x:9,y:11},{x:10,y:11}];
 assert(teleportPlayerToMonster(m,p,[m,a],l,blocked,min));assert.deepEqual([p.x,p.y],[11,11]);
 p.x=20;p.y=20; assert(teleportPlayerToMonster(m,p,[m,a],l,[...blocked,{x:11,y:11}],min));assert.equal(Math.max(Math.abs(p.x-10),Math.abs(p.y-10)),2);
}
console.log('PASS player teleport respects naked floor and expands search');
quiet(()=>{
 const l=grid(),p=new Player(12,10),m=new Monster(10,10,MonsterType.NoviceMage);p.setStatusRandomSource(min);
 cast('SLOW',m,p,l,[m],min);assert.equal(p.slowRemainingMs,4*10*ORIGINAL_ENERGY_STEP_MS);
 cast('SLOW',m,p,l,[m],max);assert.equal(p.slowRemainingMs,11*10*ORIGINAL_ENERGY_STEP_MS);
 p.statusDefenses.freeAction=true;cast('SLOW',m,p,l,[m],max);assert.equal(p.slowRemainingMs,11*10*ORIGINAL_ENERGY_STEP_MS);
 p.statusDefenses.freeAction=false;p.statusDefenses.savingThrowPercent=100;cast('SLOW',m,p,l,[m],max);assert.equal(p.slowRemainingMs,11*10*ORIGINAL_ENERGY_STEP_MS);
});
console.log('PASS original slowness durations, stacking, Free Action and saving throw');
{
 const l=grid(),p=new Player(10,10);const torch=require("../src/data/OriginalLight.ts").createOriginalLight(346);p.addItem(torch);p.equipItem(torch);l.rooms.push(new Room(6,6,10,10));const vis=new VisibilitySystem(l);vis.update(p);assert.equal(l.getTile(14,10).visibility,VisibilityState.Visible);
 darkenOriginalTerrain(l,p);assert(!p.isBlind);assert(l.getTile(14,10).magicallyDarkened);assert.equal(l.getTile(14,10).visibility,VisibilityState.Explored);assert.equal(l.getTile(11,10).visibility,VisibilityState.Visible);assert(!l.getTile(16,10).magicallyDarkened);
 vis.update(p);assert.equal(l.getTile(14,10).visibility,VisibilityState.Explored);p.x=13;vis.update(p);assert.equal(l.getTile(14,10).visibility,VisibilityState.Visible);
}
console.log('PASS persistent local terrain darkness, remembered terrain, no blindness and moving light');
quiet(()=>{
 const r=createRuntime(42);
 try {
  const g=r.game,p=g.player,m=new Monster(p.x,p.y,MonsterType.NoviceMage),race=MONSTER_DEFINITIONS[m.type],saved=race.originalSpells;
  // Use a controlled open patch on the real Game floor, without changing production roster.
  const ox=25,oy=25;for(let y=oy-6;y<=oy+6;y++)for(let x=ox-6;x<=ox+6;x++)g.level.setTileType(x,y,TileType.Floor);
  p.x=ox;p.y=oy;m.x=ox+4;m.y=oy;g.playerRenderer.updatePosition();
  const world=g.monsterSystem.spellWorld; const enemies=[...g.monsters,m];
  try {
   race.originalSpells=['TRAPS']; const before=g.originalPressure.traps.size;assert(tryOriginalMonsterSpell(m,p,g.level,enemies,min,world));assert(g.originalPressure.traps.size>before);assert([...g.originalPressure.traps.values()].some(t=>!t.known&&!t.removed&&Math.max(Math.abs(t.x-p.x),Math.abs(t.y-p.y))===1));
   race.originalSpells=['DARKNESS'];assert(tryOriginalMonsterSpell(m,p,g.level,enemies,min,world));assert(g.level.getTile(ox+3,oy).magicallyDarkened);assert(!p.isBlind);assert(g.lightNearbyTiles());assert(!g.level.getTile(ox+3,oy).magicallyDarkened);
   race.originalSpells=['TELE_TO'];g.input.mouseDestination={x:ox+1,y:oy};g.activePlayerStep={originX:ox-1,originY:oy,targetX:ox,targetY:oy};g.playerRenderer.tweenToEntity(200);
   assert(tryOriginalMonsterSpell(m,p,g.level,enemies,min,world));assert(Math.max(Math.abs(p.x-m.x),Math.abs(p.y-m.y))<=2);assert.equal(g.activePlayerStep,null);assert.equal(g.input.mouseDestination,null);assert(!g.playerRenderer.isMovementTweenActive);
  }finally{race.originalSpells=saved;}
 }finally{r.dispose();}
});
console.log('PASS real Game spell dispatch, hidden traps, scroll relighting and teleport movement cancellation');
