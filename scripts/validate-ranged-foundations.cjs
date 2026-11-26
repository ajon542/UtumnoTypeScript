'use strict';
if(require.main===module)require('./validation/console-status.cjs').installValidationConsole(__filename);
const assert=require('node:assert/strict');
const {createRuntime,modules}=require('./survival/headless-runtime.cjs');
const {Player}=require('../src/entities/Player.ts');
const {Item,ItemType}=require('../src/items/Item.ts');
const {EquipmentSlot}=require('../src/items/EquipmentSlot.ts');
const {ORIGINAL_RANGED_KINDS,ORIGINAL_LAUNCHER_HOLD,createOriginalRangedItem,compatibleRangedEquipment,originalRangedDescription}=require('../src/data/OriginalRangedKinds.ts');
const {canStack}=require('../src/items/BackpackRules.ts');
const {ARENA_ITEMS,applyArenaProfile,exportArenaProfile}=require('../src/systems/ArenaProfile.ts');
const {ItemIdentification}=require('../src/systems/ItemIdentification.ts');
const audit=require('../docs/reference/Utumno-full-item-audit-index.json');
const make=(id,q=1)=>Object.assign(createOriginalRangedItem(id),{quantity:q});
assert.equal(ORIGINAL_RANGED_KINDS.length,11);
assert.equal(ORIGINAL_LAUNCHER_HOLD.length,38);
assert.equal(ORIGINAL_LAUNCHER_HOLD[18],40);
for(const k of ORIGINAL_RANGED_KINDS){const i=make(k.id);assert.equal(i.weight,k.weight);assert.equal(i.weight,audit.baseKinds.find(x=>x.id===k.id).weightTenthsLb);assert.equal(i.baseValue,k.value);assert.equal(i.equipmentSlot,k.multiplier?EquipmentSlot.Launcher:EquipmentSlot.Ammunition);assert.equal(ARENA_ITEMS.filter(x=>x.id===`original:${k.id}`).length,1);if(k.dice)assert.deepEqual(i.damage,{count:k.dice[0],sides:k.dice[1],bonus:0});}
for(const l of ORIGINAL_RANGED_KINDS.filter(k=>k.multiplier))for(const a of ORIGINAL_RANGED_KINDS.filter(k=>k.dice))assert.equal(compatibleRangedEquipment(make(l.id),make(a.id)),l.family===a.family);
assert(!compatibleRangedEquipment(undefined,make(78)));assert(!compatibleRangedEquipment(make(73),undefined));
const priced=make(78);priced.toHit=2;priced.damage={count:2,sides:4,bonus:3};assert.equal(priced.value,46);const pricedBow=make(73);pricedBow.toHit=2;pricedBow.additionalDamage=3;assert.equal(pricedBow.value,550);pricedBow.toHit=-4;assert.equal(pricedBow.value,0);
console.log('PASS eleven original ranged kinds, weights, slots, 30 compatibility pairs, hold table');
const p=new Player(0,0),l=make(76),a=make(80,40);l.toHit=7;l.additionalDamage=5;a.toHit=3;a.damage={...a.damage,bonus:2};p.strengthIndex=18;const baseDamage=p.attackPower,baseHit=p.generalEquipmentToHit;assert(p.addItem(l));assert(p.addItem(a));const weight=p.carriedWeight;assert(p.equipItem(l));assert(p.equipItem(a));assert.equal(p.carriedWeight,weight);assert.equal(p.inventory.length,0);assert.equal(p.equippedAmmunition.quantity,40);assert.equal(p.equippedLauncher,l);assert.equal(p.generalEquipmentToHit,baseHit+3);assert.equal(p.attackPower,baseDamage+2);p.strengthIndex=0;assert.equal(p.generalEquipmentToHit,baseHit+3-32);p.strengthIndex=18;
assert(p.unequipItem(a));assert.equal(a.quantity,40);assert(p.equipItem(a));assert.equal(p.carriedWeight,weight);
const x=make(78,98),y=make(78);x.equipmentKnown=y.equipmentKnown=false;assert(canStack(x,y));assert(p.addItem(x));assert.equal(p.addItem(y),x);assert.equal(x.quantity,99);const z=make(78);z.equipmentKnown=false;assert(p.addItem(z));assert.equal(z.quantity,1);z.equipmentKnown=true;assert(!canStack(x,z));z.equipmentKnown=false;z.damage={...z.damage,bonus:1};assert(!canStack(x,z));z.damage={count:5,sides:4,bonus:1};assert.equal(originalRangedDescription(z),'1d4 | Magic unknown');
for(let j=p.inventory.length;j<23;j++)assert(p.addItem(new Item('Filler '+j,ItemType.Consumable)));
assert(!p.unequipItem(a));let overflow;assert(p.unequipItem(a,i=>overflow=i));assert.equal(overflow.quantity,40);assert.equal(p.carriedWeight,weight+200-120); // 100 arrows weigh 200 tenths, removed bolts weigh 120
console.log('PASS whole quiver transfer, weight, original general bonuses, hidden magic, stack capacity and overflow');
const r=createRuntime(42),arena=new modules.ArenaSession(r.game,r.app);try{arena.enter(1,12345);const g=arena.currentGame,p=g.player;const w=p.carriedWeight;g.giveArenaItem('original:73',1,true);g.giveArenaItem('original:78',30,true,{toHit:2,toDamage:3,toAC:0,known:true,cursed:false});assert.equal(p.equippedAmmunition.quantity,30);assert.equal(p.carriedWeight,w+30+60);const profile=JSON.parse(JSON.stringify(g.exportArenaPlayer()));g.importArenaPlayer(profile);assert.deepEqual(JSON.parse(JSON.stringify(g.exportArenaPlayer())),profile);const bad=JSON.parse(JSON.stringify(profile));bad.armour.find(i=>i.type===ItemType.Launcher).quantity=2;assert.throws(()=>g.importArenaPlayer(bad));assert.deepEqual(JSON.parse(JSON.stringify(g.exportArenaPlayer())),profile);g.editArenaEquipment(EquipmentSlot.Launcher,{toHit:6,toDamage:4,toAC:0,known:true,cursed:false});assert.equal(p.equippedLauncher.additionalDamage,4);console.log('PASS real Arena grants, 30-ammo quiver, exact profile round trip and atomic invalid import');}finally{arena.exit();r.dispose();}
