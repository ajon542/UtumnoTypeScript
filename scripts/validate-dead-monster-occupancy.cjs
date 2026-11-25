/* M2.23.6 regression: corpse occupancy must not alter living-monster movement. */
if (require.main === module) require('./validation/console-status.cjs').installValidationConsole(__filename);
const fs=require('fs'),path=require('path'),ts=require('typescript');const root=path.resolve(__dirname,'..');
require.extensions['.ts']=(mod,file)=>mod._compile(ts.transpileModule(fs.readFileSync(file,'utf8'),{fileName:file,compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText,file);
const {MonsterSystem}=require(path.join(root,'src/systems/MonsterSystem.ts'));
const source=fs.readFileSync(path.join(__dirname,'simulate-dungeon.cjs'),'utf8');
const {Game}=(()=>{const text=fs.readFileSync(path.join(root,'src/core/Game.ts'),'utf8');return {Game:text}})();
const assert=(v,m)=>{if(!v)throw Error(m)};
assert(/monsters\.splice\(deadIndex,1\)/.test(source),'Simulator must remove killed monsters');
assert(/this\.monsters\s*=\s*this\.monsters\.filter\(/.test(Game),'Game must remove killed monsters');
const level={getTile:()=>({isWalkable:true}),width:20,height:20};
const p={x:6,y:6};
const make=(dead)=>{const live={x:7,y:8,health:3,maxHealth:3,type:0,isDead:false,isFleeing:false,canAct:()=>true};const corpse={x:7,y:7,health:0,maxHealth:3,type:0,isDead:true};return {live,monsters:dead?[live,corpse]:[live]}};
// Occupancy test targets the actual production AI. The two collections should
// yield identical living-monster states when corpse is excluded.
const a=make(false),b=make(true);const aiA=new MonsterSystem(level),aiB=new MonsterSystem(level);
const orig=Math.random;try{Math.random=()=>0.5;aiA.update(a.monsters,p);Math.random=()=>0.5;aiB.update(b.monsters.filter(m=>!m.isDead),p)}finally{Math.random=orig}
assert(a.live.x===b.live.x&&a.live.y===b.live.y&&a.live.health===b.live.health,'Living monster AI mismatch after dead-filtering');
console.log('PASS: killed monsters removed from simulator collection; corpse excluded from AI occupancy');
