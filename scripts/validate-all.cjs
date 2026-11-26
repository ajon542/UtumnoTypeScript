#!/usr/bin/env node
'use strict';
if (require.main === module) require('./validation/console-status.cjs').installValidationConsole(__filename);
// M2.26 orchestration only: no game rules, no mutation of validator internals.
const fs=require('node:fs'),path=require('node:path'),cp=require('node:child_process');
const root=path.resolve(__dirname,'..');
const args=process.argv.slice(2),mode=args[0]||'quick';
const get=k=>{const i=args.indexOf('--'+k);return i<0?null:args[i+1]};
if(!['quick','parity','full','gameplay'].includes(mode)){console.error('Usage: node scripts/validate-all.cjs quick|parity|full|gameplay [--list] [--baseline-100 DIR --candidate-100 DIR] [--baseline-10 DIR --candidate-10 DIR]');process.exit(2)}
const quick=[
 ['typecheck','npm',['run','typecheck']],
 ['jest','npm',['test']],
 ['dead-monster-occupancy','node',['scripts/validate-dead-monster-occupancy.cjs']],
 ['original-only','node',['scripts/validate-original-only.cjs']],
 ['original-energy','node',['scripts/validate-original-energy-parity.cjs']],
 ['level-transition','node',['scripts/validate-level-transition.cjs']],
 ['game-lifecycle','node',['scripts/validate-game-lifecycle.cjs']],
 ['lifecycle-fixture','node',['scripts/validate-lifecycle-fixture.cjs']],
 ['runtime-boundaries','node',['scripts/audit-runtime-boundaries.cjs','--out','simulation-results/validation/runtime-boundaries.json']]
];
const parity=[
 ['simulation-determinism','node',['scripts/validate-simulation.cjs']],
 ['action-trace','node',['scripts/validate-action-trace.cjs']],
 ['state-parity','node',['scripts/validate-state-parity.cjs']],
 ['runtime-lifecycle','node',['scripts/validate-runtime-lifecycle.cjs']],
 ['runtime-transitions','node',['scripts/validate-runtime-transitions.cjs']],
 ['bot-e2e','node',['scripts/validate-bot-e2e.cjs']],
 ['parity-audit','node',['scripts/audit-simulation-parity.cjs']]
];
const tasks=mode==='quick'?quick:mode==='parity'?parity:[...quick,...parity];
// Discover every directly registered feature validator, including newly added milestones.
// Do not recurse into meta runners or require external comparison baselines.
if(mode==='gameplay'){
 const scripts=require('../package.json').scripts;
 const existing=new Set(tasks.filter(t=>t[1]==='node').map(t=>t[2][0]));
 for(const [name,command] of Object.entries(scripts)){
  if(!name.startsWith('validate:'))continue;
  const match=/^node (scripts\/(?:[^ ]+\/)*validate-[^ ]+\.cjs|scripts\/survival\/validate-runtime\.cjs)$/.exec(command);
  if(!match||match[1]==='scripts/validate-all.cjs'||existing.has(match[1]))continue;
  tasks.push([name.slice(9),'node',[match[1]]]);existing.add(match[1]);
 }
 // The seeded validator is a compound command, not a direct feature script.
 if(scripts['validate:seeded'])tasks.push(['seeded','npm',['run','validate:seeded']]);
}
if(args.includes('--list')){for(const [name,command,argv] of tasks)console.log(`${name}: ${command} ${argv.join(' ')}`);process.exit(0);}
for(const n of ['100','10']){
 const a=get('baseline-'+n),b=get('candidate-'+n);
 if(!!a!==!!b){console.error('Both --baseline-'+n+' and --candidate-'+n+' are required');process.exit(2)}
 if(a&&b)tasks.push(['baseline-'+n,'node',['scripts/compare-simulation-baseline.cjs','--baseline',a,'--candidate',b]]);
}
const reportDir=path.resolve(get('out')||path.join(root,'simulation-results','validation'));
const cleanupScript=path.join(__dirname,'cleanup-validation-results.cjs');
fs.mkdirSync(reportDir,{recursive:true});
const report={tool:'Utumno validation orchestrator',mode,startedAt:new Date().toISOString(),coverage:'Scoped validation only; does not certify full browser/headless parity',checks:[]};
let failed=false;
for(const [name,command,argv] of tasks){
 console.log(`\n=== ${name} ===`);
 const start=Date.now();const executable=command==='npm'&&process.platform==='win32'?'npm.cmd':command==='node'?process.execPath:command;
 const child=cp.spawnSync(executable,argv,{cwd:root,encoding:'utf8',maxBuffer:16*1024*1024,timeout:30*60*1000,windowsHide:true,shell:process.platform==='win32'&&command==='npm'});
 const status=child.error||child.status!==0?'FAIL':'PASS';
 const entry={name,status,exitCode:child.status,durationMs:Date.now()-start,command:[command,...argv].join(' '),error:child.error?String(child.error):null};
 report.checks.push(entry);
 fs.writeFileSync(path.join(reportDir,name+'.log'),[child.stdout||'',child.stderr||'',child.error?String(child.error):''].join('\n'));
 console.log(`${status} ${name} (${(entry.durationMs/1000).toFixed(1)}s)`);
 if(status==='FAIL'){failed=true;const tail=(child.stderr||child.stdout||String(child.error||'')).slice(-1800);console.error(tail);}
}
report.finishedAt=new Date().toISOString();report.status=failed?'FAIL':'PASS';
report.passed=report.checks.filter(x=>x.status==='PASS').length;report.failed=report.checks.length-report.passed;
fs.writeFileSync(path.join(reportDir,'report.json'),JSON.stringify(report,null,2)+'\n');
console.log(`\n${report.status}: ${report.passed}/${report.checks.length} checks; report: ${path.join(reportDir,'report.json')}`);
// Cleanup runs after report persistence; failed validations preserve diagnostics.
// The cleanup helper never touches baselines/, current/, or the report directory.
if(fs.existsSync(cleanupScript)){
 const cleanup=cp.spawnSync(process.execPath,[cleanupScript,'--preserve',reportDir],{cwd:root,encoding:'utf8'});
 if(cleanup.stdout)process.stdout.write(cleanup.stdout);
 if(cleanup.stderr)process.stderr.write(cleanup.stderr);
 if(cleanup.error||cleanup.status!==0)console.warn('Warning: validation artifact cleanup did not complete.');
}
if(failed)process.exitCode=1;
