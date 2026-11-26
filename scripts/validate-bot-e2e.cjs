/* End-to-end validation of the SAME dungeon simulator entrypoint.
   Tests trace invariants and replay. Does not certify real-time or human parity. */
if (require.main === module) require('./validation/console-status.cjs').installValidationConsole(__filename);
const fs=require('node:fs'),path=require('node:path'),cp=require('node:child_process');
const root=path.resolve(__dirname,'..');
const out=path.resolve(root,'simulation-results','bot-e2e-validation');
fs.mkdirSync(out,{recursive:true});
const checks=[],issues=[];
const check=(name,condition,details)=>{checks.push({name,status:condition?'PASS':'FAIL',details});if(!condition)issues.push(name);};
const runs=Number(process.argv.includes('--runs')?process.argv[process.argv.indexOf('--runs')+1]:5);
const maxDepth=Number(process.argv.includes('--max-depth')?process.argv[process.argv.indexOf('--max-depth')+1]:3);
const seed=Number(process.argv.includes('--seed')?process.argv[process.argv.indexOf('--seed')+1]:12345);
if(!Number.isInteger(runs)||runs<1||runs>100||!Number.isInteger(maxDepth)||maxDepth<2||maxDepth>100||!Number.isSafeInteger(seed)||seed<0||seed>4294967295)throw Error('Invalid validation parameters');
const script=path.join(__dirname,'simulate-dungeon.cjs');
function execute(label,scenario='normal'){
 const dest=path.join(out,label),args=[script,'--runs',String(runs),'--max-depth',String(maxDepth),'--seed',String(seed),'--detailed-runs',String(runs),'--out',dest,'--scenario',scenario,'--action-ms','150','--frame-ms','50'];
 const result=cp.spawnSync(process.execPath,args,{encoding:'utf8',maxBuffer:1024*1024*8});
 if(result.status!==0)throw Error(label+' failed: '+(result.stderr||result.stdout).slice(-4000));
 const jsonl=fs.readFileSync(path.join(dest,'events.jsonl'),'utf8').trim();
 return {events:jsonl?jsonl.split('\n').map(JSON.parse):[],runs:fs.readFileSync(path.join(dest,'runs.csv'),'utf8'),depths:fs.readFileSync(path.join(dest,'depths.csv'),'utf8'),config:JSON.parse(fs.readFileSync(path.join(dest,'config.json'),'utf8'))};
}
let a,b,fixture,fixtureRepeat,error=null;
try{a=execute('first');b=execute('repeat');fixture=execute('forced-stair','forced-stair');fixtureRepeat=execute('forced-stair-repeat','forced-stair');}catch(e){error=String(e.stack||e);}
if(error){check('Simulator executes twice',false,error);}
else {
 check('Forced-stair fixture deterministic',JSON.stringify(fixture.events)===JSON.stringify(fixtureRepeat.events));
 const fe=fixture.events,entered=fe.filter(e=>e.kind==='depth-enter'),down=fe.filter(e=>e.kind==='stair-down');
 check('Forced fixture: stair-down actually observed',down.length>0,{count:down.length});
 check('Forced fixture: next depth actually entered',entered.some(e=>e.depth===2),{depths:[...new Set(entered.map(e=>e.depth))]});
 check('Forced fixture: all runs reached requested depth',new Set(fe.filter(e=>e.kind==='depth-enter'&&e.depth===maxDepth).map(e=>e.run)).size===runs,{runs,maxDepth});
 check('Forced fixture: descent event precedes next depth entry',Array.from({length:runs},(_,run)=>{
   const es=fe.filter(e=>e.run===run);
   return es.every((e,i)=>e.kind!=='depth-enter'||e.depth===1||es.slice(0,i).some(v=>v.kind==='stair-down'&&v.depth===e.depth-1));
 }).every(Boolean));
 check('Same seed: events identical',JSON.stringify(a.events)===JSON.stringify(b.events));
 check('Same seed: runs identical',a.runs===b.runs);
 check('Same seed: depths identical',a.depths===b.depths);
 check('All requested runs have depth-entry traces',new Set(a.events.filter(e=>e.kind==='depth-enter').map(e=>e.run)).size===runs);
 const byRun=new Map();
 for(const e of a.events){if(!byRun.has(e.run))byRun.set(e.run,[]);byRun.get(e.run).push(e);}
 let badMove=[],badStair=[],badOrder=[],badHp=[],badCombat=[],badDepth=[],badTime=[],badDepthTime=[],badDepthClock=[];
 let moveCount=0,stairs=0,attacks=0,pickups=0,chests=0,descents=0;
 for(const [id,evs] of byRun){
  let lastTick=-1,lastMs=-1,lastDepth=0,depthStartMs=null,depthLastMs=-1,px=null,py=null;
  for(const e of evs){
   if(e.tick<lastTick)badOrder.push({run:id,tick:e.tick,previous:lastTick});
   lastTick=e.tick;
   if(!Number.isSafeInteger(e.elapsedMs)||e.elapsedMs<lastMs)badTime.push({run:id,tick:e.tick,elapsedMs:e.elapsedMs,previous:lastMs});
   lastMs=e.elapsedMs;
   if(!Number.isFinite(e.hp)||!Number.isFinite(e.maxHp)||e.hp>e.maxHp||e.maxHp<1)badHp.push({run:id,tick:e.tick,hp:e.hp,maxHp:e.maxHp});
   if(e.kind==='depth-enter'){
     depthStartMs=e.elapsedMs;depthLastMs=-1;
   }
   if(depthStartMs!==null){
     if(!Number.isSafeInteger(e.depthElapsedMs)||e.depthElapsedMs<depthLastMs)
       badDepthTime.push({run:id,tick:e.tick,depth:e.depth,depthElapsedMs:e.depthElapsedMs,previous:depthLastMs});
     if(e.depthElapsedMs!==e.elapsedMs-depthStartMs)
       badDepthClock.push({run:id,tick:e.tick,depth:e.depth,elapsedMs:e.elapsedMs,depthElapsedMs:e.depthElapsedMs,depthStartMs});
     depthLastMs=e.depthElapsedMs;
   }
   if(e.kind==='depth-enter'){
     if(lastDepth&&Math.abs(e.depth-lastDepth)!==1)badDepth.push({run:id,depth:e.depth,previous:lastDepth});
     lastDepth=e.depth;px=e.x;py=e.y;descents++;
   }
   if(e.kind==='move'){
     moveCount++;
     if(px===null||Math.abs(e.x-px)+Math.abs(e.y-py)!==1||e.dx!==e.x-px||e.dy!==e.y-py)badMove.push({run:id,tick:e.tick,from:[px,py],to:[e.x,e.y]});
     px=e.x;py=e.y;
   }
   if(e.kind==='stair-down'){stairs++;if(px!==e.x||py!==e.y)badStair.push({run:id,tick:e.tick});}
   if(e.kind==='attack')attacks++;
   if(e.kind==='pickup')pickups++;
   if(e.kind==='chest')chests++;
  }
 }
 check('All movement traces are one orthogonal tile',badMove.length===0,{count:moveCount,examples:badMove.slice(0,3)});
 check('Stair interactions occur at player location (if observed)',badStair.length===0,{count:stairs,examples:badStair.slice(0,3)});
 check('Depth transitions move one floor up or down (if observed)',badDepth.length===0,{count:descents,examples:badDepth.slice(0,3)});
 check('Simulated milliseconds are nondecreasing',badTime.length===0,badTime.slice(0,3));
 check('Depth-local milliseconds are nondecreasing within each depth',badDepthTime.length===0,badDepthTime.slice(0,3));
 check('Depth-local time equals cumulative time minus depth entry time',badDepthClock.length===0,badDepthClock.slice(0,3));
 check('Natural depth-exit time equals depths.csv time',(()=>{const lines=a.depths.trim().split(/\r?\n/),h=lines[0].split(','),ri=h.indexOf('run'),di=h.indexOf('visit'),ti=h.indexOf('elapsedMs');if(Math.min(ri,di,ti)<0)return false;const byKey=new Map(lines.slice(1).map(l=>{const c=l.split(',').map(x=>x.replace(/^"|"$/g,''));return [c[ri]+':'+c[di],Number(c[ti])]}));return a.events.filter(e=>e.kind==='depth-exit').every(e=>byKey.get(e.run+':'+e.visit)===e.depthElapsedMs);})());
 check('Event ticks are nondecreasing',badOrder.length===0,badOrder.slice(0,3));
 check('Event HP stays within upper bound',badHp.length===0,badHp.slice(0,3));
 check('Combat events observed',attacks>0,{attacks});
 check('Movement events observed',moveCount>0,{moveCount});
}
const naturalStairs=a?a.events.filter(e=>e.kind==='stair-down').length:0;
const equipmentEvents=a?a.events.filter(e=>e.kind==='equipment-change'):[];
const coverage={
 actionCadence:'150ms matches InputSystem.movementInterval, but simulated input phase is approximate',
 frameStep:'50ms synthetic frames; real browser delta varies',
 monsterClock:'OriginalEnergy fixed-step meter (Game and headless runtime)',
 naturalStairDescents:naturalStairs,
 naturalStairCoverage:naturalStairs?'OBSERVED':'NOT TESTED',
 controlledStairDescents:fixture?fixture.events.filter(e=>e.kind==='stair-down').length:0,
 controlledStairCoverage:fixture&&fixture.events.some(e=>e.kind==='stair-down')?'OBSERVED (FORCED FIXTURE)':'NOT TESTED',
 equipmentChanges:equipmentEvents.length?'OBSERVED ('+equipmentEvents.length+' changes)':'NOT TESTED — NO CHANGES OBSERVED',
 browserFrameClockParity:'PARTIALLY MODELED — NOT CERTIFIED',
 fullGameLoadLevel:'NOT TESTED'
};
const unresolved=[
 {name:'Player action cadence vs browser frame timing',status:'PARTIALLY MODELED'},
 {name:'Actual Game.loadLevel execution during stair descent',status:'NOT VERIFIED'},
 {name:'Bot pathfinding vs moving monsters and chests',status:'PARTIALLY VERIFIED'},
 {name:'Human strategy and survival realism',status:'NOT VERIFIED'},
 {name:'Successful stair descent in this sample',status:coverage.naturalStairCoverage}
];
const report={mode:'same-entrypoint-bot-e2e-validation-v1',status:issues.length?'FAIL':'PARTIAL PASS — NOT CERTIFIED',parameters:{runs,maxDepth,seed},passed:checks.length-issues.length,failed:issues.length,checks,coverage,unresolved};
fs.writeFileSync(path.join(out,'validation.json'),JSON.stringify(report,null,2)+'\n');
fs.writeFileSync(path.join(out,'README.txt'),'Runs normal simulation twice and forced-stair fixture twice. Forced fixture bypasses combat/navigation to test simulator depth loop and production stair detection. Natural stair coverage is separately reported. PASS does not certify browser gameplay parity.\n');
const archive=out+'.zip';
let z;
if(process.platform==='win32'){const q=s=>s.replace(/'/g,"''");z=cp.spawnSync('powershell.exe',['-NoProfile','-Command',`Compress-Archive -Path '${q(path.join(out,'*'))}' -DestinationPath '${q(archive)}' -Force`],{encoding:'utf8'});}
else z=cp.spawnSync('python3',['-c','import os,sys,zipfile; d,z=sys.argv[1:]; a=zipfile.ZipFile(z,"w",zipfile.ZIP_DEFLATED); [(a.write(os.path.join(r,f),os.path.relpath(os.path.join(r,f),d))) for r,_,files in os.walk(d) for f in files]; a.close()',out,archive],{encoding:'utf8'});
if(z.status!==0)throw Error('ZIP creation failed: '+z.stderr);
console.log(JSON.stringify({status:report.status,passed:report.passed,failed:report.failed,unresolved:report.unresolved},null,2));
console.log('UPLOAD THIS FILE: '+archive);
if(issues.length)process.exitCode=1;
