'use strict';
if (require.main === module) require('./validation/console-status.cjs').installValidationConsole(__filename);
const assert=require('node:assert/strict');
const {createRuntime,modules}=require('./survival/headless-runtime.cjs');
const {ORIGINAL_EGO_KINDS,ORIGINAL_EGO_BY_ID,originalEgoTickets,rollOriginalEgo,rollEgoBonuses,isOriginalEgoSupported,unsupportedEgoCapabilities}=require('../src/data/OriginalEgos.ts');
const {ORIGINAL_WEAPON_KINDS,ORIGINAL_ARMOR_KINDS,createMysteryOriginalWeapon,createMysteryOriginalArmor}=require('../src/data/OriginalEquipment.ts');
const {ItemIdentification}=require('../src/systems/ItemIdentification.ts');
const {originalWeaponMultiplier}=require('../src/systems/OriginalWeaponDamage.ts');
const {cloneStockItem}=require('../src/items/ItemFactory.ts');
const {shopSellOffer}=require('../src/shops/ShopTradePricing.ts');
const {LootSystem}=require('../src/systems/LootSystem.ts');
const {Item,ItemType,EquipmentSlot,ArenaSession}=modules;
const {Player}=require("../src/entities/Player.ts");
const makeRng=seed=>()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
const select=(id,n)=>()=> (id+.5)/n;
const choose=(kind,power,id)=>{const table=originalEgoTickets(kind,power);return rollOriginalEgo(kind,20,power,select(table.indexOf(id),table.length));};
assert.equal(ORIGINAL_EGO_KINDS.length,80);assert.equal(ORIGINAL_EGO_BY_ID.size,80);
assert.deepEqual(originalEgoTickets(43,2),[64,65,72,73,74,75,80,80,87,87,81,81,82,82,84,84,84,85,85,85,86,86,86,83,83,83,68,66,69]);
for(const [kind,size] of [[101,19],[130,10],[125,10],[91,24],[98,8],[95,14],[123,17]])assert.equal(originalEgoTickets(kind,2).length,size);
for(const power of [-1,0,1])assert.equal(rollOriginalEgo(43,20,power,()=>{throw Error('unexpected RNG draw');}),undefined);
for(const [kind,id] of [[43,69],[43,65],[91,59],[98,33],[95,32],[123,41],[125,54]])if(id!==54){assert.equal(choose(kind,2,id),undefined);assert(unsupportedEgoCapabilities(ORIGINAL_EGO_BY_ID.get(id)).length);}
assert.equal(rollOriginalEgo(43,127,-2,()=>0),undefined); // Morgul requires unsupported heavy curse/aggravation
assert.equal(rollOriginalEgo(101,20,2,()=>0),undefined); // Robe of permanence is gated, no reroll
assert.equal(choose(43,2,74).id,74);assert.equal(choose(125,-2,54).id,54);
assert.throws(()=>rollEgoBonuses(ORIGINAL_EGO_BY_ID.get(59),()=>0,false),/Unsupported/);
console.log('PASS source catalogue, original weighted tickets, power gating, unavailable properties and no rerolls');
const weapon=ORIGINAL_WEAPON_KINDS.find(x=>x.sourceId===43), gloves=ORIGINAL_ARMOR_KINDS.find(x=>x.sourceId===125), chest=ORIGINAL_ARMOR_KINDS.find(x=>x.sourceId===103);
function findItem(factory,kind,id,quality='great'){
 for(let i=1;i<10000;i++){const item=factory(kind,20,makeRng(i),quality);if(item.originalEgoId===id)return item;}
 throw new Error(`Unable to generate ego ${id}`);
}
const fire=findItem(createMysteryOriginalWeapon,weapon,74), slaying=findItem(createMysteryOriginalArmor,gloves,49), resistance=findItem(createMysteryOriginalArmor,chest,8), weakness=findItem(createMysteryOriginalArmor,gloves,54,'normal');
const knowledge=new ItemIdentification(()=>.5);
assert(!fire.equipmentKnown);assert(!fire.equipmentLabel.includes('of fire'));assert.equal(shopSellOffer(fire,knowledge),Math.max(1,Math.floor(weapon.value/2)));
fire.equipmentSensed=true;assert(fire.equipmentLabel.includes('{excellent}'));assert(!fire.equipmentLabel.includes('of fire'));
knowledge.identify(fire);assert(fire.equipmentLabel.includes('of fire'));assert(fire.value>=weapon.value+3000);assert(fire.equipmentProperties.flags.includes('BRAND_FIRE'));
assert.equal(originalWeaponMultiplier(fire.equipmentProperties.flags,[]).multiplier,3);assert.equal(originalWeaponMultiplier(fire.equipmentProperties.flags,['IM_FIRE']).multiplier,1);
assert(slaying.additionalDamage>=1&&slaying.additionalDamage<=5);assert(slaying.toHit>=1&&slaying.toHit<=5);
assert(weakness.cursed);assert(weakness.equipmentProperties.statBonuses.str<0);assert.equal(weakness.value,0);
const p=new Player(1,1);p.equippedWeapon=fire;assert(p.effectiveStatusDefenses.fireResistance);
const attack=p.attackPower;p.equippedArmorSlots[EquipmentSlot.Hands]=slaying;assert.equal(p.attackPower,attack+slaying.additionalDamage);
p.equippedArmorSlots[EquipmentSlot.Chest]=resistance;for(const key of ['acidResistance','elecResistance','fireResistance','coldResistance'])assert(p.effectiveStatusDefenses[key]);
assert.equal(cloneStockItem(slaying).originalEgoId,49);assert.equal(cloneStockItem(slaying).additionalDamage,slaying.additionalDamage);
assert.throws(()=>new Item('Dagger',ItemType.Weapon,{originalKindId:43,originalEgoId:59,originalMagicBaseValue:10,damage:{count:1,sides:4,bonus:0}}),/Invalid original ego/);
console.log('PASS unidentified and sensed names, identified value, actual brands, resistances, glove damage, curses and clones');
const loot=new LootSystem();const generate=()=>{loot.artifacts.reset();const rng=makeRng(3495);return Array.from({length:4000},()=>loot.generateOriginalAllocatedItem(30,rng,'great')).filter(Boolean);};
const a=generate(),b=generate();assert.deepEqual(a,b);const ids=new Set(a.map(x=>x.originalEgoId).filter(x=>x!==undefined));assert(ids.size>=10);for(const id of ids)assert(isOriginalEgoSupported(ORIGINAL_EGO_BY_ID.get(id)));assert(a.some(x=>x.type!==ItemType.Consumable&&x.originalEgoId===undefined));
console.log(`PASS deterministic production loot; ${ids.size} supported ego IDs observed in 4,000 great-quality allocations`);
const runtime=createRuntime(42);let arena;
try{
 const g=runtime.game,base=JSON.stringify(g.exportArenaPlayer());arena=new ArenaSession(g,runtime.app);arena.enter(10,42);const current=arena.currentGame;
 current.player.equippedWeapon=fire;current.player.equippedArmorSlots[EquipmentSlot.Hands]=slaying;current.player.inventory.push(weakness);
 const profile=JSON.parse(JSON.stringify(current.exportArenaPlayer()));
 arena.loadScenario({version:1,depth:10,seed:42,player:profile,encounter:{type:modules.MonsterType.BabyRedDragon,quantity:1,distance:4,sleeping:false,companions:false,startingHP:95}});
 assert.deepEqual(JSON.parse(JSON.stringify(arena.currentGame.exportArenaPlayer())),profile);
 assert.equal(arena.currentGame.player.equippedWeapon.originalEgoId,74);assert.equal(arena.currentGame.player.equippedArmorSlots[EquipmentSlot.Hands].additionalDamage,slaying.additionalDamage);
 arena.exit();assert.equal(JSON.stringify(g.exportArenaPlayer()),base);
 console.log('PASS Arena JSON round trip, ego metadata, numeric modifiers and normal character isolation');
}finally{arena?.exit();runtime.dispose();}
