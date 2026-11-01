/* M2.9: executable timing parity checks against production InputSystem,
 * PlayerCombatSystem and Player; source contract checks for Game.updateRealtime.
 * This deliberately reports mismatches, not a false full-game certification. */
'use strict';
const fs=require('node:fs'),path=require('node:path'),cp=require('node:child_process');
const root=path.resolve(__dirname,'..');
const ts=require('typescript');
require.extensions['.ts']=(mod,file)=>mod._compile(ts.transpileModule(fs.readFileSync(file,'utf8'),{fileName:file,compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText,file);
const load=p=>require(path.join(root,'src',p));
const checks=[], observations={};
function check(name,ok,details){checks.push({name,status:ok?'PASS':'FAIL',details});}
const originalWindow=global.window;
const listeners={};global.window={addEventListener:(k,f)=>{listeners[k]=f;}};
try {
 const {InputSystem}=load('systems/InputSystem.ts');
 const app={canvas:{addEventListener(){}}},world={};
 const inputs=new InputSystem(app,world,()=>null,()=>true,()=>{});
 let elapsed=0;const actions=[];
 inputs.hasCombatTarget=()=>true;
 for(let i=0;i<30;i++){
   inputs.update(50,true,()=>{},()=>actions.push(elapsed+50));elapsed+=50;
 }
 observations.inputActionTimesMs=actions;
 check('Production InputSystem first action occurs on first update',actions[0]===50,actions);
 check('Production InputSystem repeats every 150ms at 50ms frame size',actions.every((t,i)=>t===50+i*150),actions);
 const {PlayerCombatSystem}=load('systems/PlayerCombatSystem.ts');
 const combat=new PlayerCombatSystem({drop(){}});
 // Inspect private TS field at runtime (TS private is ordinary JS property).
 combat.attackCooldown=500;
 combat.update(150);check('Production combat cooldown decreases by elapsed time',combat.attackCooldown===350,combat.attackCooldown);
 combat.update(350);check('Production combat cooldown reaches zero at 500ms',combat.attackCooldown===0,combat.attackCooldown);
 const {Player}=load('entities/Player.ts');
 const player=new Player(0,0);player.health=player.maxHealth-2;
 const {PLAYER_REGENERATION_INTERVAL_MS}=load('core/GameConfig.ts');
 const frames=PLAYER_REGENERATION_INTERVAL_MS/50;
 if(Number.isInteger(frames)){
   for(let i=0;i<frames-1;i++)player.updateRegeneration(50);
   check('Production player does not regenerate before interval',player.health===player.maxHealth-2,{health:player.health,interval:PLAYER_REGENERATION_INTERVAL_MS});
   player.updateRegeneration(50);
   check('Production player regenerates at configured interval',player.health===player.maxHealth-1,{health:player.health,interval:PLAYER_REGENERATION_INTERVAL_MS});
 }else check('Regeneration interval aligns to test frame',false,{interval:PLAYER_REGENERATION_INTERVAL_MS});
 const game=fs.readFileSync(path.join(root,'src/core/Game.ts'),'utf8');
 const input=fs.readFileSync(path.join(root,'src/systems/InputSystem.ts'),'utf8');
 const sim=fs.readFileSync(path.join(__dirname,'simulate-dungeon.cjs'),'utf8');
 const update=game.match(/private updateRealtime\(deltaMs: number\): void\s*\{([\s\S]*?)\n    \}/)?.[1]||'';
 check('Game update ordering: combat, input, regeneration, monster AI',
   ['playerCombatSystem.update','input.update','player.updateRegeneration','monsterUpdateTimer +='].map(t=>update.indexOf(t)).every((n,i,a)=>n>=0&&(i===0||n>a[i-1])));
 check('Game regeneration clamps each frame to 100ms',/updateRegeneration\(Math\.min\(deltaMs,\s*100\)\)/.test(update));
 check('Game AI uses 500ms accumulator with modulo remainder',/monsterUpdateTimer\s*>=\s*500/.test(update)&&/monsterUpdateTimer\s*%=\s*500/.test(update));
 check('Production input interval remains 150ms',/movementInterval\s*=\s*150/.test(input));
 // Known discrepancies are recorded as explicit coverage, not silent passes.
 observations.simulatorInputPhase='Bot advances cooldown and clock by one frame before its first action; compared against production below.';
 observations.simulatorMonsterClock='Simulator resets monsterClock per depth; Game.loadLevel resets monsterUpdateTimer per depth. Full Game.loadLevel is not executed.';
 observations.simulatorFrameModel='Simulator supports repeated synthetic variable frame patterns, not live browser ticker deltaMS.';
 observations.simulatorClockPath=sim.includes('let remaining=actionMs-firstDt')?'Frame-first synthetic clock':'Unknown clock path';
 check('Simulator implements frame-first cooldown-before-input phase',sim.includes('combat.update(firstDt)')&&sim.includes("event('input-action'"));
 // Execute the SAME simulator entrypoint and compare its input-action trace
 // against production InputSystem for two fixed frame sizes.
 for(const frame of [50,30]){
   const appInput=new InputSystem(app,world,()=>null,()=>true,()=>{});
   appInput.hasCombatTarget=()=>true;
   const expected=[];let t=0;
   for(let i=0;i<24;i++){appInput.update(frame,true,()=>{},()=>expected.push(t+frame));t+=frame;}
   const dest=path.join(root,'simulation-results',`game-loop-validation-frame-${frame}`);
   const child=cp.spawnSync(process.execPath,[path.join(__dirname,'simulate-dungeon.cjs'),'--runs','1','--max-depth','1','--seed','12345','--detailed-runs','1','--frame-ms',String(frame),'--action-ms','150','--out',dest],{encoding:'utf8',maxBuffer:8*1024*1024});
   check(`Simulator executes with ${frame}ms frames`,child.status===0,(child.stderr||'').slice(-1000));
   if(child.status===0){
     const ev=fs.readFileSync(path.join(dest,'events.jsonl'),'utf8').trim().split('\n').filter(Boolean).map(JSON.parse);
     const actual=ev.filter(e=>e.kind==='input-action').map(e=>e.elapsedMs);
     const n=Math.min(actual.length,expected.length);
     observations[`frame${frame}ProductionMs`]=expected.slice(0,n);
     observations[`frame${frame}SimulatorMs`]=actual.slice(0,n);
     check(`Frame-first input matches production at ${frame}ms`,n>=5&&actual.slice(0,n).every((v,i)=>v===expected[i]),{compared:n,expected:expected.slice(0,8),actual:actual.slice(0,8)});
   }
 }
 // Variable frame sizes: executable production-only baseline, not simulator parity.
 const variable=[30,70,40,60,50,30,70,40,60,50];
 const variableInput=new InputSystem(app,world,()=>null,()=>true,()=>{});
 variableInput.hasCombatTarget=()=>true;
 let vt=0;const variableActions=[];
 for(let i=0;i<200;i++){const dt=variable[i%variable.length];variableInput.update(dt,true,()=>{},()=>variableActions.push(vt+dt));vt+=dt;}
 observations.variableProductionInputTimesMs=variableActions;
 check('Production InputSystem variable-frame baseline observed',variableActions.length>=2,variableActions);
 const variableDest=path.join(root,'simulation-results','game-loop-validation-variable');
 const variableChild=cp.spawnSync(process.execPath,[path.join(__dirname,'simulate-dungeon.cjs'),'--runs','1','--max-depth','1','--seed','12345','--detailed-runs','1','--frame-pattern',variable.join(','),'--action-ms','150','--out',variableDest],{encoding:'utf8',maxBuffer:8*1024*1024});
 check('Simulator executes variable frame sequence',variableChild.status===0,(variableChild.stderr||'').slice(-1500));
 if(variableChild.status===0){
   const ev=fs.readFileSync(path.join(variableDest,'events.jsonl'),'utf8').trim().split('\n').filter(Boolean).map(JSON.parse);
   const actual=ev.filter(e=>e.kind==='input-action').map(e=>e.elapsedMs);
   const n=Math.min(actual.length,variableActions.length);
   observations.variableSimulatorInputTimesMs=actual.slice(0,30);
   observations.variableProductionInputTimesMs=variableActions.slice(0,30);
   check('Variable frame input matches production for >=10 actions',n>=10&&actual.slice(0,n).every((v,i)=>v===variableActions[i]),{compared:n,expected:variableActions.slice(0,15),actual:actual.slice(0,15)});
 }

} catch(e){check('Timing harness executes production systems',false,String(e.stack||e));}
finally{if(originalWindow===undefined)delete global.window;else global.window=originalWindow;}
const coverage={inputCadence:'TESTED (production InputSystem)',combatCooldown:'TESTED (production PlayerCombatSystem)',regeneration:'TESTED (production Player)',gameLoopOrdering:'SOURCE CONTRACT ONLY',botVsProductionInputPhase:'TESTED at fixed 50ms and 30ms frames',variableFrameTiming:'SIMULATOR VS PRODUCTION INPUT SYSTEM — REPEATING 10-FRAME SEQUENCE; OTHER SYSTEMS NOT COMPARED',fullGameLoadLevel:'NOT TESTED'};
const report={milestone:'M2.11',status:checks.some(c=>c.status==='FAIL')?'FAIL':'PARTIAL PASS — NOT CERTIFIED',passed:checks.filter(c=>c.status==='PASS').length,failed:checks.filter(c=>c.status==='FAIL').length,checks,observations,coverage};
const dir=path.join(root,'simulation-results','game-loop-validation');fs.mkdirSync(dir,{recursive:true});
fs.writeFileSync(path.join(dir,'report.json'),JSON.stringify(report,null,2)+'\n');
fs.writeFileSync(path.join(dir,'README.txt'),'Production timing checks. Passing does NOT mean the simulator is frame-perfect; see coverage and observations.\n');
const archive=dir+'.zip';let z;
if(process.platform==='win32'){
 const q=s=>s.replace(/'/g,"''");z=cp.spawnSync('powershell.exe',['-NoProfile','-Command',`Compress-Archive -Path '${q(path.join(dir,'*'))}' -DestinationPath '${q(archive)}' -Force`],{encoding:'utf8'});
}else z=cp.spawnSync('python3',['-c','import os,sys,zipfile; d,z=sys.argv[1:]; a=zipfile.ZipFile(z,"w",zipfile.ZIP_DEFLATED); [(a.write(os.path.join(r,f),os.path.relpath(os.path.join(r,f),d))) for r,_,files in os.walk(d) for f in files]; a.close()',dir,archive],{encoding:'utf8'});
if(z.status!==0)throw Error('ZIP creation failed: '+z.stderr);
console.log(JSON.stringify({status:report.status,passed:report.passed,failed:report.failed,coverage},null,2));console.log('UPLOAD: '+archive);
if(report.failed)process.exitCode=1;
