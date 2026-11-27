'use strict';
if(require.main===module)require('./validation/console-status.cjs').installValidationConsole(__filename);
const assert=require('node:assert/strict');
const {createRuntime,modules}=require('./survival/headless-runtime.cjs');
const {originalDeviceKind,ORIGINAL_DEVICE_KINDS}=require('../src/data/OriginalDeviceData.ts');
const {isOriginalDeviceUsable}=require('../src/data/OriginalDeviceCapabilities.ts');
const {originalDeviceProjection,traceDeviceProjection}=require('../src/systems/OriginalDeviceProjection.ts');
const {originalFloorTypeVulnerable,originalFloorItemDestroyed}=require('../src/systems/OriginalFloorElements.ts');
const {ORIGINAL_KIND_TVAL_GROUPS,ORIGINAL_KIND_ELEMENT_IGNORES}=require('../src/data/OriginalFloorElementData.ts');
const {ORIGINAL_OBJECT_KINDS}=require('../src/data/OriginalObjectAllocation.ts');
const {ORIGINAL_EGO_BY_ID}=require('../src/data/OriginalEgos.ts');
const {createOriginalRangedItem,createMysteryOriginalRanged}=require('../src/data/OriginalRangedKinds.ts');
const {createOriginalConsumable,originalConsumableKind}=require('../src/data/OriginalConsumables.ts');
const {createOriginalDevice}=require('../src/data/OriginalDevices.ts');
const {ORIGINAL_ARTIFACT_BY_ID}=require('../src/data/OriginalArtifactCatalog.ts');
const {createOriginalArtifact}=require('../src/data/OriginalArtifacts.ts');
const {Item,ItemType}=require('../src/items/Item.ts');
const {TreasureChest}=require('../src/entities/TreasureChest.ts');
const {Monster,MonsterType}=require('../src/entities/Monster.ts');
const {TILE_SIZE}=require('../src/core/GameConfig.ts');
const hi=()=>.99999;
const fixed=[[287,'ELEC',32,2],[288,'COLD',48,2],[289,'FIRE',72,2],[291,'ACID',60,2],[295,'FIRE',100,3],[296,'COLD',80,3],[366,'ELEC',32,2],[367,'COLD',48,2],[368,'FIRE',72,2],[369,'ACID',60,2]];
const breath=[['ACID',100,3],['ELEC',80,3],['FIRE',100,3],['COLD',80,3],['POIS',60,3]];
for(const [id,element,damage,radius] of fixed){assert(isOriginalDeviceUsable(id));assert.deepEqual(originalDeviceProjection(originalDeviceKind(id),()=>assert.fail('fixed damage must not roll')),{shape:'ball',element,damage,radius,range:9});}
for(let i=0;i<100;i++){const [element,damage,radius]=breath[Math.floor(i/20)];let calls=0;assert.deepEqual(originalDeviceProjection(originalDeviceKind(297),()=>{calls++;return(i+.5)/100;}),{shape:'ball',element,damage,radius,range:9});assert.equal(calls,1);}
assert.equal(ORIGINAL_DEVICE_KINDS.filter(k=>isOriginalDeviceUsable(k.id)).length,40);
assert.deepEqual([366,367,368,369].map(id=>originalDeviceKind(id).recharge),[23,25,30,27]);
console.log('PASS eleven new source ball devices, 100 dragon breath buckets, fixed damage/radius and exact rod recharge');
const expected={ACID:[1,2,7,17,18,19,21,22,23,30,31,32,33,34,35,36,37,38,55,70],ELEC:[45,65],FIRE:[7,17,19,21,22,30,31,35,36,39,55,70,90,91],COLD:[2,75,77],POIS:[],MISSILE:[],LITE:[],DARK:[],ARROW:[]};
const types=new Map();for(const [type,ids] of Object.entries(ORIGINAL_KIND_TVAL_GROUPS))for(const id of ids){assert(!types.has(id));types.set(id,+type);}
assert.equal(types.size,432);assert.equal(Object.keys(ORIGINAL_KIND_ELEMENT_IGNORES).length,48);
for(const k of ORIGINAL_OBJECT_KINDS)assert.equal(types.get(k.id),k.tval,`kind ${k.id}`);
for(const [element,vulnerable] of Object.entries(expected))for(let t=0;t<=100;t++)assert.equal(originalFloorTypeVulnerable(t,element),vulnerable.includes(t),`${element}/${t}`);
// Exercise every source kind, including kinds whose live factory is still gated.
for(const [id,type] of types)for(const [element,vulnerable] of Object.entries(expected)){
 const probe={originalKindId:id,originalArtifact:false};
 assert.equal(originalFloorItemDestroyed(probe,element),vulnerable.includes(type)&&!ORIGINAL_KIND_ELEMENT_IGNORES[id]?.includes(element),`${id}/${element}`);
 assert(!originalFloorItemDestroyed({...probe,originalArtifact:true},element));
 for(const ego of ORIGINAL_EGO_BY_ID.values())if(ego.flags.includes(`IGNORE_${element}`))assert(!originalFloorItemDestroyed({...probe,originalEgoId:ego.id},element));
}
const arrow=()=>createOriginalRangedItem(78),shot=()=>createOriginalRangedItem(82),bolt=()=>createOriginalRangedItem(80),scroll=()=>createOriginalConsumable(originalConsumableKind(176)),potion=()=>createOriginalConsumable(originalConsumableKind(237));
const flame=()=>createMysteryOriginalRanged(78,25,hi,'normal',2,ORIGINAL_EGO_BY_ID.get(122));
const artifact=()=>createOriginalArtifact(ORIGINAL_ARTIFACT_BY_ID.get(125),true);
assert(originalFloorItemDestroyed(arrow(),'FIRE'));assert(!originalFloorItemDestroyed(shot(),'ACID'));assert(!originalFloorItemDestroyed(bolt(),'FIRE'));assert(!originalFloorItemDestroyed(flame(),'FIRE'));assert(originalFloorItemDestroyed(flame(),'ACID'));assert(!originalFloorItemDestroyed(artifact(),'ACID'));assert(!originalFloorItemDestroyed(new Item('legacy',ItemType.Weapon),'ACID'));
console.log('PASS source tval matrix, all 432 kinds, 48 base ignore records, ego and artifact immunity, legacy protection');
const r=createRuntime(42),arena=new modules.ArenaSession(r.game,r.app);
try{
 arena.enter(1,12345);const g=arena.currentGame,p=g.player,clock=g.playerActionClock,ground=g.groundItemSystem,chests=g.treasureChestSystem;
 for(let y=p.y-4;y<=p.y+4;y++)for(let x=p.x-1;x<=p.x+10;x++)g.level.setTileType(x,y,modules.TileType.Floor);
 const pos={x:p.x+4,y:p.y},edge={x:p.x+6,y:p.y},far={x:p.x+8,y:p.y},path={x:p.x+1,y:p.y};
 const pile=(pt,items,gold=0)=>{ground.dropLoot(pt.x,pt.y,{gold,items});return ground.listItems().at(-1);};
 const chest=pt=>{const c=new TreasureChest(pt.x,pt.y);chests.chests.push(c);chests.renderers.add(c,g.level);return c;};
 const ready=()=>{g.clearArenaMonsters();g.arenaRandom=hi;r.tick(Math.ceil(clock.waitMs/(1000/60))+2);assert(clock.isReady);};
 const grant=id=>{g.arenaRandom=hi;g.giveArenaItem(`original:${id}`,1,false,{toHit:0,toDamage:0,toAC:0,known:true,cursed:false});const item=p.inventory.find(i=>i.originalKindId===id);assert(item);return item;};
 const aim=item=>{r.tap('i');assert(g.hud.isInventoryOpen);const i=p.inventory.indexOf(item);assert(i>=0);while(g.hud.inventoryPage<Math.floor(i/9))r.tap(']');while(g.hud.inventoryPage>Math.floor(i/9))r.tap('[');r.tap(String(i%9+1));assert.equal(g.pendingArtifactTarget,item);};
 g.world.toLocal=point=>point;r.app.canvas.getBoundingClientRect=()=>({left:0,top:0,width:r.app.screen.width,height:r.app.screen.height});
 const fire=(item,pt,roll=hi)=>{aim(item);const before=item.devicePval;const kind=originalDeviceKind(item.originalKindId);const usedBefore=g.exportArenaCombatLog().summary.counts['device-projection']??0;
 // At low level use_magic may need its rare minimum-chance roll. Make the
 // first check match the actual current skill, then force a success.
 const {warriorDeviceSkill,originalDeviceUseChance}=require('../src/systems/OriginalDeviceRules.ts');const {statIndex}=require('../src/systems/WarriorStartingAttributes.ts');
 let first=originalDeviceUseChance(warriorDeviceSkill(statIndex(p.effectiveStat('int')),p.level),kind.level,p.isConfused)<3,second=true;
 g.arenaRandom=()=>first?(first=false,0):second?(second=false,hi()):roll();
 r.app.canvas.dispatch('pointerdown',{button:0,clientX:(pt.x+.5)*TILE_SIZE,clientY:(pt.y+.5)*TILE_SIZE});
 assert(!g.pendingArtifactTarget);assert.equal(item.devicePval,kind.category==='rod'?kind.recharge:before-1);assert.equal(clock.waitMs,300);assert.equal(g.exportArenaCombatLog().summary.counts['device-projection'],usedBefore+1);g.arenaRandom=hi;
 };
 const fireWand=grant(289),a=arrow();a.quantity=7;const mixed=pile(pos,[a,potion(),flame(),artifact(),scroll()],17);mixed.detectedObjects=true;
 const goldOnly=pile(pos,[scroll()],19);goldOnly.detectedObjects=true;goldOnly.detectedGold=true;
 const edgePile=pile(edge,[scroll()]);const farPile=pile(far,[scroll()]);const pathPile=pile(path,[scroll()]);const empty=pile(pos,[scroll()]);const protectedChest=chest(far),burnChest=chest(pos);
 const discarded=scroll();ground.dropDiscarded(pos.x,pos.y,discarded);const discardedPile=ground.listItems().at(-1);
 const hp=p.health,gold=p.gold;
 fire(fireWand,pos);
 assert.equal(goldOnly.loot.gold,19);assert.equal(goldOnly.loot.items.length,0);assert(!goldOnly.detectedObjects);assert(goldOnly.detectedGold);assert(ground.listItems().includes(goldOnly));assert(ground.renderers.renderers.has(goldOnly));assert.equal(mixed.loot.gold,17);assert.deepEqual(mixed.loot.items.map(i=>i.originalKindId),[237,78,74]);assert(mixed.detectedObjects);assert(!ground.listItems().includes(edgePile));assert(!ground.listItems().includes(empty));assert(!ground.listItems().includes(discardedPile));assert(!ground.discarded.has(discardedPile));assert(!ground.renderers.renderers.has(empty));assert(ground.listItems().includes(farPile));assert(ground.listItems().includes(pathPile));assert(!chests.listChests().includes(burnChest));assert(!chests.renderers.renderers.has(burnChest));assert(chests.listChests().includes(protectedChest));assert.equal(p.gold,gold);assert.equal(p.health,hp);
 const destruction=g.exportArenaCombatLog().events.find(e=>e.kind==='device-floor-destruction');assert.equal(destruction.stacks.reduce((s,i)=>s+i.quantity,0),12);assert.equal(destruction.chests.length,1);ready();
 // Cold removes the potion, not scrolls or gold. Lightning destroys a wand, not a rod.
 fire(grant(288),pos);assert(!mixed.loot.items.some(i=>i.originalKindId===237));ready();
 const elecPile=pile(pos,[createOriginalDevice(282,hi,true),createOriginalDevice(357,hi,true)]);fire(grant(287),pos);assert.deepEqual(elecPile.loot.items.map(i=>i.originalKindId),[357]);ready();
 // Acid destroys vulnerable ordinary missiles and chests, but preserves artifacts.
 const acidPile=pile(pos,[bolt(),shot(),artifact()]);const acidChest=chest(pos);fire(grant(291),pos);assert.deepEqual(acidPile.loot.items.map(i=>i.originalKindId),[82,74]);assert(!chests.listChests().includes(acidChest));ready();
 // Bolt/beam travel and poison cannot destroy floor loot.
 const untouched=pile(pos,[scroll(),potion(),arrow()]);const fireBolt=grant(272);fire(fireBolt,pos);assert.equal(untouched.loot.items.length,3);ready();fire(fireBolt,pos,()=>0);assert.equal(untouched.loot.items.length,3);assert.equal(g.exportArenaCombatLog().events.filter(e=>e.kind==='device-projection').at(-1).spec.shape,'beam');ready();fire(grant(290),pos);assert.equal(untouched.loot.items.length,3);ready();
 // Newly generated loot must survive the blast that killed its monster.
 const victim=new Monster(pos.x,pos.y,MonsterType.HillOrc);victim.health=1;victim.originalSleep=10000;g.monsters.push(victim);g.monsterRenderers.add([victim],g.level,p);
 const reward=scroll(),actualDrop=ground.drop.bind(ground);ground.drop=(m,depth)=>{assert(!untouched.loot.items.includes(untouchedArrow));actualDrop(m,depth);ground.dropLoot(m.x,m.y,{gold:0,items:[reward]});};const untouchedArrow=untouched.loot.items[2];
 fire(fireWand,pos);assert(victim.isDead);assert(!g.monsters.includes(victim));assert(ground.listItems().some(b=>b.loot.items.includes(reward)));ground.drop=actualDrop;ready();
 // Real wall shields loot beyond the blast, including a chest. A radius-3
 // blast reaches a stack outside radius 2; a shot beyond max range fizzles.
 const behind={x:p.x+5,y:p.y},shielded=pile(behind,[scroll()]),shieldedChest=chest(behind);
 for(let y=p.y-4;y<=p.y+4;y++)g.level.setTileType(p.x+3,y,modules.TileType.Wall);
 fire(fireWand,pos);assert(ground.listItems().includes(shielded));assert(chests.listChests().includes(shieldedChest));ready();
 for(let y=p.y-4;y<=p.y+4;y++)g.level.setTileType(p.x+3,y,modules.TileType.Floor);
 const radius3=pile({x:p.x+7,y:p.y},[scroll()]);const dragon=grant(295);fire(dragon,pos);assert(!ground.listItems().includes(radius3));ready();
 const noBlast=pile({x:p.x+9,y:p.y},[scroll()]);fire(dragon,{x:p.x+10,y:p.y});assert(ground.listItems().includes(noBlast));ready();
 // Cover all remaining device kinds through the live inventory and input path.
 for(const id of [296,297,366,367,368,369]){fire(grant(id),pos);ready();}
 console.log('PASS live inventory/targeting, all eleven new devices, mixed piles, radius/path exclusion, renderer cleanup, chests, resistance, charges and post-blast loot ordering');
}finally{arena.exit();r.dispose();}
