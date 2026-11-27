'use strict';
if (require.main === module) require('./validation/console-status.cjs').installValidationConsole(__filename);
const assert=require('node:assert/strict');
const {createRuntime,modules}=require('./survival/headless-runtime.cjs');
const {ItemIdentification}=require('../src/systems/ItemIdentification.ts');
const {createMysteryOriginalWeapon,createMysteryOriginalArmor,ORIGINAL_WEAPON_KINDS,ORIGINAL_ARMOR_KINDS}=require('../src/data/OriginalEquipment.ts');
const {rollEquipmentPower}=require('../src/data/OriginalLootQuality.ts');
const {ConsumableSystem}=require('../src/systems/ConsumableSystem.ts');
const {shopSellOffer}=require('../src/shops/ShopTradePricing.ts');
const {equipmentComparison,shopListings}=require('../src/shops/ShopListings.ts');
const {Shop}=require('../src/shops/Shop.ts');
const {cloneStockItem}=require('../src/items/ItemFactory.ts');
const {LootSystem}=require('../src/systems/LootSystem.ts');
const {createOriginalConsumable,originalConsumableKind}=require('../src/data/OriginalConsumables.ts');
const {ItemType,EquipmentSlot,ArenaSession}=modules;
const seq=(...values)=>()=>values.shift()??0;
assert.equal(rollEquipmentPower(10,'normal',seq(.99,.99)),0);
assert.equal(rollEquipmentPower(10,'normal',seq(0,.99)),1);
assert.equal(rollEquipmentPower(10,'normal',seq(0,0)),2);
assert.equal(rollEquipmentPower(10,'normal',seq(.99,0,.99)),-1);
assert.equal(rollEquipmentPower(10,'normal',seq(.99,0,0)),-2);
assert.equal(rollEquipmentPower(10,'great',()=>.99),2);
const kind=ORIGINAL_WEAPON_KINDS.find(k=>k.sourceId===34);
const armorKind=ORIGINAL_ARMOR_KINDS.find(k=>k.sourceId===123);
const good=createMysteryOriginalWeapon(kind,10,seq(0,.99));
const bad=createMysteryOriginalWeapon(kind,10,seq(.99,0,.99));
const armor=createMysteryOriginalArmor(armorKind,10,seq(.99,0,.99));
assert(good.toHit>0&&good.damage.bonus>0);assert(bad.toHit<0&&bad.damage.bonus<0&&bad.cursed);assert(armor.defense<armorKind.baseAC&&armor.cursed);
const knowledge=new ItemIdentification(()=>.4);
assert.equal(knowledge.displayName(good),knowledge.displayName(bad));assert.equal(equipmentComparison(good,bad),null);
assert.equal(shopSellOffer(good,knowledge),shopSellOffer(bad,knowledge));assert.equal(shopListings([good,bad]).length,2);
assert(knowledge.identify(good));assert(!knowledge.isKnown(bad));assert(good.equipmentLabel.includes('(+'));assert(good.value>kind.value);
const cloned=cloneStockItem(bad);assert.equal(cloned.cursed,true);assert.equal(cloned.equipmentKnown,false);
assert.deepEqual(knowledge.senseEquipment([bad],[armor],10,true,()=>0),[]);
assert.deepEqual(knowledge.senseEquipment([bad],[armor],10,false,seq(0,.9)),[bad,armor]);assert(!knowledge.isKnown(bad));assert(bad.equipmentLabel.includes('{cursed}'));assert.equal(shopSellOffer(bad,knowledge),0);
const loot=new LootSystem();let seed=71, rng=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};let gear=0,curses=0;
for(let i=0;i<4000;i++){const x=loot.generateOriginalAllocatedItem(20,rng);if(x&&x.type!==ItemType.Consumable&&x.equipmentSlot!==EquipmentSlot.Light){assert(!x.equipmentKnown);gear++;if(x.cursed)curses++;}}
assert(gear>0&&curses>0);
console.log('PASS all five magic powers, negative enchantments, production loot, per-instance knowledge, sensing, masked comparison and offers');
const r=createRuntime(42);let arena;
try{
 const normal=r.game; const p=normal.player;const original=JSON.stringify(normal.exportArenaPlayer());
 arena=new ArenaSession(normal,r.app);arena.enter(10,42);let g=arena.currentGame;
 g.giveArenaItem('original:34',1,true,{toHit:-5,toDamage:-4,toAC:0,known:false,cursed:true});
 g.giveArenaItem('original:123',1,true,{toHit:0,toDamage:0,toAC:-3,known:false,cursed:true});
 const w=g.player.equippedWeapon, c=g.player.equippedArmorSlots.cloak;
 assert(w.cursed&&c.cursed);assert(!g.player.unequipItem(w));assert(!g.player.unequipItem(c));
 const replacement=createMysteryOriginalWeapon(kind,10,()=>.99);g.player.addItem(replacement);assert(!g.player.equipItem(replacement));assert(g.player.inventory.includes(replacement));assert.equal(g.player.equippedWeapon,w);
 const profile=JSON.parse(JSON.stringify(g.exportArenaPlayer()));assert(profile.weapon.cursed&&profile.weapon.knowledge==='unknown');
 const {MonsterType}=modules;const s={version:1,depth:10,seed:42,player:profile,encounter:{type:MonsterType.BabyRedDragon,quantity:1,distance:4,sleeping:false,companions:false,startingHP:95}};
 arena.loadScenario(s);g=arena.currentGame;assert.deepEqual(JSON.parse(JSON.stringify(g.exportArenaPlayer())),profile);
 // Actual backpack entry, not necessarily the object supplied to addItem.
 const countKind=id=>g.player.inventory.filter(i=>i.originalKindId===id).reduce((n,i)=>n+i.quantity,0);
 // Use actual keyboard input with the inventory open, as in a real game.
 const useFromInventory=item=>{
  assert(!g.hud.isInventoryOpen,'Inventory must start closed');
  const index=g.player.inventory.indexOf(item);assert(index>=0,'Item not in backpack');
  g.playerActionClock.reset();r.tap('i');assert(g.hud.isInventoryOpen,'Inventory did not open');
  for(let page=0;page<Math.floor(index/9);page++)r.tap(']');
  assert.equal(g.hud.inventoryPage,Math.floor(index/9),'Wrong inventory page');
  r.tap(String(index%9+1));
 };
 const beforeIdentify=countKind(176);
 const scroll=g.player.addItem(createOriginalConsumable(originalConsumableKind(176)));
 assert(scroll,'Identify fixture: failed to add scroll');
 assert.equal(countKind(176),beforeIdentify+1,'Identify fixture: grant must add exactly one scroll');
 const target=g.player.equippedWeapon;
 const identifyState=()=>JSON.stringify({pending:g.pendingIdentificationScroll===scroll,scrollPresent:g.player.inventory.includes(scroll),scrollQuantity:scroll.quantity,totalScrolls:countKind(176),targetEquipped:g.player.isEquipped(target),targetKnown:g.itemIdentification.isKnown(target),clockReady:g.playerActionClock.isReady,waitMs:g.playerActionClock.waitMs,betweenRounds:g.arenaBetweenRounds,dead:g.isGameOver,inventoryOpen:g.hud.isInventoryOpen,identifyingTarget:g.hud.identifyingTarget,characterTab:g.hud.isCharacterTabActive,paralyzed:g.player.isParalyzed});
 assert(target&&target.cursed&&!g.itemIdentification.isKnown(target),'Identify fixture: expected unknown cursed weapon '+identifyState());
 useFromInventory(scroll);
 assert.equal(g.pendingIdentificationScroll,scroll,'Identify mode did not open '+identifyState());
 assert(g.playerActionClock.isReady,'Opening Identify must not spend energy '+identifyState());
 assert.equal(countKind(176),beforeIdentify+1,'Opening Identify must not consume the scroll '+identifyState());
 assert(g.hud.isInventoryOpen&&g.hud.identifyingTarget,'Identify target menu must be visible '+identifyState());
 // Retain the real equipped-item callback; do not bypass it on failure.
 g.hud.onEquipmentUnequip('weapon');
 if(countKind(176)!==beforeIdentify){
  console.error('Identify callback:',String(g.hud.onEquipmentUnequip));
  console.error('Identify handler:',String(g.identifySelectedItem));
 }
 assert.equal(countKind(176),beforeIdentify,'Selecting the equipped weapon must consume exactly one Identify scroll '+identifyState());
 assert.equal(g.pendingIdentificationScroll,null,'Successful Identify must clear target mode '+identifyState());
 assert(g.player.equippedWeapon.equipmentKnown,'Weapon must become known '+identifyState());
 assert.equal(g.player.equippedWeapon,target,'Identify must not unequip weapon');assert(target.cursed);assert(!g.player.equippedArmorSlots.cloak.equipmentKnown);
 assert(!g.playerActionClock.isReady,'Successful Identify must spend action energy');assert(!g.hud.isInventoryOpen,'Successful Identify must close inventory');
 const remove=g.player.addItem(createOriginalConsumable(originalConsumableKind(180)));assert(remove);useFromInventory(remove);
 assert(!g.player.inventory.includes(remove));assert(!g.player.equippedWeapon.cursed);assert(!g.player.equippedArmorSlots.cloak.cursed);assert.equal(g.player.equippedWeapon.toHit,-5);assert.equal(g.player.equippedArmorSlots.cloak.defense,-2);assert(!g.player.equippedArmorSlots.cloak.equipmentKnown);
 // Exercise a real stack as well: selecting an already known weapon cannot
 // spend an action or a scroll; selecting the unknown cloak spends one unit.
 if(g.hud.isInventoryOpen)r.tap('Escape');
 const stackGrant=createOriginalConsumable(originalConsumableKind(176));stackGrant.quantity=2;
 const stack=g.player.addItem(stackGrant);assert(stack);assert.equal(countKind(176),beforeIdentify+2);
 useFromInventory(stack);assert.equal(g.pendingIdentificationScroll,stack);assert(g.hud.isInventoryOpen&&g.hud.identifyingTarget);
 g.hud.onEquipmentUnequip('weapon');assert.equal(countKind(176),beforeIdentify+2);assert(g.playerActionClock.isReady);assert.equal(g.pendingIdentificationScroll,stack);
 g.hud.onEquipmentUnequip('cloak');assert.equal(countKind(176),beforeIdentify+1);assert(g.player.equippedArmorSlots.cloak.equipmentKnown);assert(!g.player.equippedArmorSlots.cloak.cursed);assert.equal(g.pendingIdentificationScroll,null);assert(!g.playerActionClock.isReady);
 assert(g.player.unequipItem(g.player.equippedWeapon));
 const shop=new Shop('Test',[ItemType.Weapon]);const mystery=createMysteryOriginalWeapon(kind,10,seq(.99,0,.99));g.player.addItem(mystery);const offer=shopSellOffer(mystery,g.itemIdentification);assert(shop.sell(g.player,mystery,g.itemIdentification));assert(g.itemIdentification.isKnown(mystery));assert(!shop.inventory.includes(mystery));assert(offer>0);
 arena.exit();assert.equal(JSON.stringify(normal.exportArenaPlayer()),original);
 console.log('PASS cursed weapon and cloak locking, replacement prevention, equipped Identify, Remove Curse, sale, arena round-trip and normal-player isolation');
}finally{arena?.exit();r.dispose();}
