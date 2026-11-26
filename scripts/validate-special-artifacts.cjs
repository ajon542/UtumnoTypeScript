'use strict';
if(require.main===module)require('./validation/console-status.cjs').installValidationConsole(__filename);
const assert=require('node:assert/strict');
const {createRuntime,modules}=require('./survival/headless-runtime.cjs');
const {ORIGINAL_ARTIFACT_BY_ID}=require('../src/data/OriginalArtifactCatalog.ts');
const {createOriginalArtifact,OriginalArtifactRegistry,isOriginalArtifactSupported}=require('../src/data/OriginalArtifacts.ts');
const {createOriginalLight,lightDescription,isPermanentLight}=require('../src/data/OriginalLight.ts');
const {LootSystem}=require('../src/systems/LootSystem.ts');
const {Player}=require('../src/entities/Player.ts');
const {Monster,MonsterType}=require('../src/entities/Monster.ts');
const {DungeonLevel}=require('../src/dungeon/DungeonLevel.ts');
const {Room}=require('../src/dungeon/Room.ts');
const {VisibilitySystem}=require('../src/systems/VisibilitySystem.ts');
const {illuminateOriginalArea}=require('../src/systems/OriginalIllumination.ts');
const {activateOriginalArtifact,ARTIFACT_WORLD_TURN_MS:turn}=require('../src/systems/OriginalArtifactActivation.ts');
const {PlayerActionClock}=require('../src/systems/PlayerActionClock.ts');
const {burnLightFuel,playerLightRadius,refuelLight}=require('../src/systems/LightSystem.ts');
const {originalWeaponTargetFlags}=require('../src/systems/OriginalWeaponDamage.ts');
const {ItemIdentification}=require('../src/systems/ItemIdentification.ts');
const {Item,ItemType,EquipmentSlot,TileType,VisibilityState,ArenaSession}=modules;
const high=()=>.999999,low=()=>0,seq=(...values)=>()=>{assert(values.length,'Unexpected RNG draw');return values.shift();};
const phial=known=>createOriginalArtifact(ORIGINAL_ARTIFACT_BY_ID.get(1),known);
const r=new OriginalArtifactRegistry();
assert(!r.rollSpecial(0,'good',()=>{throw Error('town RNG');}));
assert(!r.rollSpecial(1,'normal',seq(.001)));assert(!r.rollSpecial(1,'good',seq(.1)));
const unknown=r.rollSpecial(1,'normal',seq(.000999,high()));assert.equal(unknown.originalArtifactId,1);assert(!unknown.equipmentKnown);assert(r.has(1));
// After the Phial, depth/rarity are evaluated in ID order. A failed rarity
// or selected gated Star ends the attempt, without consuming later draws.
assert(!r.rollSpecial(30,'good',seq(0,.99)));assert(!r.rollSpecial(30,'good',seq(0,0)));assert(!r.has(2));
r.preserveAbandoned(unknown);assert(!r.has(1));const item=r.rollSpecial(1,'great',seq(.0999,0));new ItemIdentification(low).identify(item);r.preserveAbandoned(item);assert(r.has(1));r.reset();assert(!r.has(1));
for(const q of ['normal','good','great']){const loot=new LootSystem();assert.equal(loot.generateOriginalAllocatedItem(10,seq(0,0),q).originalArtifactId,1);assert(loot.artifacts.has(1));}
for(const id of [2,3,4,5,6,8,9,10,11,12,13])assert(!isOriginalArtifactSupported(ORIGINAL_ARTIFACT_BY_ID.get(id)));
console.log('PASS special attempt odds and ordered rarity abort, town gate, uniqueness, abandonment, actual allocation and unsupported gating');
const p=new Player(10,10),l=new DungeonLevel(25,25,1);for(let y=0;y<25;y++)for(let x=0;x<25;x++)l.setTileType(x,y,TileType.Floor);
const lamp=phial(true),torch=createOriginalLight(346),oil=createOriginalLight(348);p.addItem(lamp);p.equipItem(lamp);p.addItem(oil);p.addItem(torch);
assert(isPermanentLight(lamp));assert.equal(lamp.fuel,undefined);assert.equal(playerLightRadius(p),8);assert.match(lightDescription(lamp),/Permanent light/);assert.match(lamp.equipmentLabel,/Phial of Galadriel/);
for(let i=0;i<20000;i++)assert.equal(burnLightFuel(p),undefined);assert.equal(lamp.fuel,undefined);assert(!refuelLight(p,oil).ok);assert(p.inventory.includes(oil));
const sight=new VisibilitySystem(l);sight.update(p);assert.equal(l.getTile(18,10).visibility,VisibilityState.Visible);assert.notEqual(l.getTile(19,10).visibility,VisibilityState.Visible);
l.setTileType(12,10,TileType.Wall);sight.update(p);assert.notEqual(l.getTile(13,10).visibility,VisibilityState.Visible);l.setTileType(12,10,TileType.Floor);
p.blindnessRemainingMs=500;sight.update(p);assert.notEqual(l.getTile(13,10).visibility,VisibilityState.Visible);p.blindnessRemainingMs=0;
p.equipItem(torch);assert.equal(playerLightRadius(p),4);p.equipItem(lamp);assert.equal(playerLightRadius(p),8);
assert.throws(()=>new Item('Phial',ItemType.Armor,{originalKindId:500,equipmentSlot:EquipmentSlot.Light}),/Invalid permanent/);
assert.throws(()=>new Item('Torch',ItemType.Armor,{originalKindId:346,equipmentSlot:EquipmentSlot.Light}),/requires fuel/);
assert.throws(()=>new Item('Phial',ItemType.Armor,{originalKindId:500,originalArtifact:true,originalArtifactId:1,equipmentSlot:EquipmentSlot.Light,fuel:1}),/Invalid light fuel/);
console.log('PASS fuel-free light, radius, occlusion, blindness, swap, no refuel consumption and identity validation');
assert(originalWeaponTargetFlags(MonsterType.FloatingEye).includes('HURT_LITE'));assert(originalWeaponTargetFlags(MonsterType.WhiteJelly).includes('HURT_LITE'));
p.debugSetLevel(50);p.currentStats.int=238;const clock=new PlayerActionClock();let a=activateOriginalArtifact(p,lamp,clock,seq(high(),0,0,0));assert.equal(a.illuminationDamage,2);assert.equal(lamp.activationTimeout,10);assert.equal(clock.waitMs,300);clock.reset();lamp.activationTimeout=0;a=activateOriginalArtifact(p,lamp,clock,high);assert.equal(a.illuminationDamage,30);assert.equal(lamp.activationTimeout,19);
const eye=new Monster(11,10,MonsterType.FloatingEye),jelly=new Monster(12,10,MonsterType.WhiteJelly),ordinary=new Monster(10,11,MonsterType.HillOrc),far=new Monster(15,10,MonsterType.WhiteJelly),blocked=new Monster(10,13,MonsterType.WhiteJelly);
for(const m of [eye,jelly,ordinary,far,blocked]){m.health=100;m.originalSleep=50;}
l.rooms.push(new Room(8,8,9,4));l.setTileType(10,12,TileType.Wall);l.getTile(9,9).magicallyDarkened=true;
const area=illuminateOriginalArea(l,p,[eye,jelly,ordinary,far,blocked],30,low);
assert.equal(eye.health,85);assert.equal(jelly.health,90);assert.equal(ordinary.health,100);assert.equal(far.health,100);assert.equal(blocked.health,100);assert.equal(ordinary.originalSleep,0);assert.equal(far.originalSleep,0);assert.equal(blocked.originalSleep,50);assert(l.getTile(15,10).permanentlyLit);assert(!l.getTile(9,9).magicallyDarkened);assert(!l.getTile(10,13).permanentlyLit);assert.equal(area.hits.length,3);
console.log('PASS 2d15 / 10–19 turns, radius-three weak light, distance falloff, non-vulnerable immunity, wall occlusion, room illumination and waking');
const rt=createRuntime(42);const arena=new ArenaSession(rt.game,rt.app);
try{
 arena.enter(10,12345);let g=arena.currentGame;g.configureArenaPlayer(50,null,{int:238},{});g.giveArenaItem('artifact:1',1,true);assert.throws(()=>g.giveArenaItem('artifact:1',1,false),/Duplicate/);
 let light=g.player.getEquippedArmor(EquipmentSlot.Light);assert(isPermanentLight(light));assert.equal(light.activationTimeout,0);
 g.spawnArenaMonsters(MonsterType.WhiteJelly,1,2,false,false,1);const victim=g.monsters[0];const xp=g.player.experience*65536+g.player.experienceFraction;g.arenaRandom=high;
 rt.tap('i');assert(g.hud.isInventoryOpen);g.hud.onArtifactActivate(light);assert(!g.hud.isInventoryOpen);assert.equal(g.pendingArtifactTarget,null);assert.equal(light.activationTimeout,19);assert(!g.monsters.includes(victim));assert(g.player.experience*65536+g.player.experienceFraction>xp);assert(g.level.getTile(g.player.x+5,g.player.y).permanentlyLit);
 const summary=g.arenaTelemetry.summary();assert.equal(summary.damageDealt,1);assert.equal(summary.counts['artifact-illumination'],1);assert.equal(summary.counts['player-kill'],1);assert.equal(light.fuel,undefined);
 const profile=JSON.parse(JSON.stringify(g.exportArenaPlayer()));g.importArenaPlayer(profile);light=g.player.getEquippedArmor(EquipmentSlot.Light);assert.equal(light.activationTimeout,19);assert.equal(light.fuel,undefined);
 rt.tap('i');rt.tick(60);assert.equal(light.activationTimeout,19);rt.tap('Escape');rt.tick(400);assert.equal(light.activationTimeout,0);assert.equal(light.fuel,undefined);
 console.log('PASS live Game self-activation, permanent room light, kill/XP/telemetry, profile round trip, inventory pause and recharge');
}finally{arena.exit();rt.dispose();}
