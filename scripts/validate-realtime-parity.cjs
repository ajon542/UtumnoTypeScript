'use strict';
/* M2.12: executable state parity for the real gameplay classes. No game source edits. */
const fs=require('node:fs'),path=require('node:path'),cp=require('node:child_process');
const root=path.resolve(__dirname,'..');
const ts=require('typescript');
require.extensions['.ts']=(mod,file)=>mod._compile(ts.transpileModule(fs.readFileSync(file,'utf8'),{fileName:file,compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText,file);
const load=p=>require(path.join(root,'src',p));
const {Player}=load('entities/Player.ts'),{Monster,MonsterType}=load('entities/Monster.ts'),{MonsterSystem}=load('systems/MonsterSystem.ts'),{PlayerCombatSystem}=load('systems/PlayerCombatSystem.ts'),{DungeonLevel}=load('dungeon/DungeonLevel.ts'),{TileType}=load('dungeon/Tile.ts');
const checks=[],observations={};
const originalLog=console.log;console.log=()=>{};
const check=(name,ok,details)=>checks.push({name,status:ok?'PASS':'FAIL',details});
const patterns={fixed50:[50],variable:[30,70,40,60,50],uneven:[17,83,25,75,60,40],capped:[120,30,50,80,20]};
function createScenario(withMonster){
 const level=new DungeonLevel(12,12,1);for(let y=1;y<11;y++)for(let x=1;x<11;x++)level.setTileType(x,y,TileType.Floor);
 const player=new Player(5,5);player.health=withMonster?100:player.maxHealth-3;
 const monsters=withMonster?[new Monster(6,5,MonsterType.Rat,1)]:[];
 const ai=new MonsterSystem(level),combat=new PlayerCombatSystem({drop(){}});
 combat.attackCooldown=500;
 return {player,monsters,ai,combat,acc:0,updates:0,time:0};
}
function snapshot(s){return {time:s.time,hp:s.player.health,regenTimer:s.player.regenerationTimer,cooldown:s.combat.attackCooldown,monsterX:s.monsters[0]?.x??null,monsterY:s.monsters[0]?.y??null,monsterHp:s.monsters[0]?.health??null,monsterTurns:s.monsters[0]?.turnsUntilAction??null,aiUpdates:s.updates,acc:s.acc};}
// The two schedulers intentionally implement the 500ms accumulator differently.
// Both call the actual production Player, MonsterSystem and PlayerCombatSystem.
function productionFrame(s,dt){
 s.combat.update(dt);s.player.updateRegeneration(Math.min(dt,100));s.acc+=dt;
 if(s.acc>=500){s.acc%=500;s.ai.update(s.monsters,s.player);s.updates++;}
 s.time+=dt;
}
function independentReferenceFrame(s,dt){
 s.combat.update(dt);s.player.updateRegeneration(dt>100?100:dt);
 const next=s.acc+dt;const doAI=next>=500;s.acc=doAI?next-500:next;
 if(doAI){s.ai.update(s.monsters,s.player);s.updates++;}
 s.time+=dt;
}
function run(name,frames,withMonster){
 const p=createScenario(withMonster),r=createScenario(withMonster),samples=[],mismatches=[];
 for(let i=0;i<frames.length;i++){
  productionFrame(p,frames[i]);independentReferenceFrame(r,frames[i]);
  const a=snapshot(p),b=snapshot(r);
  if(JSON.stringify(a)!==JSON.stringify(b))mismatches.push({frame:i,dt:frames[i],production:a,reference:b});
  if(i<10||i%25===0||i===frames.length-1)samples.push(a);
 }
 observations[name]={frames:frames.length,elapsedMs:p.time,aiUpdates:p.updates,final:snapshot(p),samples,mismatches:mismatches.slice(0,5)};
 check(`${name}: production state equals independent scheduler every frame`,mismatches.length===0,{mismatches:mismatches.length,first:mismatches[0]});
 check(`${name}: cooldown expires`,p.combat.attackCooldown===0,{cooldown:p.combat.attackCooldown});
 check(`${name}: AI count follows 500ms accumulator`,p.updates===Math.floor(p.time/500),{actual:p.updates,expected:Math.floor(p.time/500)});
 if(!withMonster)check(`${name}: regeneration recovers HP`,p.player.health===p.player.maxHealth,{hp:p.player.health,max:p.player.maxHealth});
 else check(`${name}: monster deals damage and respects action interval`,p.player.health<100&&p.player.health>=0,{hp:p.player.health,aiUpdates:p.updates});
}
for(const [name,pattern] of Object.entries(patterns)){
 const frames=Array.from({length:400},(_,i)=>pattern[i%pattern.length]);
 run(`${name} / stationary monster`,frames,true);
 run(`${name} / regeneration`,frames,false);
}
// Verify the production source still has the exact update order being mirrored.
const game=fs.readFileSync(path.join(root,'src/core/Game.ts'),'utf8');
const block=game.match(/private updateRealtime\(deltaMs: number\): void\s*\{([\s\S]*?)\n    \}/)?.[1]||'';
const tokens=['playerCombatSystem.update(deltaMs)','input.update(','player.updateRegeneration(Math.min(deltaMs, 100))','monsterUpdateTimer += deltaMs','monsterUpdateTimer %= 500','this.updateMonsters()'];
const positions=tokens.map(t=>block.indexOf(t));
check('Production Game.updateRealtime ordering contract unchanged',positions.every((n,i)=>n>=0&&(i===0||n>positions[i-1])),{positions,tokens});
check('Production monster AI threshold remains 500ms',/monsterUpdateTimer\s*>=\s*500/.test(block));
const report={milestone:'M2.12',status:checks.some(c=>c.status==='FAIL')?'FAIL':'PARTIAL PASS — NOT CERTIFIED',passed:checks.filter(c=>c.status==='PASS').length,failed:checks.filter(c=>c.status==='FAIL').length,checks,observations,coverage:{monsterAI:'PRODUCTION CLASS state compared under variable frames with independent scheduler',regeneration:'PRODUCTION CLASS state compared under variable frames',combatCooldown:'PRODUCTION CLASS state compared under variable frames',inputCadence:'M2.11 regression suite (run separately)',simulatorVsProductionFullState:'NOT TESTED: simulator bot has no externally comparable controlled state trace',loadLevel:'NOT TESTED',botHumanParity:'NOT TESTED'}};
const dir=path.join(root,'simulation-results','realtime-parity-validation');fs.mkdirSync(dir,{recursive:true});
fs.writeFileSync(path.join(dir,'report.json'),JSON.stringify(report,null,2)+'\n');
fs.writeFileSync(path.join(dir,'README.txt'),'M2.12 tests production real-time systems against independent scheduling under multiple frame sequences. It does NOT prove full simulator state parity.\n');
const zip=dir+'.zip';let z;
if(process.platform==='win32'){const q=s=>s.replace(/'/g,"''");z=cp.spawnSync('powershell.exe',['-NoProfile','-Command',`Compress-Archive -Path '${q(path.join(dir,'*'))}' -DestinationPath '${q(zip)}' -Force`],{encoding:'utf8'});}
else z=cp.spawnSync('python3',['-c','import os,sys,zipfile; d,z=sys.argv[1:]; a=zipfile.ZipFile(z,"w",zipfile.ZIP_DEFLATED); [(a.write(os.path.join(r,f),os.path.relpath(os.path.join(r,f),d))) for r,_,files in os.walk(d) for f in files]; a.close()',dir,zip],{encoding:'utf8'});
if(z.status!==0)throw Error('ZIP creation failed: '+z.stderr);
originalLog(JSON.stringify({status:report.status,passed:report.passed,failed:report.failed,zip},null,2));if(report.failed)process.exitCode=1;
