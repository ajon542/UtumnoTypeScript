'use strict';
if (require.main === module) require('./validation/console-status.cjs').installValidationConsole(__filename);
const assert=require('node:assert/strict');
const {createRuntime,modules}=require('./survival/headless-runtime.cjs');
const {EQUIPMENT_DEFENSE_FLAGS,EQUIPMENT_FLAGS,equipmentAdjustedStat,normalizeEquipmentProperties}=require('../src/items/EquipmentProperties.ts');
const {cloneStockItem}=require('../src/items/ItemFactory.ts');
const {characterSummary}=require('../src/rendering/CharacterSummary.ts');
const {originalMonsterDetected}=require('../src/systems/OriginalMonsterVisibility.ts');
const {Item,ItemType,EquipmentSlot,ArenaSession,MonsterType}=modules;
const {ORIGINAL_ARMOR_KINDS,createBaseOriginalArmor,createMysteryOriginalArmor}=require('../src/data/OriginalEquipment.ts');
const {statIndex}=require('../src/systems/WarriorStartingAttributes.ts');
assert.equal(equipmentAdjustedStat(23,-1),18);assert.equal(equipmentAdjustedStat(3,-10),3);assert.equal(equipmentAdjustedStat(17,2),28);assert.equal(equipmentAdjustedStat(238,10),238);
assert.throws(()=>normalizeEquipmentProperties({flags:['RES_UNKNOWN']}));assert.throws(()=>normalizeEquipmentProperties({statBonuses:{str:1.5}}));assert.throws(()=>normalizeEquipmentProperties({statBonuses:{unknown:3}}));
const r=createRuntime(42);let arena;
try {
 const normal=r.game, before=JSON.stringify(normal.exportArenaPlayer());arena=new ArenaSession(normal,r.app);arena.enter(10,42);let g=arena.currentGame,p=g.player;
 g.configureArenaPlayer(10,null,{str:48,dex:38},{savingThrowPercent:0});
 const baseStr=p.currentStats.str,baseDex=p.currentStats.dex,baseDmg=p.attackPower,baseAC=p.defensePower;
 const opts={toHit:0,toDamage:0,toAC:0,known:true,cursed:false,equipmentProperties:{flags:['RES_FIRE','FREE_ACT','SUST_STR','SUST_INT','SEE_INVIS'],statBonuses:{str:5,dex:4}}};
 g.giveArenaItem('original:123',1,false,opts);const cloak=p.inventory.find(i=>i.originalKindId===123);assert(cloak);assert.equal(p.effectiveStatusDefenses.fireResistance,false);assert.equal(p.strengthIndex,statIndex(baseStr));
 assert(p.equipItem(cloak));assert.equal(p.effectiveStatusDefenses.fireResistance,true);assert.equal(p.statusDefenses.fireResistance,false);assert.equal(p.effectiveStat('str'),98);assert.equal(p.effectiveStat('dex'),78);assert.equal(p.currentStats.str,baseStr);assert(p.attackPower>baseDmg);assert(p.defensePower>baseAC);
 p.health=p.maxHealth;assert.equal(p.takeOriginalElementalDamage('FIRE',36),12);assert.equal(p.health,p.maxHealth-12);
 p.applyOriginalSleepTurns(5);assert.equal(p.paralysisRemainingMs,0);assert.equal(p.applyOriginalStatDrain('STR',()=>0),false);assert.equal(p.applyOriginalStatDrain('INT',()=>0),false);
 const duplicate={...opts,equipmentProperties:{flags:['RES_FIRE'],statBonuses:{str:-2}}};g.giveArenaItem('original:130',1,true,duplicate);const shield=p.equippedArmorSlots.offHand;assert.equal(p.effectiveStat('str'),78);p.health=p.maxHealth;assert.equal(p.takeOriginalElementalDamage('FIRE',36),12);
 assert(p.unequipItem(cloak));assert(p.effectiveStatusDefenses.fireResistance);assert(!p.effectiveStatusDefenses.freeAction);assert.equal(p.effectiveStat('str'),28);assert(p.unequipItem(shield));assert(!p.effectiveStatusDefenses.fireResistance);assert.equal(p.effectiveStat('str'),baseStr);assert.equal(p.attackPower,baseDmg);
 p.statusDefenses.fireResistance=true;assert(p.equipItem(cloak));assert(p.unequipItem(cloak));assert(p.effectiveStatusDefenses.fireResistance);p.statusDefenses.fireResistance=false;
 console.log('PASS equipped-only additive stats, real combat indices/AC, resistance non-stacking, sustains, Free Action and intrinsic separation');
 const full={...opts,known:false,equipmentProperties:{flags:EQUIPMENT_FLAGS,statBonuses:{str:1,dex:1,con:2,int:3,wis:4,chr:-2}}};
 g.giveArenaItem('original:34',1,true,full);const w=p.equippedWeapon;
 for(const key of Object.values(EQUIPMENT_DEFENSE_FLAGS))assert.equal(p.effectiveStatusDefenses[key],true,key);
 p.health=p.maxHealth;for(const e of ['ACID','ELEC','FIRE','COLD'])assert.equal(p.takeOriginalElementalDamage(e,36),0);
 p.applyOriginalPoisonTurns(10);p.applyOriginalMeleeCondition('BLIND',10);p.applyOriginalMeleeCondition('CONFUSE',10);p.applyOriginalMeleeCondition('TERRIFY',10);assert(!p.isBlind&&!p.isAfraid&&!p.isConfused&&p.poisonRemainingMs===0);
 for(const stat of ['STR','DEX','CON','INT','WIS','CHR'])assert(!p.applyOriginalStatDrain(stat,()=>0));
 assert(!characterSummary(p).equipmentEffects.length);assert.deepEqual(cloneStockItem(w).equipmentProperties,w.equipmentProperties);assert.notEqual(cloneStockItem(w).equipmentProperties,w.equipmentProperties);
 g.itemIdentification.identify(w);assert(characterSummary(p).equipmentEffects.includes('Free Action'));assert(characterSummary(p).equipmentEffects.includes('STR +1'));
 const profile=JSON.parse(JSON.stringify(g.exportArenaPlayer()));assert(!profile.defenses.fireImmunity);assert(profile.weapon.equipmentProperties.flags.includes('IM_FIRE'));
 const bad=JSON.parse(JSON.stringify(profile));bad.weapon.equipmentProperties.flags.push('UNKNOWN');assert.throws(()=>g.importArenaPlayer(bad));assert.deepEqual(JSON.parse(JSON.stringify(g.exportArenaPlayer())),profile);
 g.importArenaPlayer(profile);assert.deepEqual(JSON.parse(JSON.stringify(g.exportArenaPlayer())),profile);assert(g.arenaState().player.defenses.fireImmunity);assert.equal(g.arenaState().player.effectiveStats.str,58);
 assert(p.unequipItem(p.equippedWeapon));assert(!p.effectiveStatusDefenses.fireImmunity);assert.equal(p.effectiveStat('str'),baseStr);
 const kind=ORIGINAL_ARMOR_KINDS.find(k=>k.sourceId===124);const elven=createBaseOriginalArmor(kind);assert.equal(elven.defense,10);assert.deepEqual(elven.equipmentProperties.flags,['RES_DARK']);assert.deepEqual(createMysteryOriginalArmor(kind,60,()=>.99).equipmentProperties,elven.equipmentProperties);p.addItem(elven);assert(p.equipItem(elven));assert(p.effectiveStatusDefenses.darkResistance);
 // In-place developer edits must preserve item identity, pack and encounter state.
 const edit={toHit:4,toDamage:0,toAC:5,known:true,cursed:true,equipmentProperties:{flags:['RES_FIRE'],statBonuses:{str:2}}};
 const oldCloak=p.equippedArmorSlots.cloak,oldPack=p.inventory.slice(),oldHP=p.health;
 g.editArenaEquipment(EquipmentSlot.Cloak,edit);assert.equal(p.equippedArmorSlots.cloak,oldCloak);assert.deepEqual(p.inventory,oldPack);assert.equal(p.health,oldHP);assert.equal(oldCloak.defense,oldCloak.originalBaseDefense+5);assert.equal(oldCloak.toHit,4);assert(oldCloak.cursed);assert(p.effectiveStatusDefenses.fireResistance);assert(!p.effectiveStatusDefenses.darkResistance);assert.equal(p.effectiveStat('str'),baseStr+20);
 const edited=JSON.stringify(g.exportArenaPlayer());assert.throws(()=>g.editArenaEquipment(EquipmentSlot.Cloak,{...edit,toAC:51}));assert.throws(()=>g.editArenaEquipment(EquipmentSlot.Cloak,{...edit,equipmentProperties:{flags:['INVALID']}}));assert.throws(()=>g.editArenaEquipment(EquipmentSlot.RingLeft,edit));assert.equal(JSON.stringify(g.exportArenaPlayer()),edited);
 g.editArenaEquipment(EquipmentSlot.Cloak,{...edit,cursed:false,equipmentProperties:undefined});assert(!oldCloak.cursed);assert(!p.effectiveStatusDefenses.fireResistance);assert.equal(p.effectiveStat('str'),baseStr);assert(g.arenaTelemetry.export().events.some(e=>e.kind==='edit-equipment'&&e.slot==='cloak'&&e.before&&e.after));
 g.giveArenaItem('original:34',1,true);const w2=p.equippedWeapon;g.editArenaEquipment(EquipmentSlot.MainHand,{...edit,toAC:0,toDamage:7});assert.equal(w2,p.equippedWeapon);assert.equal(w2.damage.bonus,7);
 // Full seven-armour-slot loadouts must also survive export/import.
 for(const slot of ['head','chest','hands','legs','feet','offHand','cloak']){if(!p.equippedArmorSlots[slot]){g.giveArenaItem(require('../src/systems/ArenaProfile.ts').ARENA_ITEMS.find(k=>k.create()?.equipmentSlot===slot).id,1,true);}}
 const fullProfile=JSON.parse(JSON.stringify(g.exportArenaPlayer()));assert.equal(fullProfile.armour.length,8);g.importArenaPlayer(fullProfile);assert.deepEqual(JSON.parse(JSON.stringify(g.exportArenaPlayer())),fullProfile);
 assert.throws(()=>normal.editArenaEquipment(EquipmentSlot.MainHand,{...edit,toAC:0}),/arena first/);
 console.log('PASS in-place equipment editing, effective properties, atomic validation, telemetry, seven-slot export/import and normal-run mutation guard');
 arena.exit();assert.equal(JSON.stringify(normal.exportArenaPlayer()),before);
 console.log('PASS all supported flags, immunity, hidden property display, cloning, validation, scenario round-trip, Elven Cloak and arena isolation');
}finally{arena?.exit();r.dispose();}
