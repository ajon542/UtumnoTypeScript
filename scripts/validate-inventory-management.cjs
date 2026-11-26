'use strict';
if(require.main===module) require('./validation/console-status.cjs').installValidationConsole(__filename);
const assert=require('node:assert/strict');
const {createRuntime}=require('./survival/headless-runtime.cjs');
const {Player}=require('../src/entities/Player.ts');
const {Item,ItemType}=require('../src/items/Item.ts');
const {GroundItemSystem}=require('../src/systems/GroundItemSystem.ts');
const {createOriginalLight}=require('../src/data/OriginalLight.ts');
const {EquipmentSlot}=require('../src/items/EquipmentSlot.ts');
const render={add(){},remove(){},clear(){},updateVisibility(){}};
const filler=n=>new Item(`Filler ${n}`,ItemType.Consumable,{baseValue:1});
const p=new Player(1,1), ground=new GroundItemSystem(render), torch=createOriginalLight(346);
torch.quantity=4; assert(p.addItem(torch));
for(const invalid of [0,-1,5,1.5,NaN,Infinity]) assert(!ground.dropItem(p,torch,invalid));
assert.equal(torch.quantity,4); assert.equal(ground.listItems().length,0);
assert(ground.dropItem(p,torch,2)); assert.equal(torch.quantity,2);assert.equal(p.carriedWeight,60);
const dropped=ground.listItems()[0].loot.items[0]; assert.equal(dropped.quantity,2);assert.equal(dropped.fuel,2500);assert.notEqual(dropped,torch);
ground.dropLoot(1,1,{gold:10,items:[filler(0)]});let got=ground.pickup(p,1);assert.equal(got.gold,10);assert.equal(got.items.length,1);assert.equal(ground.listItems().length,1);assert.equal(ground.pickup(p,1),null);
p.x++;ground.pickup(p,1);p.x--;assert(ground.pickup(p,1));assert.equal(torch.quantity,4);assert.equal(p.carriedWeight,120);
assert(ground.dropItem(p,torch,4));assert(!p.inventory.includes(torch));assert.equal(ground.listItems()[0].loot.items[0],torch);assert.equal(ground.listItems()[0].loot.items[0].quantity,4);
ground.clear();assert.equal(ground.listItems().length,0);
console.log('PASS invalid quantities, partial/full stack drops, metadata, weight, unrelated gold/loot and re-pickup after leaving');
const pack=new Player(3,3); const spare=createOriginalLight(346), old=createOriginalLight(347); spare.quantity=2;
assert(pack.addItem(old));assert(pack.equipItem(old));assert(pack.addItem(spare));for(let i=0;i<22;i++)assert(pack.addItem(filler(i)));
const sink=i=>ground.dropDiscarded(pack.x,pack.y,i);const initialWeight=pack.carriedWeight;
assert(!pack.equipItem(spare));assert(pack.equipItem(spare,sink));assert.equal(pack.inventory.length,23);assert.equal(spare.quantity,1);assert.equal(pack.getEquippedArmor(EquipmentSlot.Light).quantity,1);assert.equal(pack.carriedWeight,initialWeight-old.weight);assert.equal(ground.listItems()[0].loot.items[0],old);
// Equipped torch merges into its matching remaining stack despite full pack.
assert(pack.unequipItem(pack.getEquippedArmor(EquipmentSlot.Light),sink));assert.equal(spare.quantity,2);assert.equal(ground.listItems().length,1);
// Cursed equipped items may not be removed, even with a floor sink.
assert(pack.equipItem(spare,sink));const worn=pack.getEquippedArmor(EquipmentSlot.Light);worn.cursed=true;assert(!pack.unequipItem(worn,sink));assert.equal(ground.listItems().length,1);worn.cursed=false;worn.fuel=123;
assert(pack.unequipItem(worn,sink));assert.equal(ground.listItems()[1].loot.items[0],worn);assert.equal(pack.inventory.length,23);assert.equal(ground.pickup(pack,1),null);
pack.x++;ground.pickup(pack,1);pack.x--;assert(ground.pickup(pack,1).blocked);assert(pack.removeItem(pack.inventory.find(i=>i.name==='Filler 0')));assert(ground.pickup(pack,1).blocked);assert.equal(ground.listItems().length,1);assert(pack.removeItem(pack.inventory.find(i=>i.name==='Filler 1')));assert(ground.pickup(pack,1));assert.equal(ground.listItems().length,0);assert.equal(pack.carriedWeight,initialWeight);
console.log('PASS full-pack swap, merge on unequip, cursed equipment refusal, overflow protection and eventual recovery');
const rt=createRuntime(42,{startInTown:true});try{
 const g=rt.game, p=g.player, h=g.hud;
 const torches=p.inventory.find(i=>i.originalKindId===346), initial=p.carriedWeight;
 const labels=()=>h.inventoryWindow.children.map(n=>n.text).filter(Boolean);
 const slot=()=>String(p.inventory.indexOf(torches)%9+1);
 rt.tap('i');rt.tap('d');rt.tap(slot());assert(labels().includes('Drop 1 of 4'));rt.tap('+');assert(labels().includes('Drop 2 of 4'));assert(labels().includes('Weight removed: 6.0 lbs'));rt.tap('Escape');assert.equal(torches.quantity,4);assert(h.isInventoryOpen);
 rt.tap('d');rt.tap(slot());rt.tap('ArrowRight');rt.tick(120);assert.equal(torches.quantity,4);assert(labels().includes('Drop 2 of 4'));rt.tap('Enter');assert.equal(torches.quantity,2);assert.equal(p.carriedWeight,initial-60);assert(h.isInventoryOpen);assert(!h.dropSelection);
 h.onRequestDrop(torches);rt.tap('a');assert(labels().includes('Drop 2 of 2'));rt.tap('1');assert(labels().includes('Drop 1 of 2'));rt.tap('a');rt.tap('Enter');assert(!p.inventory.includes(torches));assert.equal(p.carriedWeight,initial-120);assert.equal(g.groundItemSystem.listItems().filter(i=>i.loot.items.some(x=>x.originalKindId===346)).length,2);
 rt.tap('Escape');assert(!h.isInventoryOpen);assert.equal(g.groundItemSystem.pickup(p,0),null);
 // Full backpack removal through the real equipped item callback.
 const shield=p.inventory.find(i=>i.equipmentSlot===EquipmentSlot.OffHand);assert(p.equipItem(shield));
 while(p.inventory.length<23)assert(p.addItem(filler(p.inventory.length+100)));
 rt.tap('i');h.onEquipmentUnequip(EquipmentSlot.OffHand);assert(!p.getEquippedArmor(EquipmentSlot.OffHand));assert.equal(p.inventory.length,23);assert(g.groundItemSystem.listItems().some(i=>i.loot.items.includes(shield)));assert.equal(g.groundItemSystem.pickup(p,0),null);rt.tap('Escape');
 console.log('PASS real Game keyboard and mouse callback drop selector, cancel, all/one, paused confirmation and full-pack equipped overflow');
}finally{rt.dispose();}
