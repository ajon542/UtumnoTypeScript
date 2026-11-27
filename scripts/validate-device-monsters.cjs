'use strict';
if(require.main===module)require('./validation/console-status.cjs').installValidationConsole(__filename);
const assert=require('node:assert/strict');
const {createRuntime,modules}=require('./survival/headless-runtime.cjs');
const {Monster,MonsterType}=require('../src/entities/Monster.ts');
const {MONSTER_DEFINITIONS}=require('../src/data/MonsterConfig.ts');
const {originalDeviceKind,ORIGINAL_DEVICE_KINDS}=require('../src/data/OriginalDeviceData.ts');
const {isOriginalDeviceUsable,ORIGINAL_MONSTER_TARGET_DEVICE_IDS,ORIGINAL_MONSTER_AREA_DEVICE_IDS}=require('../src/data/OriginalDeviceCapabilities.ts');
const {originalMonsterSaveChance,originalMonsterDeviceEffect,originalMonsterDevicePower,originalMonsterDeviceTargets,applyOriginalMonsterDevice,teleportOriginalDeviceMonster}=require('../src/systems/OriginalDeviceMonsterEffects.ts');
const {originalMonsterDistance}=require('../src/systems/OriginalMonsterAwareness.ts');
const {DungeonLevel}=require('../src/dungeon/DungeonLevel.ts');
const {tryOriginalMonsterSpell}=require('../src/systems/OriginalMonsterSpells.ts');
const {Player}=require('../src/entities/Player.ts');
const {MonsterSystem}=require('../src/systems/MonsterSystem.ts');
const {statIndex}=require('../src/systems/WarriorStartingAttributes.ts');
const {warriorDeviceSkill,originalDeviceUseChance}=require('../src/systems/OriginalDeviceRules.ts');
const {TILE_SIZE}=require('../src/core/GameConfig.ts');
const hi=()=>.99999,lo=()=>0,never=()=>assert.fail('unexpected RNG');
const ids=[275,276,277,278,279,285,309,310,311,361,362,364];
assert.deepEqual([...ORIGINAL_MONSTER_TARGET_DEVICE_IDS,...ORIGINAL_MONSTER_AREA_DEVICE_IDS].sort((a,b)=>a-b),ids);
assert.equal(ORIGINAL_DEVICE_KINDS.filter(k=>isOriginalDeviceUsable(k.id)).length,52);
for(let m=0;m<=100;m++)for(let p=1;p<=50;p++)assert.equal(originalMonsterSaveChance(m,p),Math.min(95,Math.max(5,50+3*(m-p))));
assert.equal(originalMonsterDevicePower('heal',1,lo),4);assert.equal(originalMonsterDevicePower('heal',1,hi),24);assert.equal(originalMonsterDevicePower('confuse',50,never),10);assert.equal(originalMonsterDevicePower('teleport',1,never),50);
const orc=()=>new Monster(12,10,MonsterType.HillOrc),apply=(effect,m,power=1,seen=true,rng=hi)=>applyOriginalMonsterDevice(effect,m,power,seen,()=>true,rng);
let m=orc();m.health=1;m.originalSleep=99;assert(apply('heal',m,4).observed);assert.equal(m.health,5);assert.equal(m.originalSleep,0);assert.equal(m.hitsTaken,0);apply('heal',m,1000);assert.equal(m.health,m.maxHealth);
let base=m.originalEffectiveSpeed;apply('haste',m,1,false,lo);assert.equal(m.originalDeviceFast,11);assert.equal(m.originalEffectiveSpeed,base+10);for(let i=0;i<20;i++)apply('haste',m);assert.equal(m.originalDeviceFast,200);assert.equal(m.originalEffectiveSpeed,base+10);
assert(apply('slow',m,1,true,lo).resisted);assert.equal(m.originalDeviceSlow,0);assert(apply('slow',m).applied);assert.equal(m.originalDeviceSlow,20);assert.equal(m.originalEffectiveSpeed,base);for(let i=0;i<1000;i++)m.canAct();assert.equal(m.originalDeviceFast,200);assert.equal(m.originalDeviceSlow,20);
// Compare real action counts on independent energy meters.
const normal=orc(),fast=orc(),slow=orc();fast.originalDeviceFast=11;slow.originalDeviceSlow=11;
let ticks=[0,0,0];for(let i=0;i<100;i++)for(const [j,q] of [normal,fast,slow].entries())if(q.canAct())ticks[j]++;
assert(ticks[1]>ticks[0]&&ticks[0]>ticks[2]);
const invisible=orc();assert(!apply('haste',invisible,1,false,hi).observed);assert.equal(invisible.originalDeviceFast,20);
const boundary=originalMonsterSaveChance(MONSTER_DEFINITIONS[m.type].originalDepth,1);for(let i=0;i<100;i++){const q=orc();assert.equal(apply('sleep',q,1,true,()=> (i+.5)/100).resisted,i<boundary);assert.equal(q.originalSleep,i<boundary?0:500);}
const unique=new Monster(12,10,MonsterType.Grip);assert(apply('sleep',unique,50,true,never).resisted);assert(apply('slow',unique,50,true,never).resisted);const immune=Object.entries(MONSTER_DEFINITIONS).find(([,d])=>d.originalFlags?.includes('NO_SLEEP')&&!d.originalFlags.includes('UNIQUE'));assert(immune);assert(apply('sleep',new Monster(12,10,+immune[0]),50,true,never).resisted);
m=orc();assert(apply('confuse',m,10,true,hi).applied);assert.equal(m.originalConfusion,16);apply('confuse',m,10,true,hi);assert.equal(m.originalConfusion,24);m.processOriginalConfusion(lo);assert.equal(m.originalConfusion,23);
const map=new DungeonLevel(80,40,1);for(let y=1;y<39;y++)for(let x=1;x<79;x++)map.setTileType(x,y,modules.TileType.Floor);
const origin={x:10,y:10},a=orc(),b=new Monster(14,10,MonsterType.HillOrc),far=new Monster(22,10,MonsterType.HillOrc);assert.deepEqual(originalMonsterDeviceTargets(map,origin,[a,b,far],{x:19,y:10}).victims,[a]);assert.deepEqual(originalMonsterDeviceTargets(map,origin,[a,b,far],{x:19,y:10},true).victims,[a,b]);assert.deepEqual(originalMonsterDeviceTargets(map,origin,[a,b,far]).victims,[a,b]);
map.setTileType(13,10,modules.TileType.Wall);assert.deepEqual(originalMonsterDeviceTargets(map,origin,[a,b,far]).victims,[a]);assert.deepEqual(originalMonsterDeviceTargets(map,origin,[a,b],{x:19,y:10},true).victims,[a]);
const old={x:a.x,y:a.y};assert(teleportOriginalDeviceMonster(a,origin,[a,b],map,50,lo));let dist=originalMonsterDistance(old.x,old.y,a.x,a.y);assert(dist>=25&&dist<=50);assert(map.getTile(a.x,a.y).isWalkable);assert.notDeepEqual({x:a.x,y:a.y},origin);
const mage=new Monster(12,10,MonsterType.NoviceMage),p0=new Player(10,10);mage.originalConfusion=1;assert(!tryOriginalMonsterSpell(mage,p0,map,[mage],never));
// Real AI confusion recovery and random movement, with no spell attempt.
map.setTileType(13,10,modules.TileType.Floor);mage.originalConfusion=10;mage.canAct=()=>true;let calls=0;const orig=Math.random;try{Math.random=()=>{calls++;return .99;};new MonsterSystem(map).update([mage],p0);}finally{Math.random=orig;}assert.equal(mage.originalConfusion,9);assert(calls>=2);
console.log('PASS 5,050 save probabilities, all effect powers, wake/heal, unique and sleep immunity, speed composition/cap, confusion decay and spell suppression, ray/LOS/teleport geometry');
const r=createRuntime(42),arena=new modules.ArenaSession(r.game,r.app);
try{
 arena.enter(1,12345);const g=arena.currentGame,p=g.player,clock=g.playerActionClock;
 for(let dy=-2;dy<=2;dy++)for(let dx=-1;dx<=10;dx++)g.level.setTileType(p.x+dx,p.y+dy,modules.TileType.Floor);
 const ready=()=>{g.clearArenaMonsters();g.arenaRandom=hi;r.tick(Math.ceil(clock.waitMs/(1000/60))+2);assert(clock.isReady);};
 const spawn=(dx,dy=0,type=MonsterType.HillOrc)=>{const m=new Monster(p.x+dx,p.y+dy,type);m.originalSleep=999;g.monsters.push(m);g.monsterRenderers.add([m],g.level,p);g.level.getTile(m.x,m.y).visibility=modules.VisibilityState?.Visible??require('../src/dungeon/Tile.ts').VisibilityState.Visible;return m;};
 const grant=(id,known=false)=>{g.arenaRandom=hi;g.giveArenaItem(`original:${id}`,1,false,{toHit:0,toDamage:0,toAC:0,known,cursed:false});const item=p.inventory.find(i=>i.originalKindId===id);assert(item);return item;};
 const select=item=>{r.tap('i');assert(g.hud.isInventoryOpen);const i=p.inventory.indexOf(item);while(g.hud.inventoryPage<Math.floor(i/9))r.tap(']');while(g.hud.inventoryPage>Math.floor(i/9))r.tap('[');r.tap(String(i%9+1));};
 const setRolls=(item,roll=hi)=>{const kind=originalDeviceKind(item.originalKindId);let first=originalDeviceUseChance(warriorDeviceSkill(statIndex(p.effectiveStat('int')),p.level),kind.level,p.isConfused)<3,second=true;g.arenaRandom=()=>first?(first=false,0):second?(second=false,hi()):roll();};
 const use=(item,roll=hi,pointer=false)=>{const kind=originalDeviceKind(item.originalKindId),charge=item.devicePval;setRolls(item,roll);select(item);if(kind.category!=='staff'){assert.equal(g.pendingArtifactTarget,item);if(pointer){g.world.toLocal=pt=>pt;r.app.canvas.getBoundingClientRect=()=>({left:0,top:0,width:r.app.screen.width,height:r.app.screen.height});r.app.canvas.dispatch('pointerdown',{button:0,clientX:(p.x+4.5)*TILE_SIZE,clientY:(p.y+.5)*TILE_SIZE});}else r.tap('ArrowRight');}assert(!g.pendingArtifactTarget);assert(!g.hud.isInventoryOpen);assert.equal(item.devicePval,kind.category==='rod'?kind.recharge:charge-1);assert.equal(clock.waitMs,300);};
 // A successful skill roll with no target or a resisted visible target still
 // consumes the charge but cannot identify an unknown wand.
 const missed=grant(278);use(missed);assert(!g.itemIdentification.isDeviceAware(missed));ready();
 const resisted=grant(279);let resistant=spawn(2,0,MonsterType.Grip);use(resisted);assert.equal(resistant.originalSleep,0);assert(!g.itemIdentification.isDeviceAware(resisted));ready();
 const heal=grant(275);const charge=heal.devicePval;g.arenaRandom=never;select(heal);r.tap('Escape');assert.equal(heal.devicePval,charge);assert(clock.isReady);assert(!g.itemIdentification.isDeviceAware(heal));
 let near=spawn(2),behind=spawn(4);near.health=1;use(heal);assert.equal(near.health,Math.min(near.maxHealth,25));assert.equal(behind.originalSleep,999);assert.equal(near.originalSleep,0);assert(g.itemIdentification.isDeviceAware(heal));ready();
 for(const id of [276,277,278,279,361,362,309,310,311]){const item=grant(id);near=spawn(2);behind=spawn(4);const effect=originalMonsterDeviceEffect(originalDeviceKind(id));use(item,hi,id===278);const property={haste:'originalDeviceFast',slow:'originalDeviceSlow',sleep:'originalSleep',confuse:'originalConfusion'}[effect];assert.equal(near[property],{haste:20,slow:20,sleep:500,confuse:16}[effect],`id ${id}`);if(originalDeviceKind(id).category==='staff')assert.equal(behind[property],near[property]);else assert.equal(behind[property],effect==='sleep'?999:0);ready();}
 for(const id of [285,364]){const item=grant(id),a=spawn(2),b=spawn(4),a0={x:a.x,y:a.y},b0={x:b.x,y:b.y};use(item);assert.notDeepEqual({x:a.x,y:a.y},a0);assert.notDeepEqual({x:b.x,y:b.y},b0);assert.notDeepEqual({x:a.x,y:a.y},{x:b.x,y:b.y});assert(g.level.getTile(a.x,a.y).isWalkable);const renderer=g.monsterRenderers.renderers.get(a);assert.equal(renderer.position.x,a.x*TILE_SIZE);assert.equal(renderer.position.y,a.y*TILE_SIZE);assert(!renderer.isMovementTweenActive);ready();}
 const sleep=grant(279);near=spawn(2,0,MonsterType.Grip);use(sleep,hi);assert.equal(near.originalSleep,0);ready();
 assert(g.exportArenaCombatLog().summary.counts['device-monster-effect']>=15);
 console.log('PASS live keyboard and pointer commands, all twelve devices, paid charge/recharge, free cancellation, first-target vs LOS area vs teleport beam, no damage/kill side effects and telemetry');
}finally{arena.exit();r.dispose();}
