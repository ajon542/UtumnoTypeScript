'use strict';
if (require.main === module) require('./validation/console-status.cjs').installValidationConsole(__filename);
const assert = require('node:assert/strict');
const {createRuntime, modules} = require('./survival/headless-runtime.cjs');
const {ORIGINAL_WEAPON_KINDS, ORIGINAL_ARMOR_KINDS, createBaseOriginalWeapon, createBaseOriginalArmor, createOriginalArmorKind} = require('../src/data/OriginalEquipment.ts');
const {ORIGINAL_OBJECT_KINDS, selectOriginalObjectKind} = require('../src/data/OriginalObjectAllocation.ts');
const {LootSystem} = require('../src/systems/LootSystem.ts');
const {cloneStockItem} = require('../src/items/ItemFactory.ts');
const {ARENA_ITEMS} = require('../src/systems/ArenaProfile.ts');
const {generateShopInventory, SHOP_DEFINITIONS} = require('../src/shops/ShopConfig.ts');
const {baseKinds} = require('../docs/reference/Utumno-full-item-audit-index.json');
const source = new Map(baseKinds.map(k => [k.id,k]));
const armor = id => ORIGINAL_ARMOR_KINDS.find(k => k.sourceId === id);
const {EquipmentSlot, ArenaSession, ItemType} = modules;
const ids = [...ORIGINAL_WEAPON_KINDS,...ORIGINAL_ARMOR_KINDS].map(k=>k.sourceId);
const newIds = [98,99,100,122,123,124,128,129,130,131];
assert.equal(ids.length,85); assert.equal(new Set(ids).size,ids.length);
for(const kind of ORIGINAL_ARMOR_KINDS){
    const raw = source.get(kind.sourceId);
    const [ac,,hit,,toAC] = raw.fields.P[0].split(':').map(Number);
    assert.equal(kind.baseAC,ac);assert.equal(kind.toAC,toAC);assert.equal(kind.armor,ac+toAC);
    assert.equal(kind.toHit,hit);assert.equal(kind.depth,raw.depth);assert.equal(kind.value,raw.cost);
    const item = createBaseOriginalArmor(kind);
    assert.equal(item.defense,ac+toAC);assert.equal(item.originalBaseDefense,ac);assert.equal(item.originalKindId,kind.sourceId);
    assert.equal(item.equipmentSlot,EquipmentSlot[kind.slot]);assert.equal(item.baseValue,raw.cost);
    assert.equal(cloneStockItem(item).originalBaseDefense,ac);
}
for(const kind of ORIGINAL_WEAPON_KINDS){
    const raw=source.get(kind.sourceId),[,dice,hit,damage]=raw.fields.P[0].split(':');
    const item=createBaseOriginalWeapon(kind);
    assert.deepEqual(item.damage,{count:Number(dice.split('d')[0]),sides:Number(dice.split('d')[1]),bonus:Number(damage)});
    assert.equal(item.toHit,Number(hit));assert.equal(item.baseValue,raw.cost);assert.equal(kind.weight,raw.weightTenthsLb);
    assert.equal(item.originalKindId,kind.sourceId);
}
assert(newIds.every(id=>armor(id)&&ORIGINAL_OBJECT_KINDS.some(k=>k.id===id)));
assert(armor(124)&&!armor(499)&&!armor(400));
console.log('PASS 85 canonical equipment factories, exact source numeric fields, ten added kinds, deferred magical/artifact kinds');
for(const id of [90,118,119,120,122]){
    const k=armor(id),item=createBaseOriginalArmor(k);
    for(let i=0;i<k.toAC;i++)assert(item.disenchantOriginalBonuses(()=>0.99));
    assert.equal(item.defense,k.baseAC);assert(!item.disenchantOriginalBonuses(()=>0.99));
}
for(const id of [102,110]){
    const item=createBaseOriginalArmor(armor(id));const old=item.defense;
    assert(!item.disenchantOriginalBonuses(()=>0.99));assert.equal(item.defense,old);
}
const enhanced=createOriginalArmorKind(armor(90),20,(()=>{let i=0;return ()=>i++?0.99:0;})());
assert.equal(enhanced.defense,15);assert.equal(enhanced.originalBaseDefense,8);
console.log('PASS inherent armour bonuses are disenchantable, base AC and negative bonuses preserved');
// Use the original allocation selection independently of item creation.
const random=seed=>()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
const loot=new LootSystem(),seen=new Set();
for(let i=0;i<10000;i++){
    const seed=(Math.imul(i,2654435761)+73)>>>0;
    const selection=random(seed);if(Math.floor(selection()*1000)===0)continue;
    const selected=selectOriginalObjectKind(75,selection);
    const item=loot.generateOriginalAllocatedItem(75,random(seed));
    if(newIds.includes(selected?.id)){assert.equal(item?.originalKindId,selected.id);seen.add(selected.id);}
    if(selected?.id===400)assert.equal(item,null);
}
assert.deepEqual([...seen].sort((a,b)=>a-b),newIds);
for(const shop of SHOP_DEFINITIONS){
    for(const item of generateShopInventory(shop).filter(i=>i.type!==ItemType.Consumable)){
        const entry=ARENA_ITEMS.find(k=>k.id===`original:${item.originalKindId}`);
        assert(entry);const base=entry.create();assert.equal(item.equipmentSlot,base.equipmentSlot);assert.equal(item.equipmentKnown,true);assert(!item.originalArtifact);if(item.damage)assert.equal(item.damage.sides,base.damage.sides);
    }
}
console.log('PASS all ten added kinds reached through allocation, no replacement of unsupported magical kinds, shops and arena share source kinds');
const runtime=createRuntime(42);let arena;
try{
    const p=runtime.game.player;
    assert.deepEqual(p.inventory.slice(0,3).map(i=>i.originalKindId),[109,34,130]);
    assert.deepEqual(p.inventory.slice(0,3).map(i=>i.name),['Chain Mail','Broadsword','Small Metal Shield']);
    const chain=p.inventory[0], shield=p.inventory[2];p.equipItem(chain);p.equipItem(shield);
    const before=p.defensePower;const cloak=createBaseOriginalArmor(armor(123));p.addItem(cloak);p.equipItem(cloak);
    assert.equal(p.defensePower,before+1);assert.equal(p.equippedArmorSlots.cloak,cloak);
    cloak.defense+=1;assert(p.applyOriginalDisenchantment(()=>0.4));assert.equal(cloak.defense,1);
    p.unequipItem(cloak);assert.equal(p.defensePower,before);assert(p.inventory.includes(cloak));
    const normal=JSON.stringify(runtime.game.exportArenaPlayer());
    arena=new ArenaSession(runtime.game,runtime.app);arena.enter(10,42);let g=arena.currentGame;
    g.giveArenaItem('original:123',1,true);g.giveArenaItem('original:122',1,true);
    const profile=JSON.parse(JSON.stringify(g.exportArenaPlayer()));
    assert(profile.armour.some(i=>i.equipmentSlot==='cloak'&&i.originalKindId===123));
    assert(profile.armour.some(i=>i.equipmentSlot==='offHand'&&i.originalBaseDefense===10&&i.defense===20));
    g.importArenaPlayer(profile);assert.deepEqual(JSON.parse(JSON.stringify(g.exportArenaPlayer())),profile);
    assert(g.player.applyOriginalDisenchantment(()=>0.55));assert.equal(g.player.equippedArmorSlots.offHand.defense,19);
    arena.exit();assert.equal(JSON.stringify(runtime.game.exportArenaPlayer()),normal);
    console.log('PASS starting loadout IDs, cloak and shield equipment, defence, disenchantment, arena profile round-trip and normal-player isolation');
}finally{arena?.exit();runtime.dispose();}
