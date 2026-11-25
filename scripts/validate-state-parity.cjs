/* M2.13: compare full simulator checkpoint traces under identical seeds.
 * This is a replay/state-integrity test, NOT independent Game.updateRealtime parity.
 */
if (require.main === module) require('./validation/console-status.cjs').installValidationConsole(__filename);
const fs=require('node:fs'),path=require('node:path'),cp=require('node:child_process');
const root=path.resolve(__dirname,'..'),dir=path.join(root,'simulation-results','state-parity-validation');
fs.mkdirSync(dir,{recursive:true});
const args=process.argv.slice(2);const get=(name,def)=>{const i=args.indexOf('--'+name);return i<0?def:Number(args[i+1]);};
const runs=get('runs',5),depth=get('max-depth',3),seed=get('seed',12345);
if(!Number.isInteger(runs)||runs<1||runs>30||!Number.isInteger(depth)||depth<2||depth>20||!Number.isSafeInteger(seed)||seed<0)throw Error('Invalid arguments');
const checks=[];let firstMismatch=null;const check=(name,ok,details)=>checks.push({name,status:ok?'PASS':'FAIL',details});
function execute(label,scenario){
 const dest=path.join(dir,label),cmd=[path.join(__dirname,'simulate-dungeon.cjs'),'--runs',String(runs),'--max-depth',String(depth),'--seed',String(seed),'--detailed-runs',String(runs),'--scenario',scenario,'--state-checkpoints','yes','--out',dest];
 const p=cp.spawnSync(process.execPath,cmd,{encoding:'utf8',maxBuffer:16*1024*1024});
 if(p.status!==0)throw Error(`${label}: ${(p.stderr||p.stdout).slice(-3000)}`);
 return fs.readFileSync(path.join(dest,'events.jsonl'),'utf8').trim().split('\n').filter(Boolean).map(JSON.parse);
}
let normal,repeat,forced,error;
try{normal=execute('normal','normal');repeat=execute('replay','normal');forced=execute('forced','forced-stair');}
catch(e){error=String(e.stack||e);check('Simulator executes normal/replay/forced scenarios',false,error);}
if(!error){
 const a=normal.filter(e=>e.kind==='state-checkpoint'),b=repeat.filter(e=>e.kind==='state-checkpoint'),f=forced.filter(e=>e.kind==='state-checkpoint');
 check('Checkpoint coverage: normal',a.length>=runs*3,{count:a.length,minimum:runs*3});
 check('Checkpoint coverage: forced',f.length>=runs*3,{count:f.length,minimum:runs*3});
 const n=Math.max(a.length,b.length);for(let i=0;i<n;i++)if(JSON.stringify(a[i])!==JSON.stringify(b[i])){firstMismatch={index:i,expected:a[i]||null,actual:b[i]||null};break;}
 check('Full checkpoint replay identical',!firstMismatch,{compared:a.length,firstMismatch});
 let invalid=null,invalidTime=null,invalidPhase=null;const phases=new Set(['depth-enter','before-input','after-action','depth-exit']);
 for(const [label,events] of [['normal',normal],['forced',forced]]){
  let last=new Map();for(const e of events){if(e.kind!=='state-checkpoint')continue;
   const prev=last.get(e.run);if(prev&&e.elapsedMs<prev.elapsedMs&&!invalidTime)invalidTime={label,previous:prev,current:e};last.set(e.run,e);
   if(!phases.has(e.phase)&&!invalidPhase)invalidPhase={label,event:e};
   const p=e.position;
   if(!invalid&&(!p||!Number.isInteger(p.x)||!Number.isInteger(p.y)||!Array.isArray(e.monsters)||e.alive!==e.monsters.filter(m=>!m.dead).length||e.hp>e.maxHp||e.hp<0||!Number.isFinite(e.xp)||!Number.isFinite(e.gold)||e.gold<0))invalid={label,event:e};
  }
 }
 check('Snapshot state invariants',!invalid,invalid);
 check('Snapshot clock monotonic',!invalidTime,invalidTime);
 check('Snapshot phases recognized',!invalidPhase,invalidPhase);
 const byRun=new Map();for(const e of forced){if(!byRun.has(e.run))byRun.set(e.run,[]);byRun.get(e.run).push(e);}
 const bad=[];let completed=0,terminal=0;
 for(let r=0;r<runs;r++){
  const es=byRun.get(r)||[];const entered=es.filter(e=>e.kind==='depth-enter');
  const stairs=es.filter(e=>e.kind==='stair-down');
  const transitions=entered.filter(e=>e.depth>1);
  completed+=transitions.length;terminal+=stairs.length-transitions.length;
  if(entered.length!==depth||transitions.length!==depth-1||stairs.length!==depth)bad.push({run:r,entries:entered.length,stairs:stairs.length,transitions:transitions.length});
 }
 check('Controlled depth transitions observed and counted separately',bad.length===0,{completed,terminalStairEvents:terminal,bad});
 const equipment=normal.filter(e=>e.kind==='equipment-change');
 check('Equipment changes explicitly classified',true,{status:equipment.length?'OBSERVED':'NOT TESTED',count:equipment.length});
}
const passed=checks.filter(c=>c.status==='PASS').length,failed=checks.length-passed;
const report={milestone:'M2.13',status:failed?'FAIL':'PARTIAL PASS — NOT FULL GAME PARITY',runs,depth,seed,passed,failed,checks,firstMismatch,coverage:{independentGameStateComparison:'NOT TESTED',fullGameLoadLevel:'NOT TESTED',naturalEquipment:normal&&normal.some(e=>e.kind==='equipment-change')?'OBSERVED':'NOT TESTED',naturalStairs:normal&&normal.some(e=>e.kind==='stair-down')?'OBSERVED':'NOT TESTED'}};
fs.writeFileSync(path.join(dir,'report.json'),JSON.stringify(report,null,2));
fs.writeFileSync(path.join(dir,'README.txt'),'This validator compares state checkpoints in two runs of the same simulator and checks forced depth-loop transitions. It does NOT independently execute Game or certify gameplay parity.\n');
const zip=dir+'.zip';let z;
if(process.platform==='win32'){const q=s=>s.replace(/'/g,"''");z=cp.spawnSync('powershell.exe',['-NoProfile','-Command',`Compress-Archive -Path '${q(path.join(dir,'*'))}' -DestinationPath '${q(zip)}' -Force`],{encoding:'utf8'});}
else z=cp.spawnSync('python3',['-c','import os,sys,zipfile; d,z=sys.argv[1:]; a=zipfile.ZipFile(z,"w",zipfile.ZIP_DEFLATED); [(a.write(os.path.join(r,f),os.path.relpath(os.path.join(r,f),d))) for r,_,files in os.walk(d) for f in files]; a.close()',dir,zip],{encoding:'utf8'});
if(z.status!==0)throw Error('ZIP failed: '+z.stderr);
console.log(JSON.stringify({status:report.status,passed,failed,coverage:report.coverage},null,2));console.log('UPLOAD THIS FILE: '+zip);if(failed)process.exitCode=1;
