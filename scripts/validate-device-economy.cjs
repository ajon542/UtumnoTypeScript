'use strict';
if(require.main===module)require('./validation/console-status.cjs').installValidationConsole(__filename);
const assert=require('node:assert/strict');
const {createRuntime,modules}=require('./survival/headless-runtime.cjs');
const {Player}=require('../src/entities/Player.ts');
const {ItemType}=require('../src/items/Item.ts');
const {originalDeviceKind,ORIGINAL_DEVICE_KINDS}=require('../src/data/OriginalDeviceData.ts');
const {isOriginalDeviceUsable}=require('../src/data/OriginalDeviceCapabilities.ts');
const {createOriginalDevice,deviceDescription}=require('../src/data/OriginalDevices.ts');
const {selectOriginalObjectKind}=require('../src/data/OriginalObjectAllocation.ts');
const {LootSystem}=require('../src/systems/LootSystem.ts');
const {ItemIdentification}=require('../src/systems/ItemIdentification.ts');
const {originalDeviceValue,originalDeviceRecharge}=require('../src/systems/OriginalDeviceRules.ts');
const {originalApparentTradeValue,originalKnownTradeValue}=require('../src/shops/ShopTradePricing.ts');
const {createShopKind,pileSize,generateShopInventory,SHOP_DEFINITIONS,createTownShops}=require('../src/shops/ShopConfig.ts');
const {TownShopType}=require('../src/dungeon/TownGenerator.ts');
const {ORIGINAL_SHOP_TICKETS}=require('../src/shops/OriginalShopRules.ts');
const {canStack,validPackStack}=require('../src/items/BackpackRules.ts');
const hi=()=>.99999,lo=()=>0;
const rngFor=seed=>()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
const supported=ORIGINAL_DEVICE_KINDS.filter(k=>isOriginalDeviceUsable(k.id));assert.equal(supported.length,52);
const loot=new LootSystem(),sample=rngFor(9846),seen=new Set();let blocked=0;
for(let i=0;i<35000;i++){
 const seed=Math.floor(sample()*4294967296),selected=selectOriginalObjectKind(100,rngFor(seed));
 if(!originalDeviceKind(selected?.id))continue;
 const rng=rngFor(seed);let first=true;const item=loot.generateOriginalAllocatedItem(100,()=>first?(first=false,.5):rng());
 if(!isOriginalDeviceUsable(selected.id)){assert.equal(item,null);blocked++;continue;}
 const kind=originalDeviceKind(selected.id);assert.equal(item.originalKindId,selected.id);assert.equal(item.type,ItemType.Device);assert.equal(item.quantity,1);assert(!item.equipmentKnown);assert.equal(item.weight,kind.weight);
 if(kind.category==='rod')assert.equal(item.devicePval,0);else assert(item.devicePval>=3&&item.devicePval<=3+Math.floor(60/(kind.level+2)));
 seen.add(selected.id);
}
assert(blocked>0);assert.deepEqual([...seen].sort((a,b)=>a-b),supported.map(k=>k.id).sort((a,b)=>a-b));
console.log('PASS all 52 supported devices in original natural allocation; unsupported rolls remain null, original charges and weight');
const def=SHOP_DEFINITIONS.find(d=>d.type===TownShopType.Alchemist),tickets=[277,278,279,282,290,292,306,328,300,316,301,302,313,318,303,326];assert.deepEqual(ORIGINAL_SHOP_TICKETS[def.type].slice(-16),tickets);
const rng=rngFor(17),stockSeen=new Set();for(let i=0;i<80;i++)for(const item of generateShopInventory(def,rng))if(item.type===ItemType.Device){assert(tickets.includes(item.originalKindId));assert(isOriginalDeviceUsable(item.originalKindId));assert(item.equipmentKnown);stockSeen.add(item.originalKindId);}
assert.deepEqual([...stockSeen].sort((a,b)=>a-b),tickets.filter(isOriginalDeviceUsable).sort((a,b)=>a-b));
for(const kind of ORIGINAL_DEVICE_KINDS){const item=createShopKind(kind.id,hi);if(!isOriginalDeviceUsable(kind.id)||kind.value===0)assert.equal(item,null);else{assert(item.equipmentKnown);assert.equal(pileSize(item,hi),1);assert.equal(originalKnownTradeValue(item),originalDeviceValue(kind,item.devicePval));}}
const shops=createTownShops(rng),shop=shops.get(TownShopType.Alchemist),player=new Player(0,0),knowledge=new ItemIdentification(rng);player.gold=100000;
for(const [id,guess] of [[282,50],[312,70],[351,90]]){const item=createOriginalDevice(id,hi);assert(shop.accepts(item));for(const [type,s] of shops)if(type!==TownShopType.Alchemist)assert(!s.accepts(item));assert.equal(originalApparentTradeValue(item,knowledge),guess);knowledge.discoverDevice(item);assert.equal(originalApparentTradeValue(item,knowledge),originalDeviceKind(id).value);knowledge.identify(item);assert.equal(originalApparentTradeValue(item,knowledge),item.value);}
const wand=createOriginalDevice(282,hi,true);wand.quantity=2;shop.inventory.unshift(wand);let cash=player.gold;const price=shop.buyPrice(wand);assert(shop.buy(player,wand));assert.equal(player.gold,cash-price);assert.equal(wand.quantity,1);const purchased=player.inventory.find(i=>i.originalKindId===282);assert.equal(purchased.quantity,1);assert.equal(purchased.devicePval,wand.devicePval);const offer=shop.sellPrice(purchased,knowledge);assert(shop.sell(player,purchased,knowledge));assert.equal(player.gold,cash-price+offer);assert(offer<=price);
const bad=createOriginalDevice(275,hi);assert(player.addItem(bad));assert(shop.sellPrice(bad,knowledge)>0);assert(shop.sell(player,bad,knowledge));assert(!shop.inventory.some(i=>i.originalKindId===275));assert(knowledge.isDeviceAware(bad));assert.equal(shop.sellPrice(bad,knowledge),0);assert(!shop.accepts(createOriginalDevice(269,hi)));
console.log('PASS source device shop tickets, singleton creation, category and charge-dependent price, unknown sale, worthless discard, unit conservation');
const r=createRuntime(42),arena=new modules.ArenaSession(r.game,r.app);
try{
 arena.enter(1,12345);const g=arena.currentGame,p=g.player,clock=g.playerActionClock,k=g.itemIdentification;
 const grant=(id,q=1,known=true)=>{g.giveArenaItem(`original:${id}`,q,false,{toHit:0,toDamage:0,toAC:0,known,cursed:false});return p.inventory.find(i=>i.originalKindId===id);};
 const select=item=>{assert(g.hud.isInventoryOpen);const index=p.inventory.indexOf(item);assert(index>=0);while(g.hud.inventoryPage<Math.floor(index/9))r.tap(']');while(g.hud.inventoryPage>Math.floor(index/9))r.tap('[');r.tap(String(index%9+1));};
 const use=item=>{if(!g.hud.isInventoryOpen)r.tap('i');select(item);};
 const ready=()=>{if(g.hud.isInventoryOpen)r.tap('Escape');r.tick(Math.ceil(clock.waitMs/(1000/60))+2);assert(clock.isReady);};
 g.arenaRandom=hi;const scroll=grant(206,4),wand=grant(282,3);wand.devicePval=0;const rod=grant(351,2),filler=grant(237);
 use(scroll);assert(g.pendingIdentificationScroll===scroll);assert(clock.isReady);select(filler);assert(g.pendingIdentificationScroll===scroll);assert.equal(scroll.quantity,4);r.tap('Escape');assert(!g.pendingIdentificationScroll);assert.equal(scroll.quantity,4);assert(clock.isReady);
 const initialWeight=p.carriedWeight,scrollWeight=scroll.weight;use(scroll);r.tick(30);assert(clock.isReady);const expected=originalDeviceRecharge(originalDeviceKind(282),0,60,hi);select(wand);assert.equal(wand.devicePval,expected.pval);assert.equal(wand.quantity,3);assert(!wand.equipmentKnown);assert(k.isDeviceAware(wand));assert.equal(deviceDescription(wand),'Charges unknown');assert(validPackStack(wand));assert(!canStack(wand,createOriginalDevice(282,hi)));assert.equal(p.carriedWeight,initialWeight-scrollWeight);assert.equal(scroll.quantity,3);assert.equal(clock.waitMs,300);const profile=JSON.parse(JSON.stringify(g.exportArenaPlayer()));g.importArenaPlayer(profile);assert.deepEqual(JSON.parse(JSON.stringify(g.exportArenaPlayer())),profile);ready();
 const s=p.inventory.find(i=>i.originalKindId===206),w=p.inventory.find(i=>i.originalKindId===282),d=p.inventory.find(i=>i.originalKindId===351);g.arenaRandom=lo;use(s);select(w);assert(!p.inventory.includes(w));assert.equal(s.quantity,2);assert.equal(clock.waitMs,300);ready();
 d.devicePval=40;g.arenaRandom=lo;use(s);select(d);assert.equal(d.devicePval,280);assert.equal(d.quantity,2);assert.equal(s.quantity,1);assert.equal(clock.waitMs,300);ready();
 g.arenaRandom=hi;use(s);select(d);assert.equal(d.devicePval,0);assert.equal(d.quantity,2);assert(!p.inventory.includes(s));assert.equal(clock.waitMs,300);
 console.log('PASS live recharge scroll input, invalid target/cancel, power 60, unknown stack roundtrip, complete wand destruction, rod backfire and recovery');
}finally{arena.exit();r.dispose();}
