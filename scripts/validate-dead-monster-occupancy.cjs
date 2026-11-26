/* M2.23.6 regression: corpse occupancy must not alter living-monster movement. */
if (require.main === module) require('./validation/console-status.cjs').installValidationConsole(__filename);
const fs=require('fs'),path=require('path'),ts=require('typescript');const root=path.resolve(__dirname,'..');
require.extensions['.ts']=(mod,file)=>mod._compile(ts.transpileModule(fs.readFileSync(file,'utf8'),{fileName:file,compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText,file);
const {MonsterSystem}=require(path.join(root,'src/systems/MonsterSystem.ts'));
const source=fs.readFileSync(path.join(__dirname,'simulate-dungeon.cjs'),'utf8');
const {createRuntime,modules}=require('./survival/headless-runtime.cjs');
const assert=(v,m)=>{if(!v)throw Error(m)};
assert(/monsters\.splice\(deadIndex,1\)/.test(source),'Simulator must remove killed monsters');
const runtime=createRuntime(12345);try{
 const g=runtime.game, corpse=g.monsters[0];assert(corpse,'Expected a real dungeon monster');
 corpse.takeDamage(corpse.health);const shared=g.monsters;
 g.updateMonsters();assert(g.monsters===shared&&!shared.includes(corpse),'Game must remove killed monsters from the shared live collection');
}finally{runtime.dispose();}
const {DungeonLevel}=require('../src/dungeon/DungeonLevel.ts');
const {Monster}=require('../src/entities/Monster.ts');
const {Player}=require('../src/entities/Player.ts');
const level=new DungeonLevel(20,20,1);
for(const row of level.tiles)for(const tile of row)tile.type=modules.TileType.Floor;
const p=new Player(7,5);
const make=(dead)=>{const live=new Monster(7,8,modules.MonsterType.SmallKobold,1);live.health=live.maxHealth;live.canAct=()=>true;const corpse=new Monster(7,7,modules.MonsterType.SmallKobold,1);corpse.takeDamage(corpse.health);return {live,monsters:dead?[live,corpse]:[live]}};
// Pass the corpse into AI, not a prefiltered collection, to catch occupancy bugs.
const orig=Math.random;let a,b;try{Math.random=()=>0.5;a=make(false);b=make(true);new MonsterSystem(level).update(a.monsters,p);new MonsterSystem(level).update(b.monsters,p)}finally{Math.random=orig}
assert(a.live.x!==7||a.live.y!==8,'Fixture must exercise actual monster movement');
assert(a.live.x===b.live.x&&a.live.y===b.live.y&&a.live.health===b.live.health,'Living monster AI mismatch after dead-filtering');
console.log('PASS: killed monsters removed from simulator collection; corpse excluded from AI occupancy');
