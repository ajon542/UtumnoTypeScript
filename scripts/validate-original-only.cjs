#!/usr/bin/env node
'use strict';
/** M2.39.46d original-only integration smoke test. Not a renderer or full-suite substitute. */
if (require.main === module) require('./validation/console-status.cjs').installValidationConsole(__filename);
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const ts = require('typescript');
require.extensions['.ts'] = (mod, filename) => mod._compile(ts.transpileModule(
  fs.readFileSync(filename, 'utf8'), { fileName: filename, compilerOptions: {
    module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020
  }}).outputText, filename);
const load = name => require(path.join(root, 'src', name));
const gone = ['src/data/OriginalMonsterMode.ts', 'src/dungeon/DungeonGenerator.ts',
  'src/data/MonsterPlacementConfig.ts', 'scripts/simulate.cjs'];
for(const rel of gone) assert.equal(fs.existsSync(path.join(root, rel)), false,
  `${rel} should have been removed; run apply-M2.39.46d.ps1 after extracting`);
for(const dir of ['src']){
 const walk = d => {for(const entry of fs.readdirSync(d,{withFileTypes:true})){
   const file=path.join(d,entry.name);
   if(entry.isDirectory())walk(file);
   else if(file.endsWith('.ts')) assert.doesNotMatch(fs.readFileSync(file,'utf8'),
      /\b(?:setOriginalMonsterMode|isOriginalMonsterMode|originalMonsters|originalMode)\b/,file);
 }};
 walk(path.join(root,dir));
}
const {MonsterType,MONSTER_DEFINITIONS} = load('data/MonsterConfig.ts');
const {Monster} = load('entities/Monster.ts');
const {rollMonsterType} = load('data/MonsterSpawnSelection.ts');
const {OriginalDungeonLayout,ORIGINAL_DUNGEON_WIDTH,ORIGINAL_DUNGEON_HEIGHT} = load('dungeon/OriginalDungeonLayout.ts');
const {MonsterSpawner} = load('systems/MonsterSpawner.ts');
const {createStartingPlayer} = load('systems/PlayerCreationSystem.ts');
const {generateShopInventory, SHOP_DEFINITIONS} = load('shops/ShopConfig.ts');
const {CombatSystem} = load('systems/CombatSystem.ts');
const ids = Object.values(MonsterType).filter(x=>typeof x==='number');
assert(ids.length>10, 'Imported AngbandPlus roster must be active');
assert.equal(MonsterType.GreyMold,3, 'Keep imported monster enum IDs stable');
for(const race of ids){
 const data=MONSTER_DEFINITIONS[race];
 assert(data && Number.isInteger(data.originalId) && data.originalHpDice,
   `Original data missing for ${MonsterType[race]}`);
}
const monsterRace = rollMonsterType(1,()=>0.22);
assert(MONSTER_DEFINITIONS[monsterRace].originalId!==undefined);
const monster = new Monster(5,5,monsterRace,1);
assert(monster.maxHealth>0 && monster.originalExperienceNumerator!==undefined);
const player=createStartingPlayer(10,10);
assert.equal(player.level,1);
assert.equal(player.gold,100);
assert(player.inventory.some(item=>item.name==='Broadsword'));
for(const shop of SHOP_DEFINITIONS) assert(generateShopInventory(shop).length>0,
  `Empty shop: ${shop.name}`);
const level=new OriginalDungeonLayout().generate(ORIGINAL_DUNGEON_WIDTH,ORIGINAL_DUNGEON_HEIGHT,1);
assert.equal(level.width,198);
assert.equal(level.height,66);
const spawner = new MonsterSpawner();
const monsters = spawner.spawn(level,10,10);
assert(monsters.length>0,'Expected source monster population');
assert(monsters.every(m => MONSTER_DEFINITIONS[m.type].originalId!==undefined));
const combat = new CombatSystem();
assert.equal(typeof combat.attack(player,monster),'boolean');
const startup=fs.readFileSync(path.join(root,'src/index.ts'),'utf8');
assert.doesNotMatch(startup,/originalMonsters|OriginalMonsterMode/);
console.log('PASS original-only: startup, roster IDs, race data, spawn allocation, dungeon 198x66, Warrior kit, shops and combat');
