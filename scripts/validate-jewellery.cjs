'use strict';
if (require.main === module) require('./validation/console-status.cjs').installValidationConsole(__filename);
const assert=require('node:assert/strict');
const {createRuntime,modules}=require('./survival/headless-runtime.cjs');
const {ORIGINAL_JEWELLERY_KINDS:kinds,createOriginalJewellery:create}=require('../src/data/OriginalJewellery.ts');
const {ItemIdentification}=require('../src/systems/ItemIdentification.ts');
const {cloneStockItem}=require('../src/items/ItemFactory.ts');
const {shopSellOffer}=require('../src/shops/ShopTradePricing.ts');
const {sameShopListingItem}=require('../src/shops/ShopListings.ts');
const {LootSystem}=require('../src/systems/LootSystem.ts');
const {Player}=require('../src/entities/Player.ts');
const {CombatSystem}=require('../src/systems/CombatSystem.ts');
const {Monster}=require('../src/entities/Monster.ts');
const {ORIGINAL_OBJECT_KINDS}=require('../src/data/OriginalObjectAllocation.ts');
const {baseKinds}=require('../docs/reference/Utumno-full-item-audit-index.json');
const {ArenaSession,EquipmentSlot,MonsterType}=modules;
const k=id=>kinds.find(x=>x.id===id), gear=id=>create(k(id),k(id).depth,()=>.5,true);
const serialize=x=>JSON.parse(JSON.stringify(x));
assert.equal(kinds.length,26);assert.equal(new Set(kinds.map(x=>x.id)).size,26);
for(const kind of kinds){const source=baseKinds.find(x=>x.id===kind.id);assert(source);assert.equal(kind.value,source.cost);assert.equal(kind.depth,source.depth);assert.equal(kind.slot,source.tval===45?'ringLeft':'amulet');assert(kind.flags.every(f=>source.flags.includes(f)));assert(ORIGINAL_OBJECT_KINDS.some(x=>x.id===kind.id));}
const unknown=create(k(140),10,()=>.99),other=create(k(141),10,()=>.99),same=create(k(140),10,()=>.99);
const knowledge=new ItemIdentification(()=>.5);assert(!knowledge.isKnown(unknown));assert(!knowledge.displayName(unknown).includes('Fire'));assert.notEqual(knowledge.displayName(unknown),knowledge.displayName(other));assert.equal(knowledge.displayName(unknown),knowledge.displayName(same));assert.equal(shopSellOffer(unknown,knowledge),22);assert.equal(shopSellOffer(other,knowledge),22);knowledge.identify(unknown);assert(knowledge.displayName(unknown).includes('Fire'));assert(!knowledge.isKnown(same));
const doom=gear(172);assert(doom.cursed&&doom.defense<0);assert(Object.values(doom.equipmentProperties.statBonuses).every(v=>v<0));assert.equal(doom.value,0);
const damage=gear(151),copy=cloneStockItem(damage);assert.equal(copy.additionalDamage,damage.additionalDamage);assert.equal(damage.value,1100);copy.additionalDamage++;assert(!sameShopListingItem(damage,copy));
// Exercise production allocation, rather than just the direct factories.
let state=12345;const rng=()=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return state/4294967296;};const found=new Set(),loot=new LootSystem();
for(let i=0;i<20000;i++){const item=loot.generateOriginalAllocatedItem(100,rng);if(item&&k(item.originalKindId))found.add(item.originalKindId);}
assert.equal(found.size,kinds.length);console.log('PASS 26 source jewellery kinds, real allocation, stable hidden appearances, individual identification and numeric value');
const r=createRuntime(42);let arena;
try{
 const normal=r.game,before=serialize(normal.exportArenaPlayer());arena=new ArenaSession(normal,r.app);arena.enter(10,42);const g=arena.currentGame,p=g.player;
 const baseDamage=p.attackPower,baseAC=p.defensePower;
 g.giveArenaItem('original:140',1,true);g.giveArenaItem('original:151',1,true);g.giveArenaItem('original:168',1,true);
 assert.equal(p.equippedArmorSlots.ringLeft.originalKindId,140);assert.equal(p.equippedArmorSlots.ringRight.originalKindId,151);assert.equal(p.equippedArmorSlots.amulet.originalKindId,168);
 assert(p.effectiveStatusDefenses.fireResistance&&p.effectiveStatusDefenses.acidResistance);assert.equal(p.attackPower,baseDamage+6);assert.equal(p.defensePower,baseAC);
 assert.throws(()=>g.giveArenaItem('original:141',1,true),/unequip a ring/);assert.equal(p.equippedArmorSlots.ringLeft.originalKindId,140);
 const profile=serialize(g.exportArenaPlayer());g.importArenaPlayer(profile);assert.deepEqual(serialize(g.exportArenaPlayer()),profile);assert.equal(p.attackPower,baseDamage+6);
 assert(p.unequipItem(p.equippedArmorSlots.ringLeft));assert(!p.effectiveStatusDefenses.fireResistance);assert(p.equipItem(p.inventory.find(i=>i.originalKindId===141)));assert(p.effectiveStatusDefenses.coldResistance);assert.equal(p.equippedArmorSlots.ringLeft.originalKindId,141);
 g.editArenaEquipment(EquipmentSlot.RingRight,{toHit:3,toDamage:10,toAC:2,known:true,cursed:true,equipmentProperties:{flags:['FREE_ACT']}});
 assert.equal(p.attackPower,baseDamage+10);assert.equal(p.defensePower,baseAC+2);assert(p.effectiveStatusDefenses.freeAction);assert(!p.unequipItem(p.equippedArmorSlots.ringRight));assert(p.removeEquipmentCurses());assert(p.unequipItem(p.equippedArmorSlots.ringRight));assert.equal(p.attackPower,baseDamage);assert(!p.effectiveStatusDefenses.freeAction);
 // Actual melee breakdown: jewellery bonus belongs to player bonus, not branded dice.
 g.giveArenaItem('original:34',1,true,{toHit:0,toDamage:0,toAC:0,known:true,cursed:false,equipmentProperties:{flags:['BRAND_FIRE']}});
 g.giveArenaItem('original:151',1,true);const mouse=new Monster(1,1,MonsterType.GiantWhiteMouse);
 let detail;for(let i=0;i<100&&!detail;i++){const target=new Monster(1,1,MonsterType.GiantWhiteMouse);new CombatSystem().attack(p,target,d=>detail=d);}
 assert(detail);assert.equal(detail.playerBonus,p.attackPower);assert.equal(detail.multipliedRoll,detail.baseRoll*detail.multiplier);assert.equal(detail.finalDamage,Math.max(0,detail.afterCritical+detail.weaponBonus+detail.playerBonus));
 console.log('PASS two ring slots, amulet, additive damage after brands, resistance, full-slot refusal, in-place editing, curses and profile round-trip');
 arena.exit();assert.deepEqual(serialize(normal.exportArenaPlayer()),before);console.log('PASS arena isolation');
}finally{arena?.exit();r.dispose();}
