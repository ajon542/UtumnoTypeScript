'use strict';
if(require.main===module)require('./validation/console-status.cjs').installValidationConsole(__filename);
const assert=require('node:assert/strict');
const {createRuntime,modules}=require('./survival/headless-runtime.cjs');
const {ORIGINAL_DEVICE_KINDS,originalDeviceKind}=require('../src/data/OriginalDeviceData.ts');
const {isOriginalDeviceUsable,isOriginalUtilityDevice,ORIGINAL_PROJECTILE_DEVICE_IDS,ORIGINAL_MONSTER_TARGET_DEVICE_IDS,ORIGINAL_MONSTER_AREA_DEVICE_IDS}=require('../src/data/OriginalDeviceCapabilities.ts');
const {createOriginalDevice}=require('../src/data/OriginalDevices.ts');
const {applyOriginalDeviceUtility}=require('../src/systems/OriginalDeviceUtility.ts');
const {ARENA_ITEMS}=require('../src/systems/ArenaProfile.ts');
const {Player}=require('../src/entities/Player.ts');
const ids=[300,301,302,303,306,312,314,315,316,317,326,328,351,352,354,355,371,372,377];
assert.deepEqual(ORIGINAL_DEVICE_KINDS.filter(k=>isOriginalUtilityDevice(k.id)).map(k=>k.id),ids);
for(const k of ORIGINAL_DEVICE_KINDS)assert.equal(ARENA_ITEMS.some(i=>i.id===`original:${k.id}`),ids.includes(k.id)||ORIGINAL_PROJECTILE_DEVICE_IDS.includes(k.id)||ORIGINAL_MONSTER_TARGET_DEVICE_IDS.includes(k.id)||ORIGINAL_MONSTER_AREA_DEVICE_IDS.includes(k.id));
const high=()=>.99999,low=()=>0;
const p=new Player(0,0);let explore,dist,light;
const world={explore:a=>{explore=a;return{observed:a==='mapping',message:a}},teleport:d=>{dist=d;return true},illuminate:(damage,radius)=>{light=[damage,radius]}};
const effect=(id,rng=high)=>applyOriginalDeviceUtility(originalDeviceKind(id),p,world,rng);
for(const [id,action] of [[300,'detectTraps'],[301,'detectTreasure'],[302,'detectObjects'],[316,'locateStairs'],[328,'mapping'],[351,'locateStairs'],[352,'detectTraps'],[371,'mapping']]){const res=effect(id);assert.equal(explore,action);assert.equal(res.observed,action==='mapping');}
assert(effect(303).observed);assert.equal(dist,100);
p.health=1;assert(effect(312,low).observed);assert.equal(p.health,2);assert(effect(312).observed);assert.equal(p.health,10);p.health=p.maxHealth;assert(!effect(312).observed);
assert(effect(314,low).observed);assert.equal(p.hasteRemainingMs,4800);assert(!effect(377).observed);assert.equal(p.hasteRemainingMs,6300);
assert(effect(315).observed);assert.equal(p.slowRemainingMs,13500);assert(!effect(315,low).observed);assert.equal(p.slowRemainingMs,18300);
assert(effect(354,low).observed);assert.equal(p.recallRemainingMs,4800);assert(effect(354).observed);assert.equal(p.recallRemainingMs,0);assert(effect(354).observed);assert.equal(p.recallRemainingMs,10500);
for(const id of [306,355]){assert(effect(id,low).observed);assert.deepEqual(light,[2,2]);assert(effect(id,high).observed);assert.deepEqual(light,[16,2]);}
const {Item:FixtureItem,ItemType:FixtureType}=require('../src/items/Item.ts');
const ordinary=new FixtureItem('fixture',FixtureType.Weapon,{cursed:true});p.equippedWeapon=ordinary;
assert(effect(317).observed);assert(!ordinary.cursed);assert(ordinary.equipmentSensed);assert(!effect(317).observed);
for(const [id,kind] of [[71,31],[13,511]]){const protectedItem=new FixtureItem('protected fixture',FixtureType.Weapon,{originalArtifact:true,originalArtifactId:id,originalKindId:kind,cursed:true});p.equippedWeapon=protectedItem;assert(!effect(317).observed);assert(protectedItem.cursed);}
assert.throws(()=>effect(269),/Unsupported/);
console.log('PASS exact 19-kind utility gate, all utility routes, source healing/speed/slowness/recall values');
const r=createRuntime(42),arena=new modules.ArenaSession(r.game,r.app);
try{
 arena.enter(1,12345);const g=arena.currentGame,p=g.player,clock=g.playerActionClock,k=g.itemIdentification;
 const find=id=>p.inventory.find(i=>i.originalKindId===id);
 const grant=(id,q=1,known=true)=>{g.giveArenaItem(`original:${id}`,q,false,{toHit:0,toDamage:0,toAC:0,known,cursed:false});return find(id);};
 const select=item=>{assert(g.hud.isInventoryOpen);let index=p.inventory.indexOf(item);assert(index>=0);while(g.hud.inventoryPage<Math.floor(index/9))r.tap(']');while(g.hud.inventoryPage>Math.floor(index/9))r.tap('[');r.tap(String(index%9+1));};
 const use=item=>{if(!g.hud.isInventoryOpen)r.tap('i');select(item);};
 const ready=()=>{if(g.hud.isInventoryOpen)r.tap('Escape');r.tick(Math.ceil(clock.waitMs/(1000/60))+2);assert(clock.isReady);};
 const counts=id=>p.inventory.filter(i=>i.originalKindId===id).reduce((s,i)=>s+i.quantity,0);
 const sumCharges=id=>p.inventory.filter(i=>i.originalKindId===id).reduce((s,i)=>s+i.quantity*i.devicePval,0);
 // Override only the Arena's seeded random stream at the skill/effect boundary.
 // All commands still run through Game's keyboard handler and real HUD state.
 g.arenaRandom=high;
 const heal=grant(312,1,false),weight=p.carriedWeight,initial=heal.devicePval,xp=p.experience;
 p.health=1;use(heal);assert(!g.hud.isInventoryOpen);assert.equal(clock.waitMs,300);assert.equal(p.health,9);assert.equal(counts(312),1);assert.equal(sumCharges(312),initial-1);assert.equal(p.carriedWeight,weight);assert(k.isDeviceAware(heal));assert(!k.isKnown(heal));assert.equal(p.experience,xp+5);
 // Busy rejection cannot reroll or spend another charge.
 use(heal);assert(g.hud.isInventoryOpen);assert.equal(sumCharges(312),initial-1);ready();
 g.arenaRandom=low;use(heal);assert(!g.hud.isInventoryOpen);assert.equal(clock.waitMs,300);assert.equal(sumCharges(312),initial-1);ready();
 // Empty staff rejects before RNG/action; selected instance adaptation.
 heal.devicePval=0;g.arenaRandom=()=>{throw Error('empty attempted skill roll')};use(heal);assert(clock.isReady);assert(g.hud.isInventoryOpen);r.tap('Escape');g.arenaRandom=high;
 // Unsupported import remains gated even if the item is present.
 const blocked=createOriginalDevice(269,high,true);assert(p.addItem(blocked));use(blocked);assert(clock.isReady);assert(g.hud.isInventoryOpen);assert(blocked.devicePval>0);r.tap('Escape');assert.throws(()=>g.giveArenaItem('original:269',1,false),/Unsupported/);
 // Unknown identify device: successful paid cancellation discovers the kind,
 // but no charge is used. One click/keyboard choice pays only once.
 const identify=grant(326,1,false),charges=identify.devicePval,beforeXp=p.experience,beforeLevel=p.level;
 use(identify);assert.equal(g.pendingIdentificationScroll,identify);assert.equal(clock.waitMs,300);assert(g.hud.isInventoryOpen);r.tick(30);assert.equal(clock.waitMs,300);r.tap('Escape');assert(!g.hud.isInventoryOpen);assert.equal(identify.devicePval,charges);assert(k.isDeviceAware(identify));assert(!k.isKnown(identify));assert.equal(p.experience,beforeXp+Math.floor((10+Math.floor(beforeLevel/2))/beforeLevel));ready();
 use(identify);assert(g.pendingIdentificationScroll);select(heal);assert(!g.hud.isInventoryOpen);assert.equal(identify.devicePval,charges-1);assert(k.isKnown(heal));assert.equal(clock.waitMs,300);ready();
 // Identify itself before splitting, preserving the remaining and spent stacks.
 const rodIdentify=grant(372,2,false);let first=true;g.arenaRandom=()=>first?(first=false,0):high();use(rodIdentify);g.arenaRandom=high;assert(g.pendingIdentificationScroll);select(rodIdentify);assert(!g.hud.isInventoryOpen);assert(k.isKnown(rodIdentify));assert.equal(counts(372),2);assert.equal(sumCharges(372),10);assert(p.inventory.filter(i=>i.originalKindId===372).every(i=>k.isKnown(i)));ready();
 // Actual rod world-clock, including charging attempt and paused inventory.
 const rod=grant(352);use(rod);assert.equal(rod.devicePval,20);assert.equal(clock.waitMs,300);ready();const remaining=rod.devicePval;assert(remaining<20&&remaining>0);
 use(rod);assert.equal(rod.devicePval,remaining);assert.equal(clock.waitMs,300);assert(!g.hud.isInventoryOpen);ready();r.tap('i');const pause=rod.devicePval;r.tick(120);assert.equal(rod.devicePval,pause);r.tap('Escape');r.tick(400);assert.equal(rod.devicePval,0);
 // Mapping in a real world, not a no-op callback.
 const map=grant(328);g.level.getTile(p.x+1,p.y).visibility=modules.VisibilityState.Unexplored;const before=g.level.tiles.flat().filter(t=>t.visibility===modules.VisibilityState.Unexplored).length;first=true;g.arenaRandom=()=>first?(first=false,0):high();use(map);g.arenaRandom=high;assert(g.level.tiles.flat().filter(t=>t.visibility===modules.VisibilityState.Unexplored).length<before);ready();
 const tele=grant(303);const xy=[p.x,p.y];first=true;g.arenaRandom=()=>first?(first=false,0):high();use(tele);g.arenaRandom=high;assert.notDeepEqual([p.x,p.y],xy);ready();
 const recall=grant(354,2);first=true;g.arenaRandom=()=>first?(first=false,0):high();use(recall);g.arenaRandom=high;assert.equal(p.recallRemainingMs,10500);ready();first=true;g.arenaRandom=()=>first?(first=false,0):high();use(recall);g.arenaRandom=high;assert.equal(p.recallRemainingMs,0);ready();
 // Radius-two weak light from both devices, including actual damage and XP.
 const staffLight=grant(306);const rodLight=grant(355);g.arenaRandom=high;
 for(const device of [staffLight,rodLight]){
   const {Monster,MonsterType}=require('../src/entities/Monster.ts');
   const near=new Monster(p.x+1,p.y,MonsterType.WhiteJelly),far=new Monster(p.x+3,p.y,MonsterType.WhiteJelly);
   for(const m of [near,far]){m.health=1;g.level.setTileType(m.x,m.y,modules.TileType.Floor);}
   g.monsters.push(near,far);g.monsterRenderers.add([near,far],g.level,p);const xp=p.experience*65536+p.experienceFraction;
   const charge=device.devicePval;first=true;g.arenaRandom=device===rodLight?()=>first?(first=false,0):high():high;use(device);g.arenaRandom=high;assert(!g.hud.isInventoryOpen);assert.equal(clock.waitMs,300);assert(!g.monsters.includes(near));assert(g.monsters.includes(far));assert.equal(far.health,1);assert(p.experience*65536+p.experienceFraction>xp);assert(g.level.getTile(p.x+1,p.y).permanentlyLit);assert.equal(device.devicePval,device===rodLight?30:charge-1);
   g.monsters.splice(g.monsters.indexOf(far),1);g.monsterRenderers.remove(far);ready();
 }
 // Actual remove curse command, including no further observation when nothing changes.
 const curse=grant(317);g.giveArenaItem('original:43',1,true);p.equippedWeapon.cursed=true;let c=curse.devicePval;first=true;g.arenaRandom=()=>first?(first=false,0):high();use(curse);g.arenaRandom=high;assert(!p.equippedWeapon.cursed);assert.equal(curse.devicePval,c-1);assert(!g.hud.isInventoryOpen);ready();
 console.log('PASS live radius-two staff/rod illumination, kill/XP, charge/recharge and remove curse');
 // Equipment selection uses the same real HUD callback as an equipped item click.
 g.giveArenaItem("original:43",1,true);p.equippedWeapon.equipmentKnown=false;use(identify);assert(g.pendingIdentificationScroll);g.hud.onEquipmentUnequip("weapon");assert(p.equippedWeapon.equipmentKnown);assert(!g.hud.isInventoryOpen);assert.equal(clock.waitMs,300);ready();
 // Export/import round trip retains device pval and awareness. Test via profile helper
 // because the actual Arena UI intentionally restricts imports to fresh sessions.
 const profile=g.exportArenaPlayer();const q=new Player(0,0);const {ItemIdentification}=require('../src/systems/ItemIdentification.ts');const qk=new ItemIdentification();const {applyArenaProfile,exportArenaProfile}=require('../src/systems/ArenaProfile.ts');applyArenaProfile(q,qk,profile);assert.deepEqual(exportArenaProfile(q,qk),profile);
 // Live full-pack overflow must land the used physical unit, with no lost weight.
 const fullRod=grant(351,2);const {Item,ItemType}=require('../src/items/Item.ts');
 while(p.inventory.length<23)assert(p.addItem(new Item(`fixture filler ${p.inventory.length}`,ItemType.Consumable)));
 const fullWeight=p.carriedWeight;use(fullRod);assert.equal(p.inventory.length,23);assert.equal(fullRod.quantity,1);assert.equal(p.carriedWeight,fullWeight-fullRod.weight);
 const landed=g.groundItemSystem.listItems().flatMap(pile=>pile.loot.items).find(i=>i.originalKindId===351);assert(landed);assert.equal(landed.quantity,1);assert.equal(landed.devicePval,40);assert.equal(p.carriedWeight+landed.totalWeight,fullWeight);
 console.log('PASS real Game keyboard, paid failure/cancel, busy/empty/unsupported gates, mystery discovery, backpack/equipped/self-identify, rod recharge, map, teleport, recall, profile and full-pack overflow');
}finally{arena.exit();r.dispose();}
