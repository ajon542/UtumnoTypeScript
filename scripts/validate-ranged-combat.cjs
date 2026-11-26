'use strict';
if(require.main===module)require('./validation/console-status.cjs').installValidationConsole(__filename);
const assert=require('node:assert/strict');
const {createRuntime,modules}=require('./survival/headless-runtime.cjs');
const {OriginalRangedCombat,warriorRangedSkill,rangedQuality,rangedCritical,missileBreakage,projectileTile}=require('../src/systems/OriginalRangedCombat.ts');
const {PlayerActionClock}=require('../src/systems/PlayerActionClock.ts');
const {Player}=require('../src/entities/Player.ts');
const {Monster}=require('../src/entities/Monster.ts');
const {DungeonLevel}=require('../src/dungeon/DungeonLevel.ts');
const {createOriginalRangedItem}=require('../src/data/OriginalRangedKinds.ts');
const {TileType,VisibilityState,MonsterType}=modules;
const make=(id,q=1)=>Object.assign(createOriginalRangedItem(id),{quantity:q});
const equip=(p,id,q=1)=>{const i=make(id,q);assert(p.addItem(i));assert(p.equipItem(i));return i;};
const floor=()=>{const l=new DungeonLevel(90,90,1);for(const row of l.tiles)for(const t of row){t.type=TileType.Floor;t.visibility=VisibilityState.Visible;}return l;};
const values=(...xs)=>()=>xs.length?xs.shift():0.99;
assert.equal(warriorRangedSkill(1),59);assert.equal(warriorRangedSkill(20),145);assert.equal(rangedQuality(1,4,3,2),86);
assert.deepEqual(rangedCritical(2,10,1,8,values(0,0)),{damage:21,tier:'good'});
assert.deepEqual(rangedCritical(2,10,1,8,values(0,.999)),{damage:26,tier:'great'});
assert.deepEqual(rangedCritical(500,10,1,8,values(0,.999)),{damage:39,tier:'superb'});
assert.deepEqual(rangedCritical(2,10,1,8,values(.99)),{damage:8,tier:'none'});
for(const id of [78,79,80,81,82,83]){assert.equal(missileBreakage(make(id),false),id<=79?30:20);assert.equal(missileBreakage(make(id),true),id<=79?60:40);}
for(const [l,a,m] of [[77,82,2],[73,78,2],[74,78,3],[75,80,3],[76,80,4]]){
 const p=new Player(20,20),c=new PlayerActionClock(),events=[],drops=[];equip(p,l);const ammo=equip(p,a,2);ammo.toHit=2;ammo.damage.bonus=3;p.equippedLauncher.additionalDamage=4;p.equippedLauncher.toHit=5;
 const before=p.carriedWeight,s=new OriginalRangedCombat(e=>events.push(e)),map=floor();
 assert(s.fire(p,c,{x:21,y:20},()=>0));assert.equal(p.carriedWeight,before-ammo.weight);assert.equal(p.equippedAmmunition.quantity,1);assert.equal(c.waitMs,300);assert.equal(s.active[0].rawDamage,8*m);assert.equal(s.active[0].quality,rangedQuality(p.level,require('../src/systems/OriginalRangedCombat.ts').generalRangedToHit(p),2,5));assert(!s.fire(p,c,{x:21,y:20}));assert.equal(p.equippedAmmunition.quantity,1);
 for(let k=0;k<5;k++)s.worldStep(map,p,[],(pos,item)=>drops.push({pos,item}),()=>{},()=>.99);
 assert.equal(s.active[0].steps,50);assert(s.active[0].z>0);s.worldStep(map,p,[],(pos,item)=>drops.push({pos,item}),()=>{},()=>.99);assert.equal(s.active.length,0);assert.equal(events.at(-1).steps,60);assert.equal(events.at(-1).reason,'floor');assert.equal(drops.length,1);assert.equal(drops[0].pos.x,Math.round(20+60*(10+5*m)/59));assert.equal(drops[0].item.quantity,1);assert.equal(drops[0].item.damage.bonus,3);assert.equal(drops[0].item.toHit,2);
 c.update(300);assert(s.fire(p,c,{x:20,y:21},()=>0));assert.equal(p.equippedAmmunition,undefined);s.clear();assert.equal(events.at(-1).reason,'transition');assert.equal(s.active.length,0);
}
console.log('PASS five launchers, source damage and quality, flight 60 substeps, action debt, exact one-unit consumption and recovery');
{
 const p=new Player(20,20),c=new PlayerActionClock(),s=new OriginalRangedCombat();assert(!s.fire(p,c,{x:21,y:20}));equip(p,73);equip(p,80);assert(!s.fire(p,c,{x:21,y:20}));assert(c.isReady);assert.equal(p.equippedAmmunition.quantity,1);
 equip(p,78);assert(!s.fire(p,c,{x:20,y:20}));assert(c.isReady);assert.equal(p.equippedAmmunition.quantity,1);
}
{
 const p=new Player(20,20),c=new PlayerActionClock(108),events=[],drops=[],s=new OriginalRangedCombat(e=>events.push(e)),map=floor();equip(p,73);equip(p,78,3);const m=new Monster(21,20,MonsterType.HillOrc,1);m.health=50;m.originalSleep=50;
 assert(s.fire(p,c,{x:30,y:20},()=>0));assert.equal(c.waitMs,375);s.worldStep(map,p,[m],(pos,item)=>drops.push(item),()=>{},values(.06,0,.99,.99));
 assert.equal(events.filter(e=>e.kind==='ranged-miss').length,1);assert.equal(events.filter(e=>e.kind==='ranged-hit').length,1);assert.equal(m.health,48);assert.equal(m.originalSleep,0);assert.equal(events.at(-1).reason,'hit');assert.equal(drops.length,1);
 c.update(375);map.setTileType(21,20,TileType.Wall);assert(s.fire(p,c,{x:30,y:20},()=>0));s.worldStep(map,p,[m],()=>assert.fail('must break'),()=>{},()=>0);assert.equal(events.at(-1).reason,'wall');assert.equal(events.at(-1).outcome,'broken');assert.equal(m.health,48);
 p.x=1;p.y=20;c.update(375);assert(s.fire(p,c,{x:0,y:20},()=>0));s.worldStep(map,p,[],()=>assert.fail('edge purge'),()=>{},()=>.99);assert.equal(events.at(-1).reason,'edge');assert.equal(events.at(-1).outcome,'lost');
}
console.log('PASS incompatibility/cancellation, miss continuation, monster wake, hit recovery, wall breakage, edge purge, speed parity');
{
 const p=new Player(20,20),c=new PlayerActionClock(),events=[],s=new OriginalRangedCombat(e=>events.push(e)),map=floor();equip(p,74);const ammo=make(79,1);ammo.equipmentProperties={flags:['SLAY_ORC']};assert(p.addItem(ammo));assert(p.equipItem(ammo));const m=new Monster(26,26,MonsterType.HillOrc,1);m.health=100;
 assert(s.fire(p,c,{x:21,y:21},()=>0));assert.equal(s.active[0].rawDamage,12);assert.equal(p.equippedAmmunition,undefined);s.worldStep(map,p,[m],()=>{},()=>{},()=>.99);assert.equal(s.active[0].steps,10);assert.equal(m.health,100);
 // Target crosses the actual path after launch; the projectile is not homing.
 m.x=24;m.y=24;s.worldStep(map,p,[m],()=>{},()=>{},values(0,.99,.99));assert.equal(m.health,64);assert.equal(events.find(e=>e.kind==='ranged-hit').multiplier,3);
}
console.log('PASS diagonal trajectory, moving target and ammunition slay multiplier');
// Real Game input and normal kill path, using the same Arena loadout API as F9.
const r=createRuntime(71),arena=new modules.ArenaSession(r.game,r.app);try{
 arena.enter(1,12345);const g=arena.currentGame,p=g.player;
 g.giveArenaItem('original:73',1,true,{toHit:30,toDamage:30,toAC:0,known:true,cursed:false});g.giveArenaItem('original:78',8,true);
 const w=p.carriedWeight; r.tap('f');assert(g.rangedAim);r.tap('Escape');assert(!g.rangedAim);assert.equal(p.carriedWeight,w);assert(g.playerActionClock.isReady);
 g.spawnArenaMonsters(MonsterType.HillOrc,1,4,true,false,1);const m=g.monsters[0];m.x=p.x+3;m.y=p.y;m.originalSleep=10000;g.setArenaGodMode(true);
 const xp=p.experience;
 for(let i=0;i<8&&!m.isDead;i++){r.tap('f');assert(g.rangedAim);r.tap('ArrowRight');assert(!g.rangedAim);assert(!g.playerActionClock.isReady);const q=p.equippedAmmunition?.quantity??0;r.tap('f');assert(!g.rangedAim);assert.equal(p.equippedAmmunition?.quantity??0,q);r.tick(20);}
 assert(m.isDead);assert(!g.monsters.includes(m));assert(p.experience>xp);const log=g.exportArenaCombatLog();assert(log.summary.counts['ranged-launch']>=1);assert.equal(log.summary.counts['player-kill'],1);assert(log.summary.damageDealt>=1);assert.equal(log.summary.counts['ranged-launch'],log.summary.counts['ranged-land']);assert.equal(g.rangedCombat.active.length,0);
 const {TILE_SIZE}=require('../src/core/GameConfig.ts');
 g.world.toLocal=point=>point;r.app.canvas.getBoundingClientRect=()=>({left:0,top:0,width:r.app.screen.width,height:r.app.screen.height});
 const remaining=p.equippedAmmunition.quantity;r.tap('f');assert(g.rangedAim);
 r.app.canvas.dispatch('pointerdown',{button:0,clientX:(p.x+2.5)*TILE_SIZE,clientY:(p.y+.5)*TILE_SIZE});
 assert(!g.rangedAim);assert.equal(p.equippedAmmunition.quantity,remaining-1);assert.equal(g.input.mouseDestination,null);
 r.tick(20);assert.equal(g.rangedCombat.active.length,0);
 console.log('PASS real Arena keyboard and pointer firing, cooldown rejection, projectile damage, XP, kill removal and telemetry');
}finally{arena.exit();r.dispose();}
