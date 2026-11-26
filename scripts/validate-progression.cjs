'use strict';
if(require.main===module)require('./validation/console-status.cjs').installValidationConsole(__filename);
const assert=require('node:assert/strict');
const {createRuntime,modules}=require('./survival/headless-runtime.cjs');
const {route,selectSale}=require('./survival/progression-policy.cjs');
const {simulate,parse,summarize}=require('./simulate-progression.cjs');
assert.throws(()=>parse(['--runs','0']));assert.throws(()=>parse(['--seed','-1']));assert.throws(()=>parse(['--cheat','1']));
assert.equal(route({x:0,y:0,depth:1,tiles:['.?.'],monsters:[],chests:[]},[{x:2,y:0}]),null);
assert.equal(route({x:0,y:0,depth:1,tiles:['...'],monsters:[{x:1,y:0}],chests:[]},[{x:2,y:0}]),null);
console.log('PASS invalid options and known-terrain-only navigation');
const r=createRuntime(42,{startInTown:true});
try{
    // Navigate through real keyboard input, not a teleport.
    let o=r.progressionObservation(),target=o.townShops.find(s=>s.name==='Alchemist');
    for(let n=0;n<100&&(o.x!==target.x||o.y!==target.y);n++){
        if(o.ready){const a=route(o,[target]);assert.equal(a.kind,'move');r.tap(a.code.slice(-1),a.code);}
        r.tick(24);o=r.progressionObservation();
    }
    assert.equal(o.x,target.x);assert.equal(o.y,target.y);
    while(!r.progressionObservation().ready)r.tick(6);
    r.tap('e');assert(r.progressionObservation().shopOpen);
    const offers=r.shopOffers('buy'),offer=offers.find(i=>i.price>0&&i.price<=o.gold&&i.type===modules.ItemType.Consumable);
    assert(offer);const buy=r.trade('buy',offer.index);assert.equal(buy.goldDelta,-offer.price);
    const sell=r.shopOffers('sell').find(i=>i.name===offer.name&&i.price>0);assert(sell);
    const sale=r.trade('sell',sell.index);assert.equal(sale.goldDelta,sell.price);assert(sale.goldDelta<=offer.price);
    assert.equal(r.progressionObservation().gold,o.gold-offer.price+sell.price);
    // Test-only fixture; bot never receives hidden item IDs or effects.
    const {createOriginalConsumable,originalConsumableKind}=require('../src/data/OriginalConsumables.ts');
    const unknown=createOriginalConsumable(originalConsumableKind(248));r.game.player.addItem(unknown);
    const mystery=r.shopOffers('sell').find(i=>!i.known);assert(mystery);assert(!Object.hasOwn(mystery,'effect'));assert(!Object.hasOwn(mystery,'averageDamage'));
    assert.equal(selectSale([mystery],r.progressionObservation()),undefined);
    r.tap('Escape');assert(!r.progressionObservation().shopOpen);
    console.log('PASS actual town movement, shop menu, buy and resale quotes, gold deltas and hidden mystery masking');
}finally{r.dispose();}
const options=parse(['--strategy','legacy','--runs','1','--max-frames','12000','--max-depth','3','--floor-decisions','60','--seed','45']);
// Seed 45 exercises gold pickup after ranged allocation/stock consumes additional RNG.
const first=simulate(45,options),second=simulate(45,options);
assert.deepEqual(first,second);assert(first.maxDepth>=2);assert(first.metrics.purchases>0);assert(first.metrics.goldCollected>0);assert(first.metrics.consumablesUsed>0);assert(first.metrics.equipmentChanges>0);assert(first.depths.some(d=>d.depth===0));assert(first.depths.some(d=>d.depth===1));
assert.equal(first.initial.gold+first.metrics.goldCollected+first.metrics.goldFromSales-first.metrics.goldSpent-first.metrics.goldLost,first.final.gold);
assert.equal(summarize([first]).depthReach[2],1);
const noShop=simulate(45,{...options,shopping:0,'max-frames':3600});assert.equal(noShop.metrics.purchases,0);assert.equal(noShop.shopVisits,0);assert(noShop.maxDepth>=1);
console.log('PASS deterministic multi-floor replay, equipment upgrades, purchases, consumables, gold reconciliation, no-shopping control and depth aggregates');
