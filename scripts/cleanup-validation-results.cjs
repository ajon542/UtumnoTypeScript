#!/usr/bin/env node
'use strict';
// Only remove known, regenerable validator outputs; never scan-delete unknown entries.
const fs=require('node:fs');
const path=require('node:path');
const root=path.resolve(__dirname,'..');
const results=path.join(root,'simulation-results');
const preserveArg=process.argv.indexOf('--preserve');
const preserve=preserveArg<0?null:path.resolve(process.argv[preserveArg+1]||'');
const names=[
 'action-trace-validation','bot-e2e-validation','dual-execution-validation',
 'game-action-replay-validation','game-lifecycle-validation','game-loop-validation',
 'game-loop-validation-frame-30','game-loop-validation-frame-50',
 'game-loop-validation-variable','gameplay-validation','independent-state-validation',
 'level-transition-validation','m222-source-trace','parity-audit',
 'realtime-parity-validation','runtime-lifecycle-validation',
 'runtime-transition-validation','state-parity-validation',
 'validation-s12345-n3'
];
if(!fs.existsSync(results))process.exit(0);
if(!fs.existsSync(results))process.exit(0);
// A failed validation may have produced a ZIP explicitly requested by its
// validator. Keep all artifacts on failure so the user can investigate.
const reportPath=path.join(results,'validation-m226','report.json');
if(fs.existsSync(reportPath)){
 try {
  const report=JSON.parse(fs.readFileSync(reportPath,'utf8'));
  if(report.status!=='PASS'){
   console.log('Validation cleanup: skipped because validation did not pass; diagnostic artifacts preserved.');
   process.exit(0);
  }
 } catch(error) {
  console.warn('Validation cleanup: skipped because report could not be read:',error.message);
  process.exit(0);
 }
}
let count=0;
for(const name of names){
 for(const suffix of ['', '.zip']){
  const target=path.join(results,name+suffix);
  if(target===preserve||!fs.existsSync(target))continue;
  fs.rmSync(target,{recursive:true,force:true});count++;
 }
}
// Only cleanup the known default simulator determinism output pattern.
for(const entry of fs.readdirSync(results)){
 if(!/^validation-s\d+-n\d+(?:\.zip)?$/.test(entry))continue;
 const target=path.join(results,entry);
 if(target===preserve)continue;
 fs.rmSync(target,{recursive:true,force:true});count++;
}
// Keep report.json, and preserve per-check logs on failure for diagnosis.
const defaultReport=path.join(results,'validation-m226');
const reportFile=path.join(defaultReport,'report.json');
if(fs.existsSync(reportFile)){
 try{
  const report=JSON.parse(fs.readFileSync(reportFile,'utf8'));
  if(report.status==='PASS'){
   for(const entry of fs.readdirSync(defaultReport)){
    if(entry.endsWith('.log')){fs.rmSync(path.join(defaultReport,entry),{force:true});count++;}
   }
  }
 }catch(err){console.warn('Skipping report log cleanup:',err.message)}
}
console.log(`Validation cleanup: removed ${count} regenerable artifact(s).`);
