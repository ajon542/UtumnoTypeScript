'use strict';
if(require.main===module)require('./validation/console-status.cjs').installValidationConsole(__filename);
const assert=require('node:assert/strict');
const {createRuntime,modules}=require('./survival/headless-runtime.cjs');
const {Shop}=require('../src/shops/Shop.ts');
const {ShopSystem}=require('../src/systems/ShopSystem.ts');
const {SHOP_DEFINITIONS,generateShopInventory,maintainShopInventory,createTownShops,createShopKind}=require('../src/shops/ShopConfig.ts');
const {ORIGINAL_SHOP_OWNERS,ORIGINAL_SHOP_TICKETS,originalShopPrice,STORE_MAINTENANCE_MS}=require('../src/shops/OriginalShopRules.ts');
const {originalKnownTradeValue,originalApparentTradeValue}=require('../src/shops/ShopTradePricing.ts');
const {shopListings}=require('../src/shops/ShopListings.ts');
const {TownShopType}=require('../src/dungeon/TownGenerator.ts');
const {Player}=require('../src/entities/Player.ts');
const {ItemIdentification}=require('../src/systems/ItemIdentification.ts');
const {createOriginalArtifact}=require('../src/data/OriginalArtifacts.ts');
const {ORIGINAL_ARTIFACT_BY_ID}=require('../src/data/OriginalArtifactCatalog.ts');
const {createOriginalConsumable,originalConsumableKind}=require('../src/data/OriginalConsumables.ts');
const {createMysteryOriginalWeapon,ORIGINAL_WEAPON_KINDS,createOriginalEgoExample}=require('../src/data/OriginalEquipment.ts');
const {ItemType}=modules;
const owner=ORIGINAL_SHOP_OWNERS[TownShopType.Weaponsmith][0];
assert.equal(originalShopPrice(100,owner,10,false),137);
assert.equal(originalShopPrice(100,owner,10,true),63);
assert.equal(originalShopPrice(100,owner,18,false),125);
assert.equal(originalShopPrice(100,owner,18,true),75);
assert.equal(originalShopPrice(0,owner,10,true),0);
assert.equal(originalShopPrice(1,owner,10,true),1);
assert.equal(originalShopPrice(10000,ORIGINAL_SHOP_OWNERS[TownShopType.GeneralStore][0],10,true),200);
const chain=createShopKind(109,()=>.99,true);assert.equal(originalKnownTradeValue(chain),550);
const dagger=createShopKind(43,()=>.99,true);assert.equal(originalKnownTradeValue(dagger),10);
const art=createOriginalArtifact(ORIGINAL_ARTIFACT_BY_ID.get(66),true);assert.equal(originalKnownTradeValue(art),12000);
const mystery=createOriginalArtifact(ORIGINAL_ARTIFACT_BY_ID.get(66),false);assert.equal(originalApparentTradeValue(mystery),10);
const sword=ORIGINAL_WEAPON_KINDS.find(k=>k.sourceId===34);const enchanted=createMysteryOriginalWeapon(sword,5,()=>.5,'normal',1);assert.equal(originalKnownTradeValue(enchanted),255+100*(enchanted.toHit+enchanted.damage.bonus));
console.log('PASS source pricing, charisma, rounding, purse cap, base AC, enchants and artifact values');
let state=12345;const rng=()=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return state/4294967296;};
const seen=new Set();
for(let n=0;n<12;n++)for(const definition of SHOP_DEFINITIONS){
 const stock=generateShopInventory(definition,rng);const before=stock.slice();
 const check=()=>{
  assert(stock.length>0);assert(shopListings(stock,true).length<=18);
  assert(stock.every(i=>ORIGINAL_SHOP_TICKETS[definition.type].includes(i.originalKindId)&&!i.originalArtifact&&originalKnownTradeValue(i)>0));
  for(const id of definition.stapleIds)assert(stock.some(i=>i.originalKindId===id),`missing staple ${id}`);
  assert.equal(new Set(stock).size,stock.length);
  for(const i of stock){if(i.type!==ItemType.Consumable)assert(i.equipmentKnown);seen.add(i.originalKindId);}
 };
 check();maintainShopInventory(definition,stock,rng);check();assert(stock.some(i=>before.includes(i)),'all stock replaced');
}
assert(seen.size>35);console.log('PASS 48 generated stores and 48 maintenance cycles; stock weights, staples, positive items, partial turnover, distinct instances');
const shops=createTownShops(rng);const alch=shops.get(TownShopType.Alchemist);const general=shops.get(TownShopType.GeneralStore);const armory=shops.get(TownShopType.Armoury);
assert(!general.accepts(dagger));assert(!armory.accepts(createShopKind(346,()=>.99,true)));assert(general.accepts(createShopKind(346,()=>.99,true)));assert(alch.accepts(createShopKind(176,()=>.99,true)));
const p=new Player(0,0);p.addGold(2000);const k=new ItemIdentification(rng);
const potion=id=>createOriginalConsumable(originalConsumableKind(id));
const poison=potion(248);poison.quantity=2;p.addItem(poison);alch.setCharisma(p.effectiveStat('chr'));const guess=alch.sellPrice(poison,k);assert(guess>0);assert.equal(guess,alch.sellPrice(potion(242),k));const cash=p.gold;assert(alch.sell(p,poison,k));assert.equal(p.gold,cash+guess);assert.equal(poison.quantity,1);assert(k.isKnown(poison));assert(!alch.inventory.some(i=>i.originalKindId===248));assert(!alch.sell(p,poison,k));
const scroll=alch.inventory.find(i=>i.originalKindId===176);const purchase=alch.buyPrice(scroll);const cash2=p.gold;assert(alch.buy(p,scroll));assert.equal(p.gold,cash2-purchase);k.identify(scroll);const resale=alch.sellPrice(scroll,k);assert(resale<=purchase);assert(alch.sell(p,scroll,k));assert.equal(p.gold,cash2-purchase+resale);
const noMoney=new Player(0,0);const stock=alch.inventory[0];const length=alch.inventory.length;assert(!alch.buy(noMoney,stock));assert.equal(alch.inventory.length,length);
console.log('PASS unknown sale, worthless discard, known sale, buy/sell deltas, no arbitrage, affordability and shop categories');
// Verify real ShopSystem time and UI transaction paths (no Pixi renderer required).
const notices=[];const hud={onShopAction:null,showShop(shop){this.shop=shop;},hideShop(){},updateShop(){},setShopNotice(s){notices.push(s);},shopPage:0,resetShopSelection(){}};
const system=new ShopSystem({shops:[{type:TownShopType.Alchemist,name:'Alchemist',doorX:0,doorY:0}]},hud);system.setItemIdentification(k);system.tryOpen(p);const current=hud.shop;const original=current.inventory.slice();system.advanceDungeonTime(STORE_MAINTENANCE_MS);assert.deepEqual(current.inventory,original);system.close();system.advanceDungeonTime(STORE_MAINTENANCE_MS-1);assert.deepEqual(current.inventory,original);system.advanceDungeonTime(1);assert(current.inventory.some(i=>original.includes(i)));system.tryOpen(p);const listing=shopListings(current.inventory,true)[0].item;const quote=current.buyPrice(listing);const cash3=p.gold;system.handleKey('1',p);assert.equal(p.gold,cash3-quote);assert(notices.at(-1).includes(`${quote} gold`));system.close();system.resetForNewCharacter();system.tryOpen(p);assert.notEqual(hud.shop,current);system.close();
console.log('PASS daily active-time turnover, open-menu freeze, real ShopSystem quote/transaction/notice and fresh-run stock');
const runtime=createRuntime(77,{depth:1});try{const game=runtime.game;assert(game.shopSystem);console.log('PASS real Game initializes with original shops');}finally{runtime.dispose?.();}
