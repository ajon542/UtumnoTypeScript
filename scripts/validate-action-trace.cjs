/* M2.22 — audit decisions produced by the REAL simulator, not fabricated actions.
   A trace-integrity prerequisite for future headless Game action replay.
   Does NOT certify simulator-vs-Game parity. */
if (require.main === module) require('./validation/console-status.cjs').installValidationConsole(__filename);
const fs=require('fs'),path=require('path'),cp=require('child_process');
const root=path.resolve(__dirname,'..');
const args=process.argv;
const n=(k,d,min,max)=>{const i=args.indexOf('--'+k),v=i<0?d:Number(args[i+1]);if(!Number.isSafeInteger(v)||v<min||v>max)throw Error('Invalid --'+k);return v};
const runs=n('runs',5,1,50),maxDepth=n('max-depth',3,1,30),seed=n('seed',12345,0,4294967295),maxTicks=n('max-ticks',500,10,100000);
const sim=path.join(__dirname,'simulate-dungeon.cjs'),folder=path.join(root,'simulation-results','m222-source-trace');
const cmd=['--runs',String(runs),'--max-depth',String(maxDepth),'--seed',String(seed),'--max-ticks',String(maxTicks),'--detailed-runs',String(runs),'--state-checkpoints','yes','--out',folder];
const result=cp.spawnSync(process.execPath,[sim,...cmd],{encoding:'utf8',maxBuffer:20*1024*1024});
const dest=path.join(root,'simulation-results','action-trace-validation');fs.mkdirSync(dest,{recursive:true});
let events=[],error=null;
if(result.status!==0)error={reason:'simulator execution failed',status:result.status,stderr:result.stderr,stdout:result.stdout.slice(-3000)};
else try{events=fs.readFileSync(path.join(folder,'events.jsonl'),'utf8').split(/\r?\n/).filter(Boolean).map(JSON.parse)}catch(e){error={reason:'cannot parse simulator events',detail:String(e)}}
let checks=[],firstMismatch=null,decisions=[],checkpoints=0;
const samePosition=(a,b)=>!!a&&!!b&&a.x===b.x&&a.y===b.y;
// The most recent checkpoint is authoritative, even when multiple decisions share a tick.
function applicableCheckpoint(lastBefore,lastAfter,decision){
 const c=lastAfter&&lastAfter.run===decision.run&&lastAfter.depth===decision.depth&&lastAfter.tick===decision.tick?lastAfter:lastBefore;
 return c&&c.run===decision.run&&c.depth===decision.depth&&c.tick===decision.tick?c:null;
}
function regression(){
 const before={run:4,depth:1,tick:334,position:{x:50,y:33}};
 const after={run:4,depth:1,tick:334,position:{x:51,y:33}};
 const move={run:4,depth:1,tick:334,from:{x:50,y:33}};
 const stair={run:4,depth:1,tick:334,from:{x:51,y:33}};
 const invalid={run:4,depth:1,tick:334,from:{x:52,y:33}};
 assert('Regression: movement starts at before-input checkpoint',samePosition(move.from,applicableCheckpoint(before,null,move).position),{before,move});
 assert('Regression: same-tick stair uses after-action checkpoint',samePosition(stair.from,applicableCheckpoint(before,after,stair).position),{before,after,stair});
 assert('Regression: incorrect same-tick stair position rejected',!samePosition(invalid.from,applicableCheckpoint(before,after,invalid).position),{after,invalid});
 assert('Regression: checkpoint from earlier tick is rejected',applicableCheckpoint(before,after,{run:4,depth:1,tick:335})===null,{});
}
regression();
function assert(label,ok,detail){checks.push({label,status:ok?'PASS':'FAIL'});if(!ok&&!firstMismatch)firstMismatch={label,...detail}}
if(!error){
 const grouped=new Map();for(const e of events){if(!grouped.has(e.run))grouped.set(e.run,[]);grouped.get(e.run).push(e)}
 assert('Every run has recorded events',grouped.size===runs,{expected:runs,actual:grouped.size});
 for(const [run,es] of grouped){
  let previousTime=-1,lastBefore=null,lastAction=null,decisionIndex=0;
  for(const e of es){
   if(e.elapsedMs<previousTime){assert('Monotonic elapsed time',false,{run,event:e});break}previousTime=e.elapsedMs;
   if(e.kind==='state-checkpoint'){checkpoints++;if(e.phase==='before-input'){lastBefore=e;lastAction=null;}if(e.phase==='after-action')lastAction=e;}
   if(e.kind==='bot-decision'){
    decisionIndex++;const cp=applicableCheckpoint(lastBefore,lastAction,e);const d={run,seed:e.seed,depth:e.depth,tick:e.tick,elapsedMs:e.elapsedMs,decisionIndex,action:e.action,from:e.from||null,target:e.target||null,dx:e.dx??null,dy:e.dy??null,before:cp?{x:cp.position.x,y:cp.position.y,hp:cp.hp,xp:cp.xp,gold:cp.gold,phase:cp.phase}:null};
    decisions.push(d);
    if(!cp)assert('Decision has preceding applicable checkpoint',false,{run,decision:d});
    if(e.action==='move'&&(!Number.isInteger(e.dx)||!Number.isInteger(e.dy)||Math.abs(e.dx)+Math.abs(e.dy)!==1))assert('Movement is cardinal',false,{run,decision:d});
    if(cp&&!samePosition(e.from,cp.position))assert('Decision starts at applicable checkpoint position',false,{run,decision:d,checkpoint:{phase:cp.phase,position:cp.position}});
   }
  }
 }
 assert('At least one real bot decision recorded',decisions.length>0,{count:decisions.length});
 assert('State checkpoints recorded',checkpoints>0,{count:checkpoints});
 assert('Movement decisions exercised',decisions.some(d=>d.action==='move'),{actions:decisions.reduce((a,d)=>(a[d.action]=(a[d.action]||0)+1,a),{})});
}
const report={milestone:'M2.22.1',status:error?'ERROR':firstMismatch?'FAIL':'PARTIAL PASS — REAL SIMULATOR TRACE INTEGRITY ONLY',parameters:{runs,maxDepth,seed,maxTicks},checks,decisionCount:decisions.length,checkpointCount:checkpoints,firstMismatch,error,notTested:['Replay of bot decisions through Game.movePlayer is NOT IMPLEMENTED','Game-vs-simulator monster/loot/RNG state parity is NOT TESTED','Natural stair transitions and complete playthrough parity are NOT TESTED','Browser input and Pixi rendering are NOT TESTED']};
fs.writeFileSync(path.join(dest,'report.json'),JSON.stringify(report,null,2)+'\n');
fs.writeFileSync(path.join(dest,'decisions.jsonl'),decisions.map(x=>JSON.stringify(x)).join('\n')+'\n');
fs.writeFileSync(path.join(dest,'source-events.jsonl'),events.map(x=>JSON.stringify(x)).join('\n')+'\n');
const archive=dest+'.zip';let z;
if(process.platform==='win32'){const q=s=>s.replace(/'/g,"''");z=cp.spawnSync('powershell.exe',['-NoProfile','-Command',`Compress-Archive -Path '${q(path.join(dest,'*'))}' -DestinationPath '${q(archive)}' -Force`],{encoding:'utf8'})}
else z=cp.spawnSync('python3',['-c','import os,sys,zipfile;d,z=sys.argv[1:];a=zipfile.ZipFile(z,"w",zipfile.ZIP_DEFLATED);[(a.write(os.path.join(r,f),os.path.relpath(os.path.join(r,f),d))) for r,_,files in os.walk(d) for f in files];a.close()',dest,archive],{encoding:'utf8'});
if(z.status!==0)throw Error('ZIP failed: '+z.stderr);
console.log(JSON.stringify({status:report.status,decisions:decisions.length,checkpoints,firstMismatch,error,archive},null,2));
if(error||firstMismatch)process.exitCode=1;
