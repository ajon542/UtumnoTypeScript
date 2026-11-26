'use strict';
if(require.main===module)require('./validation/console-status.cjs').installValidationConsole(__filename);
const assert=require('node:assert/strict');
const {modules,createRuntime}=require('./survival/headless-runtime.cjs');
const {createProgressionPolicy,selectPurchase,selectSale,resupplyReason,selectDiscard,STRATEGIES}=require('./survival/progression-policy.cjs');
const {parse,simulate,summarize}=require('./simulate-progression.cjs');
const E=modules.ConsumableEffect,T=modules.ItemType,S=modules.EquipmentSlot;
const item=(index,name,effect,quantity=1,price=21)=>({index,name,effect,quantity,price,type:T.Consumable,known:true,weightTenthsLb:4});
const heal=item(0,'Potion of Cure Light Wounds',E.CureLight,2),escape=item(1,'Scroll of Phase Door',E.PhaseDoor),recall=item(2,'Scroll of Word of Recall',E.WordOfRecall,1,215);
const safe={depth:3,seed:1,x:2,y:1,tiles:['######','#....#','######'],monsters:[],chests:[],loot:[],stairs:[{x:4,y:1,direction:'down'}],frames:0,hp:50,maxHp:50,dead:false,ready:true,paralyzed:false,inventory:[heal,escape],buffs:{},gold:500,encumbrance:{firstPenaltyWeight:1380,penalty:0},carriedWeightTenthsLb:635,backpackSlots:2,equipment:{weapon:{averageDamage:6,blowsPerRound:1},armour:{}},light:{name:'Torch',fuel:2500},townShops:[]};
assert.equal(parse([]).strategy,'balanced');assert.throws(()=>parse(['--strategy','invalid']));
assert.equal(selectPurchase([heal,escape],{...safe,inventory:[{...heal,quantity:1}],gold:21},'balanced').effect,E.PhaseDoor);
assert.equal(selectPurchase([heal,escape],safe,'balanced').effect,E.PhaseDoor);
assert.equal(selectPurchase([recall],{...safe,inventory:[{...heal,quantity:3},{...escape,quantity:2}]},'balanced',3).effect,E.WordOfRecall);
assert.equal(selectPurchase([recall],{...safe,gold:250},'balanced',3),undefined);
assert.equal(selectPurchase([recall],safe,'balanced',2),undefined);
const torch={index:3,slot:S.Light,type:T.Armor,name:'Torch',known:true,quantity:4,fuel:2500,price:2};
const lantern={name:'Brass Lantern',fuel:4000};
assert.equal(selectSale([torch],{...safe,light:lantern,inventory:[torch]},'balanced').name,'Torch');
assert.equal(selectSale([torch],{...safe,light:lantern,inventory:[{...torch,quantity:2}]},'balanced'),undefined);
assert.equal(resupplyReason({...safe,inventory:[heal,escape,{...torch,known:false,name:'Armour {excellent}',slot:S.Chest}]},'balanced'),null);
const heavy={index:3,type:T.Armor,slot:S.Chest,name:'Robe {average}',known:false,quantity:1,weightTenthsLb:20};
const burdened={...safe,inventory:[heavy,heal,escape],carriedWeightTenthsLb:1400,encumbrance:{firstPenaltyWeight:1380,penalty:1}};
assert.equal(selectDiscard(burdened,new Set(),'balanced').index,3);assert.equal(selectDiscard(burdened,new Set(),'aggressive'),undefined);
console.log('PASS strategy parsing, healing/escape priority, recall budget and depth gates, spare torch reserve, identification and weight policy');
const mice={...safe,monsters:[{x:1,y:1,name:'giant white mouse',hp:2,maxHp:2}]};
const decide=createProgressionPolicy({strategy:'balanced',shopping:false});
for(let n=1;n<STRATEGIES.balanced.mouseLimit;n++)assert.equal(decide({...mice,frames:n*20}).reason,'attack');
const disengage=decide({...mice,frames:400});assert.equal(disengage.reason,'disengage mice: stairs');assert.equal(disengage.code,'Numpad6');
assert.equal(decide({...mice,frames:420,monsters:[{x:1,y:1,name:'hill orc',hp:2,maxHp:2}]}).reason,'attack');
assert.notEqual(decide({...mice,frames:440,seed:2}).reason,'disengage mice: stairs');
const townPolicy=createProgressionPolicy({strategy:'balanced'});townPolicy(safe);
const town={...safe,depth:0,seed:null,inventory:[heal,escape,recall]};
assert.equal(townPolicy(town).reason,'recall to deepest floor');assert.equal(townPolicy({...town,recallPending:true}).reason,'wait for town recall');
const returnPolicy=createProgressionPolicy({strategy:'balanced'});let action;for(let n=0;n<40;n++)action=returnPolicy({...safe,frames:18000+n,inventory:[escape,recall]});
assert.equal(action.reason,'resupply recall: healing depleted');assert.equal(returnPolicy({...safe,frames:18100,recallPending:true,inventory:[escape]}).reason,'wait for recall');
console.log('PASS mouse disengagement, non-mouse threat handling, floor reset, two-way recall policy and no recall cancellation');
// Real runtime: exercise existing recall in both directions with fixture-only item grants.
const r=createRuntime(42,{depth:3});try{
    const grant=()=>{const def=modules.ORIGINAL_CONSUMABLES?.find?.(i=>i.effect===E.WordOfRecall);const kind=def??Array.from({length:500},(_,i)=>modules.originalConsumableKind(i)).find(i=>i?.effect===E.WordOfRecall);assert(kind);const scroll=modules.createOriginalConsumable(kind);r.game.player.addItem(scroll);return r.game.player.inventory.indexOf(scroll);};
    // fixture grants do not enter the bot policy or production gameplay.
    r.useInventoryItem(grant());assert(r.progressionObservation().recallPending);
    for(let n=0;n<800&&r.game.depth!==0;n++)r.tick(1);assert.equal(r.game.depth,0);
    while(!r.progressionObservation().ready)r.tick(1);
    r.useInventoryItem(grant());assert(r.progressionObservation().recallPending);
    for(let n=0;n<800&&r.game.depth===0;n++)r.tick(1);assert.equal(r.game.depth,3);
}finally{r.dispose();}
console.log('PASS real keyboard-triggered recall in both directions');
const sum=m=>Object.values(m).reduce((a,b)=>a+b,0);
const options=parse(['--runs','1','--max-frames','12000','--max-depth','4','--seed','12345']);
for(const strategy of ['balanced','conservative','aggressive','legacy']){
    const result=simulate(12345,{...options,strategy});assert(result.maxDepth>=1);assert(result.depths.find(d=>d.depth===1).defense>=22);assert.equal(sum(result.metrics.killsBySpecies),result.metrics.kills);assert.equal(sum(result.metrics.killsByDepth),result.metrics.kills);assert.equal(sum(result.metrics.killsBySpeciesAndDepth),result.metrics.kills);assert.equal(sum(result.metrics.phaseFrames),result.frames);assert.equal(sum(summarize([result]).killsBySpecies),result.metrics.kills);assert.equal(result.initial.gold+result.metrics.goldCollected+result.metrics.goldFromSales-result.metrics.goldSpent-result.metrics.goldLost,result.final.gold);assert(result.metrics.peakBackpackSlots<=23);
    if(strategy==='balanced')assert.deepEqual(result,simulate(12345,{...options,strategy}));
}
console.log('PASS four real-runtime strategies, deterministic balanced replay, kill/phase reconciliation and economy/capacity invariants');
