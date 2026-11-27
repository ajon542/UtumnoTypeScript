'use strict';
if(require.main===module)require('./validation/console-status.cjs').installValidationConsole(__filename);
const assert=require('node:assert/strict');
const {createRuntime,modules}=require('./survival/headless-runtime.cjs');
const {originalDeviceKind}=require('../src/data/OriginalDeviceData.ts');
const {ORIGINAL_PROJECTILE_DEVICE_IDS,isOriginalDeviceUsable}=require('../src/data/OriginalDeviceCapabilities.ts');
const {originalDeviceProjection,traceDeviceProjection}=require('../src/systems/OriginalDeviceProjection.ts');
const {DungeonLevel}=require('../src/dungeon/DungeonLevel.ts');
const {Monster,MonsterType}=require('../src/entities/Monster.ts');
const {TILE_SIZE}=require('../src/core/GameConfig.ts');
const {applyOriginalProjectionToMonster}=require('../src/systems/OriginalProjection.ts');
const hi=()=>.99999,lo=()=>0;
const vals=(...a)=>()=>{assert(a.length,'unexpected RNG call');return a.shift();};
const rules=[[270,'ELEC',3,8,20],[271,'COLD',3,8,20],[272,'FIRE',6,8,20],[282,'MISSILE',2,6,20],[294,'ACID',5,8,20],[357,'ELEC',3,8,10],[358,'COLD',5,8,10],[359,'FIRE',8,8,10],[370,'ACID',6,8,10]];
for(const [id,element,n,s,chance] of rules){
 const k=originalDeviceKind(id);assert(isOriginalDeviceUsable(id));
 assert.deepEqual(originalDeviceProjection(k,lo),{shape:'beam',element,damage:n,range:9,radius:0});
 assert.deepEqual(originalDeviceProjection(k,hi),{shape:'bolt',element,damage:n*s,range:9,radius:0});
 for(let roll=0;roll<100;roll++)assert.equal(originalDeviceProjection(k,vals(...Array(n).fill(0),(roll+.5)/100)).shape,roll<chance?'beam':'bolt');
}
const cloud=originalDeviceProjection(originalDeviceKind(290),()=>assert.fail('cloud must not roll damage'));
assert.deepEqual(cloud,{shape:'ball',element:'POIS',damage:12,radius:2,range:9});
assert.equal(ORIGINAL_PROJECTILE_DEVICE_IDS.length,10);for(const id of [269,280,287,288,289,291,292,295,296,297,298,356,363,366,367,368,369])assert(!isOriginalDeviceUsable(id));
console.log('PASS all nine bolt/beam source dice, 900 exact probability buckets, poison cloud, gated unsupported effects');
const map=new DungeonLevel(32,32,1);for(let y=1;y<31;y++)for(let x=1;x<31;x++)map.setTileType(x,y,modules.TileType.Floor);
const o={x:10,y:10},a={x:12,y:10},b={x:14,y:10},t={x:16,y:10},bolt=originalDeviceProjection(originalDeviceKind(282),hi),beam={...bolt,shape:'beam'};
assert.deepEqual(traceDeviceProjection(map,o,t,bolt,[a,b]).cells,[{...a,distance:0}]);
assert.equal(traceDeviceProjection(map,o,t,beam,[a,b]).cells.length,9);
assert.equal(traceDeviceProjection(map,o,t,cloud,[a,b]).impact.x,16);assert(traceDeviceProjection(map,o,t,cloud,[a,b]).cells.some(c=>c.x===14&&c.y===10&&c.distance===2));
assert.equal(traceDeviceProjection(map,o,{x:20,y:10},cloud,[]).cells.length,0);
assert.deepEqual(traceDeviceProjection(map,o,{x:14,y:12},beam,[]).path.slice(0,4),[{x:11,y:10},{x:12,y:11},{x:13,y:11},{x:14,y:12}]);
for(let y=1;y<31;y++)map.setTileType(13,y,modules.TileType.Wall);
assert.equal(traceDeviceProjection(map,o,t,beam,[a,b]).cells.length,3);assert.equal(traceDeviceProjection(map,o,t,cloud,[a,b]).impact.x,12);assert(!traceDeviceProjection(map,o,t,cloud,[a,b]).cells.some(c=>c.x>13));
const red=new Monster(12,10,MonsterType.BabyRedDragon);red.health=100;assert.equal(applyOriginalProjectionToMonster(red,'FIRE',72,0,hi,true),8);assert.equal(red.health,92);
console.log('PASS source half-down ray, max range, first-target bolt, through-target beam, wall clipping, ball falloff/occlusion and elemental resistance');
const r=createRuntime(42),arena=new modules.ArenaSession(r.game,r.app);
try{
 arena.enter(1,12345);const g=arena.currentGame,p=g.player,clock=g.playerActionClock;
 const grant=(id,q=1,known=true)=>{g.giveArenaItem(`original:${id}`,q,false,{toHit:0,toDamage:0,toAC:0,known,cursed:false});return p.inventory.find(i=>i.originalKindId===id);};
 const aim=item=>{r.tap('i');assert(g.hud.isInventoryOpen);const i=p.inventory.indexOf(item);assert(i>=0);while(g.hud.inventoryPage<Math.floor(i/9))r.tap(']');while(g.hud.inventoryPage>Math.floor(i/9))r.tap('[');r.tap(String(i%9+1));assert.equal(g.pendingArtifactTarget,item);assert(!g.hud.isInventoryOpen);};
 const ready=()=>{g.clearArenaMonsters();r.tick(Math.ceil(clock.waitMs/(1000/60))+2);assert(clock.isReady);};
 const monster=(x,y,hp=100)=>{g.level.setTileType(x,y,modules.TileType.Floor);const m=new Monster(x,y,MonsterType.HillOrc);m.health=hp;m.originalSleep=10000;g.monsters.push(m);g.monsterRenderers.add([m],g.level,p);return m;};
 for(let dy=-2;dy<=2;dy++)for(let dx=0;dx<=9;dx++)g.level.setTileType(p.x+dx,p.y+dy,modules.TileType.Floor);
 const wand=grant(282,1,false);let charge=wand.devicePval;const weight=p.carriedWeight;
 g.arenaRandom=()=>assert.fail('aim/cancel must not roll');aim(wand);r.tick(30);assert(clock.isReady);assert.equal(wand.devicePval,charge);assert(!g.itemIdentification.isDeviceAware(wand));assert(!g.artifactAimText.text.includes('magic missile'));r.tap('Escape');assert(!g.pendingArtifactTarget);assert(clock.isReady);
 g.arenaRandom=lo;aim(wand);r.tap('ArrowRight');assert(!g.pendingArtifactTarget);assert.equal(wand.devicePval,charge);assert.equal(clock.waitMs,300);ready();
 g.arenaRandom=hi;let m1=monster(p.x+2,p.y),m2=monster(p.x+4,p.y);aim(wand);r.tap('ArrowRight');assert.equal(m1.health,88);assert.equal(m2.health,100);assert.equal(wand.devicePval,--charge);assert(g.itemIdentification.isDeviceAware(wand));assert(!g.itemIdentification.isKnown(wand));assert.equal(p.carriedWeight,weight);ready();
 // A wand beam hits both monsters, with no distance loss.
 m1=monster(p.x+2,p.y);m2=monster(p.x+4,p.y);let rolls=[.99,.99,.99,0];g.arenaRandom=()=>rolls.length?rolls.shift():hi();aim(wand);r.tap('ArrowRight');assert.equal(m1.health,88);assert.equal(m2.health,88);assert.equal(wand.devicePval,--charge);ready();
 // A real pointer command aims the cloud beyond an intervening monster.
 g.arenaRandom=hi;const poison=grant(290);const c=poison.devicePval;m1=monster(p.x+2,p.y);m2=monster(p.x+4,p.y,1);const edge=monster(p.x+5,p.y);const xp=p.experience*65536+p.experienceFraction;
 g.world.toLocal=point=>point;r.app.canvas.getBoundingClientRect=()=>({left:0,top:0,width:r.app.screen.width,height:r.app.screen.height});
 aim(poison);r.app.canvas.dispatch('pointerdown',{button:0,clientX:(p.x+4.5)*TILE_SIZE,clientY:(p.y+.5)*TILE_SIZE});assert(!g.pendingArtifactTarget);assert.equal(poison.devicePval,c-1);assert.equal(m1.health,96);assert(m2.isDead);assert(!g.monsters.includes(m2));assert.equal(edge.health,94);assert(p.experience*65536+p.experienceFraction>xp);ready();
 const rod=grant(357,2);g.arenaRandom=hi;aim(rod);r.tap('ArrowRight');assert.equal(rod.quantity,1);const spent=p.inventory.find(i=>i.originalKindId===357&&i.devicePval===11);assert(spent);assert.equal(clock.waitMs,300);g.arenaRandom=hi;ready();r.tick(300);assert.equal(p.inventory.filter(i=>i.originalKindId===357).length,1);assert.equal(p.inventory.find(i=>i.originalKindId===357).quantity,2);
 const log=g.exportArenaCombatLog();assert.equal(log.summary.counts['device-projection'],4);assert.equal(log.summary.counts['device-hit'],6);assert(log.summary.damageDealt>=47);
 console.log('PASS real Arena keyboard and pointer targeting, free cancel, paid skill failure, discovery, bolt/beam/ball damage, kill/XP, rod stack recharge and telemetry');
}finally{arena.exit();r.dispose();}
