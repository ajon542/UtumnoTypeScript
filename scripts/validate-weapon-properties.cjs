'use strict';
if (require.main === module) require('./validation/console-status.cjs').installValidationConsole(__filename);
const assert=require('node:assert/strict');
const {createRuntime,modules}=require('./survival/headless-runtime.cjs');
const {runBatch}=require('./arena/runner.cjs');
const {originalWeaponMultiplier:m,originalWeaponTargetFlags}=require('../src/systems/OriginalWeaponDamage.ts');
const {WEAPON_DAMAGE_FLAGS,equipmentPropertyLabels}=require('../src/items/EquipmentProperties.ts');
const {ORIGINAL_MONSTER_BY_ID}=require('../src/data/OriginalMonsterCatalog.ts');
const {ORIGINAL_WEAPON_KINDS,createBaseOriginalWeapon,createMysteryOriginalWeapon}=require('../src/data/OriginalEquipment.ts');
const {CombatSystem}=require('../src/systems/CombatSystem.ts');
const {characterSummary}=require('../src/rendering/CharacterSummary.ts');
const {Item,ItemType,EquipmentSlot,ArenaSession,MonsterType,MONSTER_DEFINITIONS}=modules;
const {Monster}=require('../src/entities/Monster.ts');
const {Player}=require('../src/entities/Player.ts');
const clone=x=>JSON.parse(JSON.stringify(x));
const slays={SLAY_ANIMAL:['ANIMAL',2],SLAY_EVIL:['EVIL',2],SLAY_ORC:['ORC',3],SLAY_TROLL:['TROLL',3],SLAY_GIANT:['GIANT',3],SLAY_DEMON:['DEMON',3],SLAY_UNDEAD:['UNDEAD',3],SLAY_DRAGON:['DRAGON',3],KILL_DRAGON:['DRAGON',5]};
const elements=['ACID','ELEC','FIRE','COLD','POIS'];
for(const [flag,[race,factor]] of Object.entries(slays)){
 assert.equal(m([flag],[race]).multiplier,factor);assert.equal(m([flag],[]).multiplier,1);
}
for(const element of elements){const flag='BRAND_'+element;assert.equal(m([flag],[]).multiplier,3);assert.deepEqual(m([flag],['IM_'+element]),{multiplier:1,slayMultiplier:1,brandMultiplier:1,applied:[],immune:[flag]});}
for(const element of ['FIRE','COLD']){
 assert.equal(m(['BRAND_'+element],['HURT_'+element]).multiplier,5);
 assert.equal(m(['BRAND_'+element],['HURT_'+element,'IM_'+element]).multiplier,5); // independent source checks
}
assert.equal(m(Object.keys(WEAPON_DAMAGE_FLAGS),['DRAGON','EVIL','IM_FIRE']).multiplier,5);
assert.equal(m(['BRAND_FIRE','BRAND_COLD','SLAY_ORC'],['ORC']).multiplier,3);
const relevant=[...Object.values(slays).map(x=>x[0]),...elements.map(x=>'IM_'+x),'HURT_FIRE','HURT_COLD'];
for(const [type,def] of Object.entries(MONSTER_DEFINITIONS)){
 const source=ORIGINAL_MONSTER_BY_ID.get(def.originalId);assert(source,def.name);
 for(const flag of relevant)assert.equal(originalWeaponTargetFlags(Number(type)).includes(flag),source.flags.includes(flag),`${def.name}: ${flag}`);
}
console.log('PASS all 14 offensive flags, immunities, vulnerabilities, max-not-product and source flags of every active race');
const mace=ORIGINAL_WEAPON_KINDS.find(x=>x.sourceId===57);assert.deepEqual(createBaseOriginalWeapon(mace).equipmentProperties.flags,['SLAY_UNDEAD']);assert.deepEqual(createMysteryOriginalWeapon(mace,80,()=>.99).equipmentProperties.flags,['SLAY_UNDEAD']);
assert.throws(()=>new Item('Invalid',ItemType.Armor,{equipmentProperties:{flags:['BRAND_FIRE']}}),/only be applied to weapons/);
const player=new Player(0,0), target=new Monster(1,0,MonsterType.BabyRedDragon,10);
const originalRandom=Math.random;
function attack(flags,critical){
 player.equippedWeapon=new Item('Test',ItemType.Weapon,{originalKindId:34,damage:{count:2,sides:5,bonus:2},equipmentProperties:{flags}});
 target.health=100;let d;const rolls=[0,0,0,critical?0:.99,...(critical?[0]:[])];
 try{Math.random=()=>{assert(rolls.length,'Unexpected RNG draw');return rolls.shift();};assert(new CombatSystem().attack(player,target,x=>d=x));assert.equal(rolls.length,0);assert.equal(100-target.health,d.finalDamage);return d;}finally{Math.random=originalRandom;}
}
let d=attack(['BRAND_FIRE'],false);assert.equal(d.multiplier,1);assert.equal(d.finalDamage,2+2+player.attackPower);assert.deepEqual(d.immune,['BRAND_FIRE']);
d=attack(['BRAND_COLD','SLAY_EVIL','SLAY_DRAGON','KILL_DRAGON'],true);assert.equal(d.multiplier,5);assert.equal(d.baseRoll,2);assert.equal(d.multipliedRoll,10);assert.equal(d.afterCritical,25);assert.equal(d.finalDamage,25+2+player.attackPower);assert.equal(d.criticalTier,'good');
console.log('PASS original melee order, unchanged RNG draw count, physical damage through immunity, criticals and flat bonuses, inherent Mace of Disruption');
let arena,r,scenario;
try{
 r=createRuntime(0);arena=new ArenaSession(r.game,r.app);arena.enter(10,12345);const g=arena.currentGame;
 g.configureArenaPlayer(10,null,{str:48,dex:38},{});g.giveArenaItem('original:34',1,true);g.giveArenaItem('original:116',1,true);
 scenario={version:1,depth:10,seed:12345,player:clone(g.exportArenaPlayer()),encounter:{type:MonsterType.BabyRedDragon,quantity:1,distance:4,sleeping:false,companions:false,startingHP:95}};
 const options={toHit:0,toDamage:0,toAC:0,known:false,cursed:false,equipmentProperties:{flags:['BRAND_COLD','KILL_DRAGON']}};
 const before=clone(g.exportArenaPlayer());assert.throws(()=>g.giveArenaItem('original:123',1,true,options));assert.throws(()=>g.editArenaEquipment(EquipmentSlot.Chest,options));assert.deepEqual(clone(g.exportArenaPlayer()),before);
 g.editArenaEquipment(EquipmentSlot.MainHand,options);assert(!characterSummary(g.player).equipmentEffects.includes('Cold brand'));g.itemIdentification.identify(g.player.equippedWeapon);assert(characterSummary(g.player).equipmentEffects.includes('Cold brand'));
 assert.deepEqual(equipmentPropertyLabels(g.player.equippedWeapon.equipmentProperties),['Cold brand','Kill Dragon']);
 const snapshot=clone(g.exportArenaPlayer());g.importArenaPlayer(snapshot);assert.deepEqual(clone(g.exportArenaPlayer()),snapshot);
 console.log('PASS arena grant/edit validation, identification visibility and scenario round-trip');
}finally{arena?.exit();r?.game.dispose();r?.dispose();}
const fire=clone(scenario),cold=clone(scenario),kill=clone(scenario);
fire.player.weapon.equipmentProperties={flags:['BRAND_FIRE']};cold.player.weapon.equipmentProperties={flags:['BRAND_COLD']};kill.player.weapon.equipmentProperties={flags:['KILL_DRAGON']};
const opts={runs:20,policy:'melee',maxFrames:1800,detailRuns:20};
const base=runBatch([scenario,fire],opts), branded=runBatch([cold,kill],opts);
for(let i=0;i<opts.runs;i++){
 const a=base.groups[0].results[i],b=base.groups[1].results[i];assert.equal(a.outcome,b.outcome);assert.deepEqual(a.stats,b.stats);assert.equal(a.spawnSha256,b.spawnSha256);
 for(const group of [base.groups[0],base.groups[1],branded.groups[0],branded.groups[1]]){
  for(const e of group.results[i].events.filter(e=>e.kind==='player-hit')){const d=e.damageBreakdown;assert(d);assert.equal(d.multiplier,group===branded.groups[0]?3:group===branded.groups[1]?5:1);assert.equal(d.multipliedRoll,d.baseRoll*d.multiplier);assert.equal(e.hpLost,Math.min(e.before,d.finalDamage));}
 }
}
for(const [label,group] of [['Plain',base.groups[0]],['Fire',base.groups[1]],['Cold',branded.groups[0]],['Kill Dragon',branded.groups[1]]])console.log(`${label}: ${group.summary.wins}/${opts.runs} wins; mean damage received ${group.summary.damageReceived.mean.toFixed(2)}`);
console.log('PASS 80 production encounters, identical fire-immune paired outcomes, real cold/dragon damage breakdown and matched spawn');
