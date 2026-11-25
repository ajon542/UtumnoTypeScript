#!/usr/bin/env node
'use strict';
if (require.main === module) require('./validation/console-status.cjs').installValidationConsole(__filename);
// M2.26: read-only, bounded-memory comparison of two extracted simulator output directories.
const fs=require('node:fs');
const path=require('node:path');
const readline=require('node:readline');
const {once}=require('node:events');
const args=process.argv.slice(2);
function option(name){const i=args.indexOf('--'+name);return i<0?null:args[i+1]}
function fail(message){throw new Error(message)}
const base=option('baseline'),candidate=option('candidate');
if(!base||!candidate){console.error('Usage: node scripts/compare-simulation-baseline.cjs --baseline DIR --candidate DIR [--out REPORT.json] [--no-events]');process.exit(2)}
const output=option('out');
const eventComparison=!args.includes('--no-events');
const checks=[];
function record(file,status,detail){checks.push({file,status,...detail});console.log(`${status}: ${file}${detail?.message?' — '+detail.message:''}`)}
function filePath(dir,file){return path.resolve(dir,file)}
function existing(dir,file){const p=filePath(dir,file);return fs.existsSync(p)&&fs.statSync(p).isFile()?p:null}
function firstDiff(a,b){const limit=Math.min(a.length,b.length);for(let i=0;i<limit;i++)if(a[i]!==b[i])return i;return limit}
async function compareLines(file,parseJson){
 const left=existing(base,file),right=existing(candidate,file);
 if(!left||!right){record(file,'FAIL',{message:'missing file',baselinePresent:!!left,candidatePresent:!!right});return}
 const la=readline.createInterface({input:fs.createReadStream(left),crlfDelay:Infinity});
 const lb=readline.createInterface({input:fs.createReadStream(right),crlfDelay:Infinity});
 const ai=la[Symbol.asyncIterator](),bi=lb[Symbol.asyncIterator]();let count=0;
 try{
  while(true){const [a,b]=await Promise.all([ai.next(),bi.next()]);
   if(a.done&&b.done){record(file,'PASS',{records:count});return}
   count++;
   if(a.done||b.done){record(file,'FAIL',{record:count,message:'different number of records',baselineEnded:!!a.done,candidateEnded:!!b.done});return}
   if(a.value!==b.value){
    let detail={record:count,message:'first differing record',baselineExcerpt:a.value.slice(0,700),candidateExcerpt:b.value.slice(0,700)};
    if(parseJson){try{const x=JSON.parse(a.value),y=JSON.parse(b.value);detail={...detail,seed:x.seed??y.seed,run:x.run??y.run,depth:x.depth??y.depth,tick:x.tick??y.tick,kind:x.kind??y.kind}}catch(e){detail.parseError=String(e.message)}}
    record(file,'FAIL',detail);return;
   }
  }
 }finally{la.close();lb.close();la.input.destroy();lb.input.destroy()}
}
function compareJson(file){
 const left=existing(base,file),right=existing(candidate,file);
 if(!left||!right){record(file,'FAIL',{message:'missing file',baselinePresent:!!left,candidatePresent:!!right});return}
 try{
  const a=JSON.parse(fs.readFileSync(left,'utf8')),b=JSON.parse(fs.readFileSync(right,'utf8'));
  // JSON serialization is stable for this simulator; ignore only object key ordering.
  const normalize=v=>Array.isArray(v)?v.map(normalize):v&&typeof v==='object'?Object.fromEntries(Object.keys(v).sort().map(k=>[k,normalize(v[k])])):v;
  // Execution duration is nondeterministic metadata, not gameplay state.
  // Exclude this exact path only; preserve the original values in the report.
  let ignoredMetadata;
  if(file==='summary.json' && a && b && typeof a==='object' && typeof b==='object' &&
     a.results && b.results && typeof a.results==='object' && typeof b.results==='object' &&
     !Array.isArray(a.results) && !Array.isArray(b.results)){
   const av=a.results.elapsedSeconds, bv=b.results.elapsedSeconds;
   if(Object.hasOwn(a.results,'elapsedSeconds') && Object.hasOwn(b.results,'elapsedSeconds')){
    ignoredMetadata={path:'results.elapsedSeconds',baseline:av,candidate:bv};
    a.results={...a.results}; b.results={...b.results};
    delete a.results.elapsedSeconds; delete b.results.elapsedSeconds;
   }
  }
  const x=JSON.stringify(normalize(a)),y=JSON.stringify(normalize(b));
  if(x===y)record(file,'PASS',ignoredMetadata?{ignoredMetadata}:{});
  else record(file,'FAIL',{message:'JSON differs',firstCharacter:firstDiff(x,y),baselineExcerpt:x.slice(Math.max(0,firstDiff(x,y)-100),firstDiff(x,y)+250),candidateExcerpt:y.slice(Math.max(0,firstDiff(x,y)-100),firstDiff(x,y)+250)});
 }catch(e){record(file,'FAIL',{message:'invalid JSON: '+e.message})}
}
async function main(){
 for(const file of ['config.json','summary.json','failure-analysis.json','failure-investigations.json','navigation-failures.json'])compareJson(file);
 for(const file of ['runs.csv','depths.csv','behavior.csv'])await compareLines(file,false);
 if(eventComparison)await compareLines('events.jsonl',true);
 const report={tool:'Utumno M2.26 baseline comparator',baseline:path.resolve(base),candidate:path.resolve(candidate),eventsCompared:eventComparison,status:checks.every(x=>x.status==='PASS')?'PASS':'FAIL',checks};
 if(output){fs.mkdirSync(path.dirname(path.resolve(output)),{recursive:true});fs.writeFileSync(path.resolve(output),JSON.stringify(report,null,2)+'\n')}
 console.log(`Baseline comparison: ${report.status} (${checks.filter(x=>x.status==='PASS').length}/${checks.length})`);
 if(report.status!=='PASS')process.exitCode=1;
}
main().catch(e=>{console.error(e.stack||e);process.exitCode=2});
