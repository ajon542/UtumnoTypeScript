'use strict';
const assert = require('node:assert/strict');
const { createRuntime } = require('./survival/headless-runtime.cjs');
const ts = require('typescript'), fs = require('fs');
require.extensions['.ts'] = (mod, filename) => mod._compile(ts.transpileModule(fs.readFileSync(filename,'utf8'), {fileName:filename,compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText,filename);
const { DungeonLevel } = require('../src/dungeon/DungeonLevel.ts');
const { TileType } = require('../src/dungeon/Tile.ts');
const { Monster, MonsterType } = require('../src/entities/Monster.ts');
const { Player } = require('../src/entities/Player.ts');
const { MONSTER_DEFINITIONS } = require('../src/data/MonsterConfig.ts');
const { ORIGINAL_MONSTER_BY_ID } = require('../src/data/OriginalMonsterCatalog.ts');
const { MonsterSpawner } = require('../src/systems/MonsterSpawner.ts');
const { tryOriginalReproduction } = require('../src/systems/OriginalReproduction.ts');
const { LootSystem } = require('../src/systems/LootSystem.ts');
const { ORIGINAL_GOOD_KIND_IDS, originalMagicBonus, originalQualityBonus } = require('../src/data/OriginalLootQuality.ts');
const { ORIGINAL_WEAPON_KINDS, ORIGINAL_ARMOR_KINDS, createOriginalWeaponKind, createOriginalArmorKind } = require('../src/data/OriginalEquipment.ts');
const { selectOriginalObjectKind } = require('../src/data/OriginalObjectAllocation.ts');
const { ItemType } = require('../src/items/Item.ts');
const min=()=>0,max=()=>0.999999;
const rng=seed=>()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
const grid=()=>{const l=new DungeonLevel(40,40,7);for(let y=1;y<39;y++)for(let x=1;x<39;x++)l.setTileType(x,y,TileType.Floor);return l;};
const withRandom=(random,fn)=>{const saved=Math.random;Math.random=random;try{return fn();}finally{Math.random=saved;}};
{
 const l=grid(),p=new Player(12,12),m=new Monster(10,10,MonsterType.GiantWhiteMouse);
 let child=tryOriginalReproduction(m,p,l,[m],min);
 assert(child);assert.equal(child.type,m.type);assert.deepEqual([child.x,child.y],[9,9]);assert.equal(child.originalSleep,0);assert(child.originalReproduced);
 assert(!tryOriginalReproduction(m,p,l,[m],max)); // 1/8 for a lone parent
 m.originalSleep=1;assert(!tryOriginalReproduction(m,p,l,[m],min));m.originalSleep=0;
 const crowd=[m,...[[9,10],[10,9],[11,10]].map(([x,y])=>new Monster(x,y,MonsterType.Jackal))];
 assert(!tryOriginalReproduction(m,p,l,crowd,min)); // includes parent
 const cap=[m,...Array.from({length:99},(_,i)=>new Monster(20+i%15,20+Math.floor(i/15),MonsterType.GiantWhiteRat))];
 assert(!tryOriginalReproduction(m,p,l,cap,min));cap[1].takeDamage(cap[1].health);assert(tryOriginalReproduction(m,p,l,cap,min));
 assert(!tryOriginalReproduction(m,p,l,[m],min,()=>true));
 p.x=9;p.y=9;assert(!tryOriginalReproduction(m,p,l,[m],min));
 p.x=12;p.y=12;l.setTileType(9,9,TileType.Wall);assert(!tryOriginalReproduction(m,p,l,[m],min));
 let draws=0;assert(!tryOriginalReproduction(m,p,l,[m],()=>{draws++;return 0;}));assert.equal(draws,37); // 1 probability roll + 18 scatter attempts
}
console.log('PASS reproduction chance, crowd and level cap, placement, awake offspring and finite retries');
{
 // Fixture definitions use real catalogue source IDs, not production activation.
 const leaderType=1000,otherType=1001,uniqueType=1002;
 const base=MONSTER_DEFINITIONS[MonsterType.Kobold];
 const mughash=ORIGINAL_MONSTER_BY_ID.get(105);
 const add=(type,race)=>MONSTER_DEFINITIONS[type]={...base,originalId:race.id,originalDepth:race.nativeDepth,originalFlags:race.flags,originalHpDice:race.hpDice,originalRarity:race.rarity,originalSleep:race.sleep};
 add(leaderType,mughash);
 add(otherType,ORIGINAL_MONSTER_BY_ID.get(91)); // nonunique Snaga, different racial type
 add(uniqueType,mughash); // deliberately duplicated source ID in test fixture, never allocated
 try {
  const l=grid(),spawner=new MonsterSpawner(),leader=new Monster(20,20,leaderType,7),members=[leader],used=new Set(['20,20','19,19']);
  const empty=(x,y)=>l.getTile(x,y)?.type===TileType.Floor&&!used.has(`${x},${y}`);
  const place=(x,y,type)=>{if(!empty(x,y))return null;used.add(`${x},${y}`);const m=new Monster(x,y,type,7);members.push(m);return m;};
  withRandom(rng(11),()=>spawner.addCompanions(l,leader,Math.random,empty,place));
  assert(members.length>2);assert(!members.some(m=>m.x===19&&m.y===19));
  assert.equal(new Set(members.map(m=>`${m.x},${m.y}`)).size,members.length);
  for(const m of members.slice(1)){const race=ORIGINAL_MONSTER_BY_ID.get(MONSTER_DEFINITIONS[m.type].originalId);assert.equal(race.sourceTypes[0],mughash.sourceTypes[0]);assert(race.nativeDepth<=7);assert(!race.flags.includes('UNIQUE'));}
  assert(members.some(m=>Math.max(Math.abs(m.x-20),Math.abs(m.y-20))>3),'ESCORTS groups should extend from their root');
  // Isolated leader has no valid empty spaces: no escort allocation attempts.
  let calls=0;spawner.addCompanions(l,leader,rng(2),()=>false,()=>{calls++;return null;});assert.equal(calls,0);
 } finally {delete MONSTER_DEFINITIONS[leaderType];delete MONSTER_DEFINITIONS[otherType];delete MONSTER_DEFINITIONS[uniqueType];}
}
console.log('PASS racial escort filtering, groups, blocked cells and uniqueness');
{
 const loot=new LootSystem(),w=ORIGINAL_WEAPON_KINDS.find(k=>k.sourceId===43),a=ORIGINAL_ARMOR_KINDS.find(k=>k.sourceId===91);
 assert(ORIGINAL_GOOD_KIND_IDS.has(w.sourceId));assert(!ORIGINAL_GOOD_KIND_IDS.has(30));assert(!ORIGINAL_GOOD_KIND_IDS.has(15));
 assert.equal(originalMagicBonus(5,0,max),3);assert.equal(originalQualityBonus(0,'good',max),8);
 for(let seed=1;seed<=200;seed++){
  const kind=selectOriginalObjectKind(17,rng(seed),k=>ORIGINAL_GOOD_KIND_IDS.has(k.id));assert(ORIGINAL_GOOD_KIND_IDS.has(kind.id));
  const item=createOriginalWeaponKind(w,7,rng(seed),'good');assert(item.toHit>w.toHit);assert(item.damage.bonus>w.toDamage);
  const armor=createOriginalArmorKind(a,7,rng(seed),'great');assert(armor.defense>a.armor);
 }
 let supported=0,unsupported=0;
 for(let seed=1;seed<=100;seed++){
  const item=loot.generateOriginalAllocatedItem(7,rng(seed),'good');
  if(item){supported++;assert([ItemType.Weapon,ItemType.Armor].includes(item.type));assert(ORIGINAL_GOOD_KIND_IDS.has(item.originalKindId));}else unsupported++;
 }
 assert(supported>0&&unsupported>0); // unsupported categories are not rerolled
 let items=0;for(let seed=1;seed<=30;seed++)withRandom(rng(seed),()=>{const drops=loot.generateLoot(5,MonsterType.Bullroarer);assert.equal(drops.gold,0);items+=drops.items.length;for(const item of drops.items){assert(ORIGINAL_GOOD_KIND_IDS.has(item.originalKindId));assert(item.type!==ItemType.Consumable);}});assert(items>0);
}
console.log('PASS source quality-kind filter, positive good/great enchantments, unsupported outcomes and Bullroarer rewards');
{
 const r=createRuntime(42);
 try {
  const g=r.game,p=g.player;for(let y=23;y<=28;y++)for(let x=23;x<=28;x++)g.level.setTileType(x,y,TileType.Floor);
  p.x=27;p.y=27;g.activePlayerStep=null;
  const parent=new Monster(25,25,MonsterType.GiantWhiteMouse);g.monsters.splice(0,g.monsters.length,parent);g.monsterRenderers.initialize(g.monsters,g.level,p);
  withRandom(min,()=>{for(let i=0;i<10;i++)g.updateMonsters();});
  assert.equal(g.monsters.length,2);const child=g.monsters[1];assert(child.originalReproduced);assert.equal(child.originalSleep,0);assert.deepEqual([parent.x,parent.y],[25,25]);assert(g.monsterRenderers.renderers.has(child));
  // Force a treasure-bearing race as a fixture to prove the spawned flag,
  // rather than its naturally empty drop flags, suppresses all generation.
  const original=g.groundItemSystem.lootSystem.generateLoot;let calls=0;
  g.groundItemSystem.lootSystem.generateLoot=()=>{calls++;return {gold:99,items:[]};};
  try{g.groundItemSystem.drop(child,1);assert.equal(calls,0);g.groundItemSystem.drop(parent,1);assert.equal(calls,1);}finally{g.groundItemSystem.lootSystem.generateLoot=original;}
  child.takeDamage(child.health);g.updateMonsters();assert(!g.monsters.includes(child));assert(!g.monsterRenderers.renderers.has(child));
 }finally{r.dispose();}
}
console.log('PASS production action consumption, offspring renderer, death cleanup and no offspring treasure');
