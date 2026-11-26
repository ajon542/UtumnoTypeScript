'use strict';
if(require.main===module)require('./validation/console-status.cjs').installValidationConsole(__filename);
const assert=require('node:assert/strict');
const {createRuntime,modules}=require('./survival/headless-runtime.cjs');
const {ORIGINAL_ARTIFACT_KINDS,ORIGINAL_ARTIFACT_BY_ID}=require('../src/data/OriginalArtifactCatalog.ts');
const {createOriginalArtifact,OriginalArtifactRegistry,isOriginalArtifactSupported,unsupportedArtifactCapabilities}=require('../src/data/OriginalArtifacts.ts');
const {LootSystem}=require('../src/systems/LootSystem.ts');
const {ItemIdentification}=require('../src/systems/ItemIdentification.ts');
const {cloneStockItem}=require('../src/items/ItemFactory.ts');
const {shopSellOffer}=require('../src/shops/ShopTradePricing.ts');
const {originalWeaponMultiplier}=require('../src/systems/OriginalWeaponDamage.ts');
const {Player}=require('../src/entities/Player.ts');
const {ARENA_ITEMS}=require('../src/systems/ArenaProfile.ts');
const {EquipmentSlot,ArenaSession}=modules;
const get=id=>ORIGINAL_ARTIFACT_BY_ID.get(id);
assert.equal(ORIGINAL_ARTIFACT_KINDS.length,113);assert.equal(ORIGINAL_ARTIFACT_BY_ID.size,113);
const supported=ORIGINAL_ARTIFACT_KINDS.filter(isOriginalArtifactSupported);
assert.deepEqual(supported.map(a=>a.id),[1,31,37,44,47,52,54,55,56,57,59,62,64,65,66,67,68,80,81,94,100,104,105,106,113,116,118,125]);
for(const a of ORIGINAL_ARTIFACT_KINDS.filter(a=>!isOriginalArtifactSupported(a))){assert(unsupportedArtifactCapabilities(a).length);assert.throws(()=>createOriginalArtifact(a),/Unsupported/);}
assert(unsupportedArtifactCapabilities(get(69)).includes('ACTIVATE'));
for(const a of supported){
 const item=createOriginalArtifact(a);assert.equal(item.originalArtifactId,a.id);assert(item.originalArtifact);assert.equal(item.originalEgoId,undefined);assert(!item.equipmentKnown);assert.equal(item.value,a.cost);assert.equal(item.toHit,a.hit);assert.equal(item.defense,a.ac+a.toAC);
 assert(!item.equipmentLabel.includes(a.suffix));assert.equal(item.equipmentFeeling,'special');item.equipmentSensed=true;assert(item.equipmentLabel.includes('{special}'));assert(!item.equipmentLabel.includes(a.suffix));
 const knowledge=new ItemIdentification(()=>.5);assert.equal(shopSellOffer(item,knowledge),Math.max(1,Math.floor(item.originalMagicBaseValue/2)));knowledge.identify(item);assert(item.equipmentLabel.includes(a.suffix));assert.equal(shopSellOffer(item,knowledge),Math.floor(a.cost/2));
 assert.deepEqual(cloneStockItem(item),item);assert.equal(ARENA_ITEMS.find(x=>x.id===`artifact:${a.id}`).create().originalArtifactId,a.id);
 if(item.damage){assert.deepEqual([item.damage.count,item.damage.sides,item.damage.bonus],[...a.dice,a.damage]);}
}
console.log('PASS source catalogue, 28 complete supported artifacts, capability gating, exact fixed stats, identity, sensing, valuation and clones');
const registry=new OriginalArtifactRegistry();const zero=()=>0,high=()=>.99999;
assert.equal(registry.roll(43,0,2,true,()=>{throw Error('town RNG');}),undefined);
assert.equal(registry.roll(43,20,1,false,()=>{throw Error('power RNG');}),undefined);
assert.equal(registry.roll(43,20,2,false,high),undefined);
let item=registry.roll(43,20,2,false,zero);assert.equal(item.originalArtifactId,65);assert(registry.has(65));assert.throws(()=>registry.reserve(65),/Duplicate/);
for(const id of [66,67,68])assert.equal(registry.roll(43,20,2,true,zero).originalArtifactId,id);
assert.equal(registry.roll(43,20,2,true,zero),undefined); // Rilia is gated: no reroll
registry.preserveAbandoned(item);assert(!registry.has(65));item=registry.roll(43,20,2,false,zero);item.equipmentKnown=true;registry.preserveAbandoned(item);assert(registry.has(65));registry.reset();assert(!registry.has(65));
let rolls=[.9,.9,.9,0];assert.equal(registry.roll(95,10,2,true,()=>rolls.shift()??.9).originalArtifactId,37);
registry.reset();assert.equal(registry.roll(95,1,2,false,high),undefined);assert.equal(registry.roll(95,1,2,false,zero).originalArtifactId,37);
const loot=new LootSystem();const generate=()=>{loot.artifacts.reset();let seed=3495;const rng=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};return Array.from({length:6000},()=>loot.generateOriginalAllocatedItem(30,rng,'great')).filter(Boolean);};
const all=generate(), ids=all.map(i=>i.originalArtifactId).filter(i=>i!==undefined);assert(ids.length>0);assert.equal(new Set(ids).size,ids.length);assert.deepEqual(generate(),all);
console.log(`PASS original rarity/depth/power gates, four forced-great attempts, no duplicate creation, unknown preservation, known retention, deterministic production allocation (${ids.length} artifacts)`);
const angrist=createOriginalArtifact(get(65),true),p=new Player(1,1);p.equippedWeapon=angrist;assert.equal(originalWeaponMultiplier(angrist.equipmentProperties.flags,['ORC']).multiplier,3);assert(p.effectiveStatusDefenses.freeAction);assert(p.effectiveStatusDefenses.darkResistance);const ac=p.defensePower;p.equippedWeapon=undefined;assert(ac>=p.defensePower+5);
const gloves=createOriginalArtifact(get(52),true);p.equippedArmorSlots[EquipmentSlot.Hands]=gloves;assert.equal(p.attackPower,gloves.additionalDamage+require('../src/systems/OriginalCombatRules.ts').warriorStrengthDamageBonus(p.strengthIndex));
const runtime=createRuntime(42);let arena;
try{
 const g=runtime.game, normal=JSON.stringify(g.exportArenaPlayer());arena=new ArenaSession(g,runtime.app);arena.enter(10,42);let current=arena.currentGame;
 current.giveArenaItem('artifact:65',1,true);assert.equal(current.player.equippedWeapon.originalArtifactId,65);assert.throws(()=>current.giveArenaItem('artifact:65',1,false),/Duplicate/);
 const profile=JSON.parse(JSON.stringify(current.exportArenaPlayer()));assert.equal(profile.weapon.originalArtifactId,65);
 arena.loadScenario({version:1,depth:10,seed:42,player:profile,encounter:{type:modules.MonsterType.BabyRedDragon,quantity:1,distance:4,sleeping:false,companions:false,startingHP:95}});
 current=arena.currentGame;assert.equal(current.player.equippedWeapon.originalArtifactId,65);assert.deepEqual(JSON.parse(JSON.stringify(current.exportArenaPlayer())),profile);
 assert.throws(()=>current.giveArenaItem('artifact:65',1,false),/Duplicate/);
 arena.exit();assert.equal(JSON.stringify(g.exportArenaPlayer()),normal);
 console.log('PASS artifact combat properties, weapon AC, glove damage, Arena grant uniqueness, profile round-trip and normal-game isolation');
}finally{arena?.exit();runtime.dispose();}
