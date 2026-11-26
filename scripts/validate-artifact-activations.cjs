'use strict';
if(require.main===module)require('./validation/console-status.cjs').installValidationConsole(__filename);
const assert=require('node:assert/strict');
const {createRuntime,modules}=require('./survival/headless-runtime.cjs');
const {ORIGINAL_ARTIFACT_BY_ID}=require('../src/data/OriginalArtifactCatalog.ts');
const {originalArtifactActivation}=require('../src/data/OriginalArtifactActivations.ts');
const {createOriginalArtifact}=require('../src/data/OriginalArtifacts.ts');
const {activateOriginalArtifact,originalDeviceSkill,rollOriginalDeviceUse,ARTIFACT_WORLD_TURN_MS:turn}=require('../src/systems/OriginalArtifactActivation.ts');
const {PlayerActionClock}=require('../src/systems/PlayerActionClock.ts');
const {Player}=require('../src/entities/Player.ts');
const {Monster,MonsterType}=require('../src/entities/Monster.ts');
const {applyOriginalProjectionToMonster,applyOriginalProjectionToPlayer}=require('../src/systems/OriginalProjection.ts');
const {cloneStockItem}=require('../src/items/ItemFactory.ts');
const {exportArenaProfile,applyArenaProfile}=require('../src/systems/ArenaProfile.ts');
const {ItemIdentification}=require('../src/systems/ItemIdentification.ts');
const {Item,ItemType,EquipmentSlot,ArenaSession,VisibilityState}=modules;
const make=(id,known=true)=>createOriginalArtifact(ORIGINAL_ARTIFACT_BY_ID.get(id),known);
const low=()=>0,high=()=>.999999,unexpected=()=>{throw Error('Unexpected RNG');};
const equip=(p,i)=>{if(i.type===ItemType.Weapon)p.equippedWeapon=i;else p.equippedArmorSlots[i.equipmentSlot]=i;};
const player=()=>{const p=new Player(1,1);p.debugSetLevel(50);p.currentStats.int=238;return p;};
assert.equal(originalDeviceSkill(new Player(1,1)),19);
assert.equal(originalDeviceSkill(player()),73);
assert(!rollOriginalDeviceUse(19,4,false,low));assert(rollOriginalDeviceUse(19,4,false,high));
let draws=[0,.999999];assert(rollOriginalDeviceUse(1,20,false,()=>draws.shift()));assert.equal(draws.length,0);
assert(!rollOriginalDeviceUse(1,20,false,high));assert(!rollOriginalDeviceUse(10,5,true,high));
assert(rollOriginalDeviceUse(73,100,false,high));
for(const [id,element,min,max,rechargeMin,rechargeMax] of [[54,'FIRE',9,72,8,15],[55,'COLD',6,48,7,13],[56,'ELEC',4,32,6,11],[57,'ACID',5,40,5,9],[59,'ARROW',150,150,90,179],[66,'FIRE',9,72,8,15],[67,'COLD',6,48,7,13],[68,'ELEC',4,32,6,11]]){
 const p=player(),i=make(id),clock=new PlayerActionClock();equip(p,i);
 const expectedMin=activateOriginalArtifact(p,i,clock,(()=>{let first=true;return()=>{if(first){first=false;return high();}return low();};})());
 assert.equal(expectedMin.outcome,'activated');assert.equal(expectedMin.projection.element,element);assert.equal(expectedMin.projection.damage,min);assert.equal(i.activationTimeout,rechargeMin);assert.equal(clock.waitMs,300);
 assert.equal(activateOriginalArtifact(p,i,clock,unexpected).outcome,'busy');clock.reset();
 assert.equal(activateOriginalArtifact(p,i,clock,high).outcome,'charging');assert.equal(clock.waitMs,300);assert.equal(i.activationTimeout,rechargeMin);
 clock.reset();i.activationTimeout=0;const full=activateOriginalArtifact(p,i,clock,high);assert.equal(full.projection.damage,max);assert.equal(i.activationTimeout,rechargeMax);
}
console.log('PASS original device skill, confusion/level penalty, full action cost, 8 bolt formulas and original recharge bounds');
{
 const p=player(),i=make(66,false),clock=new PlayerActionClock();p.inventory.push(i);
 assert.equal(activateOriginalArtifact(p,i,clock,unexpected).outcome,'unavailable');assert(clock.isReady);equip(p,i);
 assert.equal(activateOriginalArtifact(p,i,clock,unexpected).outcome,'unavailable');i.equipmentKnown=true;
 assert.equal(activateOriginalArtifact(p,i,clock,low).outcome,'failed');assert.equal(i.activationTimeout,0);assert.equal(clock.waitMs,300);
 clock.reset();p.paralysisRemainingMs=300;assert.equal(activateOriginalArtifact(p,i,clock,unexpected).outcome,'unavailable');p.paralysisRemainingMs=0;
 assert.equal(activateOriginalArtifact(p,i,clock,high).outcome,'activated');assert.equal(i.activationTimeout,15);
 p.updateMonsterStatuses(turn-1);assert.equal(i.activationTimeout,15);p.updateMonsterStatuses(1);assert.equal(i.activationTimeout,14);
 p.equippedWeapon=undefined;p.updateMonsterStatuses(turn*50);assert.equal(i.activationTimeout,14);equip(p,i);
 p.updateMonsterStatuses(turn*13);assert.equal(i.activationTimeout,1);p.updateMonsterStatuses(turn);assert.equal(i.activationTimeout,0);
 p.updateMonsterStatuses(turn*2);assert.equal(i.activationTimeout,0);
}
console.log('PASS known/equipped/alive/paralysis/action checks, failed attempt, fractional world ticks and backpack recharge freeze');
{
 const p=player(),clock=new PlayerActionClock(),i=make(44);equip(p,i);let calls=0;
 assert.equal(activateOriginalArtifact(p,i,clock,()=>calls++===0?high():low()).outcome,'activated');assert.equal(calls,6);assert.equal(i.activationTimeout,111);
 for(const e of ['acid','elec','fire','cold','poison']){assert.equal(p[`${e}OppositionRemainingMs`],21*turn);assert(p.effectiveStatusDefenses[`${e}Opposition`]);}
 p.health=p.maxHealth=1000;for(const e of ['ACID','ELEC','FIRE','COLD','POIS'])assert.equal(applyOriginalProjectionToPlayer(p,e,90,0,low),10);
 assert.equal(p.poisonRemainingMs,0);p.updateMonsterStatuses(21*turn);for(const e of ['acid','elec','fire','cold','poison'])assert(!p.effectiveStatusDefenses[`${e}Opposition`]);
 const healing=make(104);equip(p,healing);clock.reset();p.health=1;p.cutSeverity=220;activateOriginalArtifact(p,healing,clock,high);assert.equal(p.health,33);assert.equal(p.cutSeverity,60);assert.equal(healing.activationTimeout,5);
 const haste=make(116);equip(p,haste);clock.reset();activateOriginalArtifact(p,haste,clock,high);assert.equal(p.hasteRemainingMs,40*turn);assert.equal(haste.activationTimeout,199);
 haste.activationTimeout=0;clock.reset();activateOriginalArtifact(p,haste,clock,high);assert.equal(p.hasteRemainingMs,45*turn);
 p.clearTimedStatusEffects();assert.equal(p.hasteRemainingMs,0);assert.equal(haste.activationTimeout,199);
}
console.log('PASS Colluin five stacked defenses, poison prevention, expiry, Lotharang healing/cuts and Taratol haste/extension');
{
 const p=player(),i=make(66);equip(p,i);i.activationTimeout=13;const k=new ItemIdentification(low);const profile=JSON.parse(JSON.stringify(exportArenaProfile(p,k)));
 const copy=new Player(2,2);applyArenaProfile(copy,new ItemIdentification(low),profile);assert.equal(copy.equippedWeapon.activationTimeout,13);assert.deepEqual(cloneStockItem(i),i);
 for(const invalid of [-1,16,1.5,null]){const bad=JSON.parse(JSON.stringify(profile));bad.weapon.activationTimeout=invalid;assert.throws(()=>applyArenaProfile(copy,new ItemIdentification(low),bad),/Invalid artifact activation timeout/);}
 const old=JSON.parse(JSON.stringify(profile));delete old.weapon.activationTimeout;applyArenaProfile(copy,new ItemIdentification(low),old);assert.equal(copy.equippedWeapon.activationTimeout,0);
 assert.throws(()=>new Item('Dagger',ItemType.Weapon,{activationTimeout:1}),/Invalid artifact activation timeout/);
 const immune=new Monster(1,1,MonsterType.BabyRedDragon);immune.health=100;assert.equal(applyOriginalProjectionToMonster(immune,'FIRE',72,0,high,true),8);assert.equal(immune.health,92);
}
console.log('PASS cooldown persistence, clone and profile validation, legacy profile compatibility, elemental immunity');
const r=createRuntime(42);const arena=new ArenaSession(r.game,r.app);
try{
 arena.enter(10,42);let g=arena.currentGame;g.configureArenaPlayer(50,null,{int:238},{});g.giveArenaItem('artifact:66',1,true);g.spawnArenaMonsters(MonsterType.GiantWhiteMouse,1,4,false,false,1);
 const victim=g.monsters[0];const i=g.player.equippedWeapon;g.arenaRandom=high;
 const begin=()=>{r.tap('i');assert(g.hud.isInventoryOpen);g.hud.onArtifactActivate(i);assert.equal(g.pendingArtifactTarget,i);assert(!g.hud.isInventoryOpen);assert(g.artifactAimText.visible);assert.equal(r.app.canvas.style.cursor,"crosshair");assert(g.validArtifactTargets().includes(victim));};
 begin();const elapsed=g.arenaTelemetry.summary().elapsedMs;r.tick(30);assert.equal(g.arenaTelemetry.summary().elapsedMs,elapsed);assert.equal(victim.health,1);assert.equal(i.activationTimeout,0);
 r.tap('Escape');assert.equal(g.pendingArtifactTarget,null);assert(g.playerActionClock.isReady);assert(!g.artifactAimText.visible);assert.equal(r.app.canvas.style.cursor,"");
 begin();assert(g.handleWorldClick(g.player.x,g.player.y));assert.equal(g.pendingArtifactTarget,i);assert.equal(i.activationTimeout,0);const empty=g.level.tiles.flat().find(t=>t.visibility===VisibilityState.Visible&&t.isWalkable&&(t.x!==g.player.x||t.y!==g.player.y)&&(t.x!==victim.x||t.y!==victim.y));assert(empty);assert(g.handleWorldClick(empty.x,empty.y));assert.equal(g.pendingArtifactTarget,i);assert.equal(i.activationTimeout,0);assert(g.playerActionClock.isReady);
 let drops=0;const drop=g.groundItemSystem.drop.bind(g.groundItemSystem);g.groundItemSystem.drop=(m,d)=>{drops++;assert.equal(m,victim);drop(m,d);};
 const xp=g.player.experience*65536+g.player.experienceFraction;g.runArenaRandom(()=>g.handleWorldClick(victim.x,victim.y));assert.equal(g.pendingArtifactTarget,null);assert(i.activationTimeout>0);assert(!g.monsters.includes(victim));assert.equal(drops,1);assert(g.player.experience*65536+g.player.experienceFraction>xp);assert.equal(g.arenaTelemetry.summary().damageDealt,1);assert.equal(g.arenaTelemetry.summary().counts['artifact-hit'],1);assert.equal(g.arenaTelemetry.summary().counts['player-kill'],1);assert.equal(g.arenaTelemetry.summary().playerHits,0);const impact=g.arenaTelemetry.export().events.find(e=>e.kind==='artifact-projection');assert.deepEqual(impact.target,{x:victim.x,y:victim.y});assert.deepEqual(impact.impact,impact.target);assert(impact.path.length>0);assert(g.artifactFlashMs>0);assert(!g.artifactAimText.visible);assert.equal(r.app.canvas.style.cursor,'');
 const charge=i.activationTimeout;r.tap('i');assert(g.hud.isInventoryOpen);r.tick(60);assert.equal(i.activationTimeout,charge);r.tap('Escape');g.setArenaBetweenRounds(true);r.tick(60);assert.equal(i.activationTimeout,charge);g.setArenaBetweenRounds(false);
 // Source player-origin attacks can kill uniques; monster collateral cannot.
 g.clearArenaMonsters();g.spawnArenaMonsters(MonsterType.Mughash,1,4,false,false,1);const unique=g.monsters[0];assert(unique);applyOriginalProjectionToMonster(unique,'ARROW',150,0,high);assert.equal(unique.health,1);applyOriginalProjectionToMonster(unique,'ARROW',150,0,high,true);assert(unique.isDead);
 // Repeat captures cooldown from baseline and gauntlet carries live item state.
 g.clearArenaMonsters();const encounter={type:MonsterType.GiantWhiteMouse,quantity:1,distance:4,sleeping:false,companions:false,startingHP:1};
 arena.startSeries('repeat',10,42,[encounter,encounter],10,0);g=arena.currentGame;assert.equal(g.player.equippedWeapon.activationTimeout,charge);g.player.equippedWeapon.activationTimeout=1;g.monsters[0].takeDamage(1);assert(arena.updateSeries());g=arena.currentGame;assert.equal(g.player.equippedWeapon.activationTimeout,charge);arena.stopSeries();
 arena.startSeries('gauntlet',10,42,[encounter,encounter],10,0);g=arena.currentGame;g.player.equippedWeapon.activationTimeout=1;g.monsters[0].takeDamage(1);assert(arena.updateSeries());assert.equal(arena.currentGame,g);assert.equal(g.player.equippedWeapon.activationTimeout,1);arena.stopSeries();
 console.log('PASS real Game activation callback, paused aim, cancel/invalid target, kill XP/loot cleanup, telemetry, menu/cooldown freeze and series state');
}finally{arena.exit();r.dispose();}
