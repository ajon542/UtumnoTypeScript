'use strict';
const fs=require('node:fs'),path=require('node:path');
const {runBatch}=require('./arena/runner.cjs');
const help=`Usage: npm run simulate:arena -- --scenario FILE [options]
  --compare FILE       optional second scenario, using matching run seeds
  --runs N             encounters per scenario (default 100, max 10000)
  --seed N             first uint32 seed (default scenario A seed), increments per run
  --max-frames N       simulated 60 Hz frames (default 3600, max 216000)
  --policy melee|wait  pursue and attack, or stand still (default melee)
  --detail-runs N      retain event/input logs for first N runs per scenario (default 1)
  --out FILE           JSON output (default simulation-results/arena-batch.json)`;
function main(args){
    if(args.includes('--help')){console.log(help);return;}
    const options={scenario:undefined,compare:undefined,runs:100,seed:undefined,'max-frames':3600,policy:'melee','detail-runs':1,out:'simulation-results/arena-batch.json'};
    const seen=new Set();
    for(let i=0;i<args.length;i++){
        const token=args[i],key=token.slice(2),value=args[++i];
        if(!token.startsWith('--')||!Object.hasOwn(options,key)||seen.has(key)||!value||value.startsWith('--'))throw new Error('Invalid or duplicate option: '+token);
        seen.add(key);
        if(['runs','seed','max-frames','detail-runs'].includes(key)){
            if(!/^\d+$/.test(value))throw new Error('Expected nonnegative integer: '+token);options[key]=Number(value);
        }else options[key]=value;
    }
    if(!options.scenario)throw new Error('--scenario is required (export a scenario from F9 → Arena)');
    const paths=[options.scenario,...(options.compare?[options.compare]:[])];
    const out=path.resolve(options.out);
    if(paths.some(p=>path.resolve(p)===out||fs.existsSync(out)&&fs.realpathSync(p)===fs.realpathSync(out)))throw new Error('Output must not overwrite a scenario');
    const scenarios=paths.map(p=>{if(fs.statSync(p).size>1000000)throw new Error('Scenario exceeds 1 MB: '+p);return JSON.parse(fs.readFileSync(p,'utf8'));});
    const log=console.log.bind(console);
    const result=runBatch(scenarios,{runs:options.runs,seed:options.seed,maxFrames:options['max-frames'],detailRuns:options['detail-runs'],policy:options.policy},(label,i,n,r)=>{
        if(i===1||i===n||i%Math.max(1,Math.floor(n/20))===0)log(`${label} ${i}/${n} | seed=${r.seed} | ${r.outcome} | HP ${r.final.player.hp}/${r.final.player.maxHP} | ${r.stats.elapsedMs/1000}s`);
    });
    fs.mkdirSync(path.dirname(out),{recursive:true});fs.writeFileSync(out,JSON.stringify(result,null,2)+'\n');
    for(const g of result.groups){const s=g.summary;log(`${g.label} ${g.monster} | wins ${s.wins}/${s.runs} (${(100*s.winRate).toFixed(1)}%) | deaths ${s.deaths} | timeouts ${s.timeouts} | mean damage received ${s.damageReceived.mean.toFixed(2)}`);}
    if(result.comparison)log(`B minus A: win rate ${(100*result.comparison.winRateDelta).toFixed(1)} pp | mean damage received ${result.comparison.meanPairedDamageReceivedDelta.toFixed(2)}`);
    log(`Wrote ${options.out}`);
}
try{main(process.argv.slice(2));}catch(error){console.error(error.message);console.error(help);process.exitCode=1;}
