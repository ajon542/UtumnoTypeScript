/* Utumno Balance Lab: controlled behavioural checks using actual production classes.
 * No game source modifications. Does not certify full dungeon-bot parity.
 */
const fs=require('node:fs'),path=require('node:path'),cp=require('node:child_process'),assert=require('node:assert/strict');
const ts=require('typescript');
require.extensions['.ts']=(m,f)=>m._compile(ts.transpileModule(fs.readFileSync(f,'utf8'),{fileName:f,compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText,f);
const root=path.resolve(__dirname,'..'),load=p=>require(path.join(root,'src',p));
const {Player}=load('entities/Player.ts'),{Monster,MonsterType}=load('entities/Monster.ts'),{DungeonLevel}=load('dungeon/DungeonLevel.ts'),{TileType}=load('dungeon/Tile.ts');
const {MovementSystem}=load('systems/MovementSystem.ts'),{MonsterSystem}=load('systems/MonsterSystem.ts'),{PlayerCombatSystem}=load('systems/PlayerCombatSystem.ts'),{GroundItemSystem}=load('systems/GroundItemSystem.ts'),{getStairTransition}=load('systems/StairInteractionSystem.ts');
const {PLAYER_REGENERATION_INTERVAL_MS}=load('core/GameConfig.ts');
const out=path.resolve(process.argv.includes('--out')?process.argv[process.argv.indexOf('--out')+1]:path.join(root,'simulation-results','gameplay-validation'));
fs.mkdirSync(out,{recursive:true});
const records=[],trace=[];const originalLog=console.log;console.log=()=>{};
const noRender={add(){},remove(){},clear(){},updateVisibility(){}};
function test(name,fn){try{const details=fn();records.push({name,status:'PASS',details});}catch(e){records.push({name,status:'FAIL',error:e.stack||String(e)});}}
function level(){const l=new DungeonLevel(12,12,1);for(let y=2;y<=9;y++)for(let x=2;x<=9;x++)l.setTileType(x,y,TileType.Floor);return l;}
try{
 test('Movement blocks walls and boundaries',()=>{const l=level(),p=new Player(2,2),m=new MovementSystem(l);assert.equal(m.move(p,-1,0),false);assert.deepEqual([p.x,p.y],[2,2]);assert.equal(m.move(p,1,0),true);assert.deepEqual([p.x,p.y],[3,2]);return {position:[p.x,p.y]};});
 test('Movement rejects stair opening',()=>{const l=level(),p=new Player(3,5),m=new MovementSystem(l);l.setTileType(5,5,TileType.StairsDown);assert.equal(m.move(p,1,0),false);assert.deepEqual([p.x,p.y],[3,5]);return {position:[p.x,p.y]};});
 test('Combat cooldown and kill XP via production combat',()=>{const p=new Player(3,3),monster=new Monster(4,3,MonsterType.Rat,1),ground=new GroundItemSystem(noRender),combat=new PlayerCombatSystem(ground);const hp=monster.health;combat.attack(p,monster,1);assert.equal(monster.health,hp-1);assert.equal(combat.attack(p,monster,1),false);assert.equal(monster.health,hp-1);combat.update(499);combat.attack(p,monster,1);assert.equal(monster.health,hp-1);combat.update(1);combat.attack(p,monster,1);assert.equal(monster.health,hp-2);combat.update(500);assert.equal(combat.attack(p,monster,1),true);assert.equal(monster.isDead,true);assert.equal(p.experience,monster.experienceReward);trace.push({test:'combat',hits:monster.hitsTaken,xp:p.experience});return {hits:monster.hitsTaken,xp:p.experience};});
 test('Ground loot pickup transfers items and gold exactly once',()=>{const p=new Player(4,4),ground=new GroundItemSystem(noRender),monster=new Monster(4,4,MonsterType.Rat,1);const random=Math.random;Math.random=()=>0;try{ground.drop(monster,1);const first=ground.pickup(p,1);assert.ok(first,'Expected deterministic nonempty loot drop');assert.equal(p.gold,first.gold);assert.equal(p.inventory.length,first.items.length);assert.equal(ground.pickup(p,1),null);return {gold:first.gold,items:first.items.map(x=>x.name)};}finally{Math.random=random;}});
 test('Regeneration interval and 100ms frame stepping',()=>{const p=new Player(3,3);p.takeDamage(2);const before=p.health;const frames=Math.floor((PLAYER_REGENERATION_INTERVAL_MS-100)/100);for(let i=0;i<frames;i++)p.updateRegeneration(100);assert.equal(p.health,before);p.updateRegeneration(100);assert.equal(p.health,before+1);return {intervalMs:PLAYER_REGENERATION_INTERVAL_MS,recovered:1};});
 test('Monster action interval in 500ms AI ticks',()=>{const l=level(),p=new Player(4,4),rat=new Monster(5,4,MonsterType.Rat,1),ai=new MonsterSystem(l);const before=p.health;ai.update([rat],p);const first=before-p.health;assert.ok(first>0);ai.update([rat],p);assert.equal(p.health,before-first);ai.update([rat],p);assert.equal(p.health,before-first*2);return {damagePerHit:first,ratActionInterval:rat.actionInterval};});
 test('Stair interaction rules',()=>{assert.equal(getStairTransition(TileType.StairsDown,1),'down');assert.equal(getStairTransition(TileType.StairsUp,1),'up');assert.equal(getStairTransition(TileType.StairsUp,0),null);assert.equal(getStairTransition(TileType.Floor,1),null);return {depth1Down:'down',townUp:null};});
}finally{console.log=originalLog;}
const unresolved=[
 {area:'Real-time input scheduling',status:'NOT VERIFIED',reason:'Bot still assumes 500ms per decision rather than driving actual game frame loop'},
 {area:'End-to-end stair transitions',status:'NOT VERIFIED',reason:'Stair rule is tested, but bot uses heuristic depth advancement'},
 {area:'Bot movement policy',status:'NOT VERIFIED',reason:'Production tile movement tested; bot targeting and collision with dynamic actors not certified'},
 {area:'Full dungeon loot/chest integration',status:'NOT VERIFIED',reason:'Ground pickup tested in isolation; full playthrough equipment and chest sequencing not certified'},
 {area:'Human play equivalence',status:'NOT VERIFIED',reason:'Full-clear strategy is not a calibrated human player'}
];
const passed=records.filter(x=>x.status==='PASS').length,failed=records.length-passed;
const report={mode:'controlled-production-mechanics-validation-v1',status:failed?'FAIL':'PARTIAL PASS — FULL SIMULATOR NOT CERTIFIED',passed,failed,checks:records,unresolved};
fs.writeFileSync(path.join(out,'validation.json'),JSON.stringify(report,null,2)+'\n');fs.writeFileSync(path.join(out,'trace.jsonl'),trace.map(x=>JSON.stringify(x)).join('\n')+'\n');
fs.writeFileSync(path.join(out,'README.txt'),'Controlled production-class behaviour checks. PASS does NOT mean full simulation parity. See unresolved in validation.json.\n');
const archive=out+'.zip';let result;
if(process.platform==='win32'){
 const quote=s=>s.replace(/'/g,"''");result=cp.spawnSync('powershell.exe',['-NoProfile','-Command',`Compress-Archive -Path '${quote(path.join(out,'*'))}' -DestinationPath '${quote(archive)}' -Force`],{encoding:'utf8'});
}else result=cp.spawnSync('python3',['-c','import os,sys,zipfile; d,z=sys.argv[1:]; a=zipfile.ZipFile(z,"w",zipfile.ZIP_DEFLATED); [(a.write(os.path.join(r,f),os.path.relpath(os.path.join(r,f),d))) for r,_,files in os.walk(d) for f in files]; a.close()',out,archive],{encoding:'utf8'});
if(result.status!==0||!fs.existsSync(archive))throw Error('Could not ZIP results: '+(result.stderr||result.error||''));
console.log(JSON.stringify({status:report.status,passed,failed,unresolved:unresolved.length},null,2));console.log('UPLOAD THIS FILE: '+archive);
if(failed)process.exitCode=1;
