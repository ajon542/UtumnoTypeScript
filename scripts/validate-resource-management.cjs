'use strict';
if(require.main===module)require('./validation/console-status.cjs').installValidationConsole(__filename);
const assert=require('node:assert/strict');
const {createRuntime,modules}=require('./survival/headless-runtime.cjs');
const {selectDiscard,resupplyReason,selectSale,selectPurchase,createProgressionPolicy}=require('./survival/progression-policy.cjs');
const {simulate,parse}=require('./simulate-progression.cjs');
const E=modules.ConsumableEffect,T=modules.ItemType,S=modules.EquipmentSlot;
const item=(index,name,type,weightTenthsLb,extra={})=>({index,name,type,weightTenthsLb,quantity:1,known:true,...extra});
const heavy=item(0,'Robe {average}',T.Armor,220,{known:false,slot:S.Chest});
const special=item(1,'Heavy armour {excellent}',T.Armor,420,{known:false,slot:S.Chest});
const heal=item(2,'Potion of Cure Light Wounds',T.Consumable,4,{effect:E.CureLight,quantity:2});
const escape=item(3,'Scroll of Phase Door',T.Consumable,5,{effect:E.PhaseDoor});
const unknown=item(4,'Red Potion',T.Consumable,4,{known:false});
const base={inventory:[heavy,special,heal,escape,unknown],carriedWeightTenthsLb:1600,backpackSlots:5,encumbrance:{firstPenaltyWeight:1380,penalty:1},gold:80,light:{name:'Torch',fuel:1500},equipment:{weapon:{averageDamage:6,blowsPerRound:1},armour:{chest:{defense:14}}}};
assert.deepEqual(selectDiscard(base),{kind:'drop',index:0,quantity:1,reason:'shed weight'});
assert.equal(selectDiscard({...base,carriedWeightTenthsLb:1200}),undefined);
assert.equal(selectDiscard({...base,inventory:[special,heal,escape,unknown]}),undefined);
assert.equal(selectDiscard(base,new Set([heavy.name])),undefined);
assert.equal(selectDiscard({...base,carriedWeightTenthsLb:1200,backpackSlots:23}).reason,'free backpack slot');
assert.equal(resupplyReason({...base,inventory:[escape]}),'healing depleted');
assert.equal(resupplyReason({...base,inventory:[heal]}),'escape depleted');
assert.equal(resupplyReason({...base,gold:0}),null);
assert.equal(selectSale([{...heavy,price:5},{...special,price:500},{...heal,price:21}],base).name,heavy.name);
assert.equal(selectPurchase([{...heal,price:21},{...escape,price:21}],{...base,inventory:[]}).effect,E.CureLight);
console.log('PASS weight and slot pressure, visible pseudo-ID, essential supplies, discard memory, resale and purchase priorities');
// A remembered dropped pile is not a high-priority exploration target.
const {createBasicPolicy}=require('./survival/basic-policy.cjs');
const obs={depth:1,seed:1,x:1,y:1,tiles:['#####','#...#','#####'],monsters:[],chests:[],loot:[{x:0+2,y:1}],frames:0,avoidLoot:['2,1']};
assert.equal(createBasicPolicy()(obs).reason,'explore');
// Planned return persists as the dungeon is regenerated while ascending.
const decide=createProgressionPolicy({floorDecisions:120});
const safe={...base,depth:3,seed:1,x:1,y:1,tiles:['#####','#...#','#####'],monsters:[],chests:[],loot:[],stairs:[{x:2,y:1,direction:'up'}],frames:10000,dead:false,paralyzed:false,hp:20,maxHp:20,inventory:[escape],buffs:{},gold:80,encumbrance:{firstPenaltyWeight:1380,penalty:0},carriedWeightTenthsLb:600};
let decision;for(let n=0;n<40;n++)decision=decide({...safe,frames:10000+n});
assert.equal(decision.reason,'return to town: healing depleted');
assert.equal(decide({...safe,depth:2,seed:2,frames:10100,stairs:[{x:1,y:1,direction:'up'}]}).reason,'return to town: healing depleted');
console.log('PASS discarded loot deprioritization and latched resupply intent across regenerated floors');
// Test-only fixture, actual keyboard-based drop through the real HUD.
const r=createRuntime(42,{startInTown:true});try{
    const o=r.progressionObservation(),torch=o.inventory.find(i=>i.slot===S.Light&&i.quantity===4);assert(torch);
    assert.throws(()=>r.dropInventoryItem(torch.index,0));
    assert.deepEqual(r.dropInventoryItem(torch.index,2),{success:true,weightRemoved:60});
    const after=r.progressionObservation();assert.equal(after.carriedWeightTenthsLb,o.carriedWeightTenthsLb-60);assert.equal(after.inventory.find(i=>i.name===torch.name).quantity,2);assert.equal(after.backpackSlots,o.backpackSlots);assert(!after.inventoryOpen);
    assert.deepEqual(r.dropInventoryItem(after.inventory.find(i=>i.name===torch.name).index,2),{success:true,weightRemoved:60});
    assert.equal(r.progressionObservation().backpackSlots,o.backpackSlots-1);assert(!r.progressionObservation().inventoryOpen);
    assert.equal(r.game.groundItemSystem.listItems().reduce((n,p)=>n+p.loot.items.reduce((s,i)=>s+i.quantity,0),0),4);
}finally{r.dispose();}
console.log('PASS real keyboard drop quantity, weight conservation, capacity and menu closure');
const opts=parse(['--strategy','legacy','--runs','1','--max-frames','18000','--max-depth','4','--seed','12345']);
const result=simulate(12345,opts),again=simulate(12345,opts);
assert.deepEqual(result,again);assert(result.maxDepth>=1);assert.equal(result.metrics.failedDrops,0);assert(result.metrics.peakWeightTenthsLb>=result.final.carriedWeightTenthsLb);assert(result.metrics.peakBackpackSlots<=23);assert(result.metrics.encumberedFrames<=result.frames);assert.equal(result.metrics.drops,result.discards.filter(i=>i.success).length);assert.equal(result.metrics.townReturns,result.townReturns.length);assert.equal(result.initial.gold+result.metrics.goldCollected+result.metrics.goldFromSales-result.metrics.goldSpent-result.metrics.goldLost,result.final.gold);
console.log('PASS deterministic simulation, bounded capacity, encumbrance telemetry, drop/return counters and gold ledger');
