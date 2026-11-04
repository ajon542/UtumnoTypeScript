/* M2.39.19c: runtime parity and bot-decision audit of a completed dungeon run.
 * Usage: node scripts/audit-dungeon-run.cjs path/to/output-directory
 * No production gameplay or bot strategy changes.
 */
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const dir=path.resolve(process.argv[2]||'simulation-results/current/m23919b-smoke-10');
const events=path.join(dir,'events.jsonl');
if(!fs.existsSync(events))throw Error(`Missing ${events}; point this command at the extracted simulation output folder`);
const readline=require('node:readline');
(async()=>{
 const counters=new Map(),reasons=new Map(),frames=new Map(),byMode=new Map();
 let eventCount=0,clockErrors=0,adjacentAttackErrors=0,firstRun=null,previousRun=null;
 const rs=readline.createInterface({input:fs.createReadStream(events),crlfDelay:Infinity});
 for await(const line of rs){if(!line.trim())continue;const e=JSON.parse(line);eventCount++;
 const kind=e.kind||'unknown';counters.set(kind,(counters.get(kind)||0)+1);
 if(kind==='bot-decision'){const k=`${e.action||'?'} / ${e.reason||'normal'}`;reasons.set(k,(reasons.get(k)||0)+1);}
 if(kind==='ai-before'){const mode=e.mode||'unspecified';byMode.set(mode,(byMode.get(mode)||0)+1);}
 if(kind==='monster-engagement-risk'&&e.distance!==undefined&&e.distance>1)adjacentAttackErrors++;
 }
 const decisions=[...reasons.values()].reduce((a,b)=>a+b,0),attacks=[...reasons].filter(([k])=>k.startsWith('attack /')).reduce((n,[,v])=>n+v,0);
 const waits=[...reasons].filter(([k])=>k.startsWith('wait /')).reduce((n,[,v])=>n+v,0);
 const retreats=reasons.get('move / tactical-retreat')||0;
 const report={source:dir,events:eventCount,decisions,attacks,attackShare:decisions?attacks/decisions:0,waits,waitShare:decisions?waits/decisions:0,retreats,retreatShare:decisions?retreats/decisions:0,aiUpdates:Object.fromEntries(byMode),decisionBreakdown:Object.fromEntries([...reasons].sort((a,b)=>b[1]-a[1])),notes:['AI update counts are observations, not proof of exact time parity; run structural validation separately.','Bot decision shares describe the selected strategy, not combat difficulty or original-game fidelity.','A bot may move many times while attempting to retreat; movement and recovery behavior must be considered before changing production balance.']};
 const dest=path.join(dir,'runtime-bot-audit.json');fs.writeFileSync(dest,JSON.stringify(report,null,2)+'\n');
 console.log(JSON.stringify(report,null,2));
 if(!byMode.has('original')){console.error('FAIL: no original monster updates observed');process.exitCode=1;}
 if(!decisions){console.error('FAIL: no bot decisions observed');process.exitCode=1;}
})().catch(e=>{console.error(e);process.exitCode=1});
