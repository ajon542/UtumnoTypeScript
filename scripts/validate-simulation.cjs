/* Balance Lab validation harness: verifies reproducibility and recorded invariants.
 * Does NOT certify parity with browser gameplay or human behaviour.
 */
if (require.main === module) require('./validation/console-status.cjs').installValidationConsole(__filename);
const fs=require('node:fs'),path=require('node:path'),cp=require('node:child_process'),os=require('node:os'),crypto=require('node:crypto');
const root=path.resolve(__dirname,'..'),script=path.join(root,'scripts','simulate-dungeon.cjs');
const args={};for(let i=2;i<process.argv.length;i++){if(process.argv[i].startsWith('--'))args[process.argv[i].slice(2)]=process.argv[++i];}
function int(k,d,min,max){const v=args[k]===undefined?d:Number(args[k]);if(!Number.isSafeInteger(v)||v<min||v>max)throw Error(`Invalid --${k}`);return v;}
const runs=int('runs',3,1,100),depth=int('max-depth',5,1,100),seed=int('seed',12345,0,4294967295),ticks=int('max-ticks',1500,10,1000000);
const dest=path.resolve(args.out||path.join(root,'simulation-results',`validation-s${seed}-n${runs}`));fs.mkdirSync(dest,{recursive:true});
const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'utumno-validation-'));const checks=[];const add=(name,pass,details='')=>checks.push({name,status:pass?'PASS':'FAIL',details});
const read=(p)=>fs.readFileSync(p,'utf8');
const hash=p=>crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex');
const csv=(s)=>{const lines=s.trim().split(/\r?\n/);if(lines.length<2)return [];const parse=l=>{const result=[];let buf='',quoted=false;for(let i=0;i<l.length;i++){const c=l[i];if(c==='"'){if(quoted&&l[i+1]==='"'){buf+='"';i++;}else quoted=!quoted;}else if(c===','&&!quoted){result.push(buf);buf='';}else buf+=c;}result.push(buf);return result;};const hdr=parse(lines[0]);return lines.slice(1).map(l=>Object.fromEntries(parse(l).map((v,i)=>[hdr[i],v])));};
const run=(name,seedValue)=>{const out=path.join(tmp,name);const r=cp.spawnSync(process.execPath,[script,'--runs',String(runs),'--max-depth',String(depth),'--seed',String(seedValue),'--max-ticks',String(ticks),'--detailed-runs',String(runs),'--out',out],{cwd:root,encoding:'utf8',timeout:180000,maxBuffer:5*1024*1024});return {out,r};};
let first,second,other;
try{
 first=run('first',seed);second=run('repeat',seed);other=run('other-seed',(seed+1000003)>>>0);
 for(const [name,x] of [['first',first],['repeat',second],['other-seed',other]])add(`${name}: process completed`,x.r.status===0,`exit=${x.r.status}; ${String(x.r.stderr||'').slice(-800)}`);
 if(checks.some(c=>c.status==='FAIL'))throw Error('Simulation process failed; cannot continue validation');
 const files=['runs.csv','depths.csv','events.jsonl','config.json','summary.json'];
 // summary.json includes wall-clock timing, which is not part of seeded gameplay.
 // Compare every other field strictly; keep raw byte equality for trace and CSV files.
 const deterministicSummary = p => {
   const value = JSON.parse(read(p));
   if (value.results && Object.prototype.hasOwnProperty.call(value.results, 'elapsedSeconds')) {
     const {elapsedSeconds, ...rest} = value.results;
     value.results = rest;
   }
   return JSON.stringify(value);
 };
 for(const f of files){
   const a=path.join(first.out,f),b=path.join(second.out,f);
   const same=f==='summary.json'
     ? deterministicSummary(a)===deterministicSummary(b)
     : hash(a)===hash(b);
   add(`repeatability: ${f}`,same,f==='summary.json'
     ? 'JSON equality excluding only results.elapsedSeconds (wall-clock measurement)'
     : 'SHA-256 equality for same seed and settings');
 }
 add('different seed changes run trace',hash(path.join(first.out,'events.jsonl'))!==hash(path.join(other.out,'events.jsonl')),'Seed perturbation smoke test (not a statistical randomness test)');
 const rows=csv(read(path.join(first.out,'runs.csv'))),depthRows=csv(read(path.join(first.out,'depths.csv'))),events=read(path.join(first.out,'events.jsonl')).trim().split(/\r?\n/).filter(Boolean).map(JSON.parse),summary=JSON.parse(read(path.join(first.out,'summary.json')));
 add('expected run count',rows.length===runs,`${rows.length} rows / ${runs} expected`);
 add('unique run IDs',new Set(rows.map(r=>r.run)).size===runs);
 add('valid run outcomes',rows.every(r=>['death','max-depth','tick-limit','unreachable-target','invalid-entry','generation-failure','visit-limit'].includes(r.outcome)),[...new Set(rows.map(r=>r.outcome))].join(', '));
 add('nonnegative counters',rows.every(r=>['kills','items','damageTaken','healed','attacks','monsterAttacks','ticks','gold'].every(k=>Number.isFinite(+r[k])&&+r[k]>=0)));
 add('health and level bounds',rows.every(r=>Number.isFinite(+r.hp)&&+r.hp<=+r.maxHp&&+r.level>=1&&+r.maxHp>0));
 add('death implies nonpositive HP',rows.every(r=>r.outcome!=='death'||+r.hp<=0));
 add('depth row coverage',rows.every(r=>{const visits=depthRows.filter(d=>d.run===r.run);return visits.length===+r.visitCount&&+visits.at(-1)?.depth===+r.depthReached;}));
 add('Sequential visit IDs and adjacent depth transitions',rows.every(r=>{const d=depthRows.filter(x=>x.run===r.run);return d.length===+r.visitCount&&d.every((v,i)=>+v.visit===i+1&&(i===0?+v.depth===1:Math.abs(+v.depth-+d[i-1].depth)===1))&&Math.max(...d.map(v=>+v.depth))===+r.maxDepthVisited;}));
 add('run kills equal depth kills',rows.every(r=>depthRows.filter(d=>d.run===r.run).reduce((a,d)=>a+(+d.kills),0)===+r.kills));
 add('run damage equals depth damage',rows.every(r=>depthRows.filter(d=>d.run===r.run).reduce((a,d)=>a+(+d.damage),0)===+r.damageTaken));
 add('run ticks equal depth ticks',rows.every(r=>depthRows.filter(d=>d.run===r.run).reduce((a,d)=>a+(+d.ticks),0)===+r.ticks));
 add('event kill count matches runs',rows.every(r=>events.filter(e=>String(e.run)===r.run&&e.kind==='kill').length===+r.kills));
 add('event damage sum matches runs',rows.every(r=>events.filter(e=>String(e.run)===r.run&&['damage','status-damage','trap-trigger'].includes(e.kind)).reduce((a,e)=>a+e.damage,0)===+r.damageTaken));
 add('event regen amounts match healing',rows.every(r=>events.filter(e=>String(e.run)===r.run&&e.kind==='regen').reduce((a,e)=>a+e.hpGained,0)===+r.healed));
 const counted=Object.values(summary.results.outcomes).reduce((a,b)=>a+b,0);add('summary outcome totals',counted===runs,`${counted}/${runs}`);
 // Structural audit: explicit gaps are reported as NOT VERIFIED, never silently passed.
 const source=read(script);
 const gaps=[['Browser movement/collision parity','Simulator writes player.x/player.y directly',/player\.x=best\.path\[0\]\.x/.test(source)],['Browser real-time scheduling parity','Fixed-step original energy clock; browser parity needs independent checking',/ai\.update\(monsters,player\)/.test(source)&&/updateRegeneration\(500\)/.test(source)],['Strategy differentiation','Strategy selected but not used in decision loop',!/strategy\s*===\s*['"](?:aggressive|balanced|cautious)/.test(source)],['Human exploration/interaction parity','Full-clear bot does not simulate all UI interactions',/All monsters are pursued before descending/.test(source)]];
 const limitations=gaps.map(([name,description,detected])=>({name,status:detected?'NOT VERIFIED':'REVIEW REQUIRED',description}));
 const report={tool:'Utumno Balance Lab - Validation M2.1',seed,runs,maxDepth:depth,maxTicks:ticks,passed:checks.filter(c=>c.status==='PASS').length,failed:checks.filter(c=>c.status==='FAIL').length,checks,limitations,conclusion:'These automated checks validate repeatability and internal data consistency only. They do not establish equivalence with interactive game movement, AI scheduling, combat timing, or human play.'};
 fs.writeFileSync(path.join(dest,'validation-report.json'),JSON.stringify(report,null,2)+'\n');
 fs.writeFileSync(path.join(dest,'validation-report.txt'),[`${report.tool}`,`PASS ${report.passed} / FAIL ${report.failed}`,'',...checks.map(c=>`${c.status}: ${c.name}${c.details?' - '+c.details:''}`),'','NOT YET VERIFIED:',...limitations.map(x=>`- ${x.name}: ${x.description}`),'',report.conclusion].join('\n')+'\n');
 for(const f of files)fs.copyFileSync(path.join(first.out,f),path.join(dest,f));
 const zip=dest+'.zip';let z;if(process.platform==='win32'){const q=s=>s.replace(/'/g,"''");z=cp.spawnSync('powershell.exe',['-NoProfile','-Command',`Compress-Archive -Path '${q(path.join(dest,'*'))}' -DestinationPath '${q(zip)}' -Force`],{encoding:'utf8'});}else{z=cp.spawnSync('python3',['-c','import zipfile,sys,os; p=sys.argv[1]; z=zipfile.ZipFile(sys.argv[2],"w",zipfile.ZIP_DEFLATED); [z.write(os.path.join(p,f),f) for f in os.listdir(p)]; z.close()',dest,zip],{encoding:'utf8'});}
 if(z.status!==0)throw Error('ZIP creation failed: '+z.stderr);
 process.stdout.write(JSON.stringify({passed:report.passed,failed:report.failed,limitations:limitations.length,zip},null,2)+'\n');process.stdout.write(`UPLOAD THIS FILE: ${zip}\n`);
 if(report.failed)process.exitCode=1;
}catch(e){console.error('VALIDATION ERROR:',e.message);process.exitCode=1;}finally{fs.rmSync(tmp,{recursive:true,force:true});}
