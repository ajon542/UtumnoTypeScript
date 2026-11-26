'use strict';
if(require.main===module)require('./validation/console-status.cjs').installValidationConsole(__filename);
const assert=require('node:assert/strict');
const {createRuntime}=require('./survival/headless-runtime.cjs');
const {Player}=require('../src/entities/Player.ts');
const {Item,ItemType}=require('../src/items/Item.ts');
const {BACKPACK_CAPACITY,MAX_BACKPACK_STACK}=require('../src/items/BackpackRules.ts');
const {ORIGINAL_KIND_WEIGHTS}=require('../src/data/OriginalItemWeights.ts');
const {ORIGINAL_ARTIFACT_KINDS}=require('../src/data/OriginalArtifactCatalog.ts');
const {createOriginalArtifact,isOriginalArtifactSupported}=require('../src/data/OriginalArtifacts.ts');
const {createOriginalLight}=require('../src/data/OriginalLight.ts');
const {createStartingPlayer}=require('../src/systems/PlayerCreationSystem.ts');
const {Shop}=require('../src/shops/Shop.ts');
const {GroundItemSystem}=require('../src/systems/GroundItemSystem.ts');
const {TreasureChestSystem}=require('../src/systems/TreasureChestSystem.ts');
const {LootSystem}=require('../src/systems/LootSystem.ts');
const {refuelLight}=require('../src/systems/LightSystem.ts');
const {EquipmentSlot}=require('../src/items/EquipmentSlot.ts');
const {ARENA_ITEMS,exportArenaProfile,applyArenaProfile}=require('../src/systems/ArenaProfile.ts');
const {ItemIdentification}=require('../src/systems/ItemIdentification.ts');
const source=require('../docs/reference/Utumno-full-item-audit-index.json');
const weights=source.baseKinds.filter(k=>k.weightTenthsLb!==undefined);
assert.equal(weights.length,432);assert.equal(Object.keys(ORIGINAL_KIND_WEIGHTS).length,432);
for(const k of weights)assert.equal(ORIGINAL_KIND_WEIGHTS[k.id],k.weightTenthsLb,`kind ${k.id}`);
assert.equal(ORIGINAL_ARTIFACT_KINDS.length,113);
for(const a of ORIGINAL_ARTIFACT_KINDS){assert.equal(a.weight,source.artifacts.find(k=>k.id===a.id).weightTenthsLb);if(isOriginalArtifactSupported(a))assert.equal(createOriginalArtifact(a).weight,a.weight);}
for(const a of ARENA_ITEMS){const item=a.create();if(item.originalKindId!==undefined)assert.equal(item.weight,item.originalArtifactId===undefined?ORIGINAL_KIND_WEIGHTS[item.originalKindId]:ORIGINAL_ARTIFACT_KINDS.find(k=>k.id===item.originalArtifactId).weight);}
const start=createStartingPlayer(0,0);assert.equal(start.carriedWeight,635);assert.equal(start.inventory.length,5);
for(const i of [...start.inventory].filter(i=>i.type!==ItemType.Consumable&&i.equipmentSlot!==EquipmentSlot.Light))assert(start.equipItem(i));
assert.equal(start.carriedWeight,635);const spare=start.inventory.find(i=>i.originalKindId===346);assert.equal(spare.quantity,4);assert(start.equipItem(spare));assert.equal(start.getEquippedArmor(EquipmentSlot.Light).quantity,1);assert.equal(start.carriedWeight,635);
console.log('PASS 432 base and 113 artifact weights, source factories, starting 63.5 lb and equipment conservation');
const p=new Player(1,1), torch=createOriginalLight(346),different=createOriginalLight(346);different.fuel=123;
assert(p.addItem(torch));assert(p.addItem(different));assert.equal(p.inventory.length,2);assert(p.equipItem(torch));const spare2=createOriginalLight(346);assert(p.addItem(spare2));assert(p.addItem(createOriginalLight(346)));assert.equal(spare2.quantity,2);torch.fuel=100;assert(refuelLight(p,spare2).ok);assert.equal(spare2.quantity,1);assert.equal(torch.fuel,2605);
const consumable=(name='Supply',q=1)=>Object.assign(new Item(name,ItemType.Consumable,{baseValue:10}),{quantity:q});
const pack=new Player(2,2),stack=consumable('Supply',98);assert(pack.addItem(stack));
for(let i=0;i<BACKPACK_CAPACITY-1;i++)assert(pack.addItem(consumable('Other '+i)));
assert.equal(pack.inventory.length,23);assert(pack.addItem(consumable()));assert.equal(stack.quantity,MAX_BACKPACK_STACK);assert(!pack.addItem(consumable()));assert(!pack.addItem(consumable('Different')));
const known=createOriginalLight(347);assert(!pack.addItem(known));const huge=consumable('Huge',100);assert(!pack.addItem(huge));
pack.gold=1000;const shop=new Shop('Test',[ItemType.Consumable,ItemType.Armor],[known,consumable()]);assert(!shop.buy(pack,known));assert.equal(pack.gold,1000);assert(shop.inventory.includes(known));assert(!shop.buy(pack,shop.inventory[1]));assert.equal(pack.gold,1000);
assert(pack.removeItem(stack));const offer=shop.inventory[1];assert(shop.buy(pack,offer));assert.equal(stack.quantity,99);assert.equal(pack.gold,990);assert(shop.sell(pack,stack));assert.equal(stack.quantity,98);assert.equal(shop.inventory.at(-1).quantity,1);
console.log('PASS capacity, 98+1 and 99+1 boundaries, distinct fuel, one-unit refuel, atomic purchase and resale');
const noRender={add(){},remove(){},clear(){},updateVisibility(){}};const ground=new GroundItemSystem(noRender);const incoming=createOriginalLight(347);ground.dropLoot(2,2,{gold:17,items:[incoming]});let gold=pack.gold;let found=ground.pickup(pack,1);assert(found.blocked);assert.equal(pack.gold,gold+17);assert.equal(ground.listItems()[0].loot.gold,0);assert.equal(ground.listItems()[0].loot.items[0],incoming);assert(ground.pickup(pack,1).blocked);assert.equal(pack.gold,gold+17);assert(pack.removeItem(pack.inventory.find(i=>i.name==='Other 0')));found=ground.pickup(pack,1);assert.equal(found.items[0],incoming);assert(!found.blocked);assert.equal(ground.listItems().length,0);
const weight=pack.carriedWeight;assert(ground.dropItem(pack,incoming));assert.equal(pack.carriedWeight,weight-incoming.weight);assert.equal(ground.pickup(pack,1),null);pack.x++;ground.pickup(pack,1);pack.x--;assert(ground.pickup(pack,1));assert.equal(pack.carriedWeight,weight);
const chests=new TreasureChestSystem(noRender),oldRandom=Math.random,oldGen=LootSystem.prototype.generateItem;const reward=createOriginalLight(346);try{Math.random=()=>0;LootSystem.prototype.generateItem=()=>reward;const loot=chests.open({x:2,y:2},pack,1);assert.equal(loot.items.length,0);assert.deepEqual(loot.overflow,[reward]);ground.dropLoot(2,2,{gold:0,items:loot.overflow});assert(ground.listItems()[0].loot.items.includes(reward));}finally{Math.random=oldRandom;LootSystem.prototype.generateItem=oldGen;}
const collect=new Player(3,3);ground.dropLoot(3,3,{gold:0,items:[consumable('Same'),consumable('Same')]});const both=ground.pickup(collect,1);assert.equal(collect.inventory[0].quantity,2);assert.equal(both.items.reduce((n,i)=>n+i.quantity,0),2);
console.log('PASS blocked ground pickups retain items, collect gold once, drop/re-pick weight and chest overflow preservation');
const swap=new Player(0,0),oldLight=createOriginalLight(347),torches=createOriginalLight(346);torches.quantity=2;assert(swap.addItem(oldLight));assert(swap.equipItem(oldLight));assert(swap.addItem(torches));for(let i=0;i<22;i++)assert(swap.addItem(consumable('Filler '+i)));const before=swap.carriedWeight;assert(!swap.equipItem(torches));assert(!swap.unequipItem(oldLight));assert.equal(torches.quantity,2);assert.equal(swap.carriedWeight,before);assert(swap.removeItem(swap.inventory.find(i=>i.name==='Filler 0')));assert(swap.equipItem(torches));assert.equal(torches.quantity,1);assert.equal(swap.getEquippedArmor(EquipmentSlot.Light).quantity,1);assert.equal(swap.carriedWeight,before);
const mystery=ARENA_ITEMS.find(a=>a.id==='original:43').create();mystery.equipmentKnown=false;const p2=new Player(0,0);assert(p2.addItem(mystery));const other=ARENA_ITEMS.find(a=>a.id==='original:43').create();other.equipmentKnown=false;assert(p2.addItem(other));assert.equal(p2.inventory.length,2);
const known1=ARENA_ITEMS.find(a=>a.id==='original:43').create(),known2=ARENA_ITEMS.find(a=>a.id==='original:43').create();assert(p2.addItem(known1));assert.equal(p2.addItem(known2),known1);assert.equal(known1.quantity,2);assert(p2.equipItem(known1));assert.equal(p2.equippedWeapon.quantity,1);assert.equal(known1.quantity,1);assert(p2.unequipItem(p2.equippedWeapon));assert.equal(known1.quantity,2);
console.log('PASS atomic full-pack equipment swaps, splitting and merging known gear, no mystery stacking');
const rt=createRuntime(42,{startInTown:true});try{const g=rt.game,p=g.player;assert.equal(p.carriedWeight,635);const profile=JSON.parse(JSON.stringify(g.exportArenaPlayer()));const before=JSON.stringify(profile);const bad=JSON.parse(before);bad.inventory[0].quantity=100;assert.throws(()=>g.importArenaPlayer(bad)); // import only allowed in Arena; exercise parser below instead
const knowledge=g.itemIdentification;applyArenaProfile(p,knowledge,profile);assert.equal(p.carriedWeight,635);assert.equal(p.inventory.find(i=>i.originalKindId===346).quantity,4);assert.throws(()=>applyArenaProfile(p,knowledge,bad));assert.equal(p.carriedWeight,635);const bad2=JSON.parse(before);bad2.armour[0].quantity=2;assert.throws(()=>applyArenaProfile(p,knowledge,bad2));assert.equal(p.carriedWeight,635);const bad3=JSON.parse(before);while(bad3.inventory.length<=23)bad3.inventory.push({...bad3.inventory[0]});assert.throws(()=>applyArenaProfile(p,knowledge,bad3));assert.equal(p.carriedWeight,635);assert.equal(rt.progressionObservation().carriedWeightTenthsLb,635);}finally{rt.dispose();}
console.log('PASS profile stack round trip, atomic invalid import rejection, and real runtime weight telemetry');
