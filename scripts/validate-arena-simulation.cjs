'use strict';
if (require.main === module) require('./validation/console-status.cjs').installValidationConsole(__filename);
const assert=require('node:assert/strict');
const {createRuntime,modules}=require('./survival/headless-runtime.cjs');
const {runBatch,distribution}=require('./arena/runner.cjs');
const {ArenaSession,MonsterType}=modules;
const clone=x=>JSON.parse(JSON.stringify(x));
function makeScenario(){
    const saved={log:console.log,info:console.info,debug:console.debug};let r,arena;
    try{
        console.log=console.info=console.debug=()=>{};
        r=createRuntime(0);arena=new ArenaSession(r.game,r.app);arena.enter(10,12345);
        const g=arena.currentGame;g.configureArenaPlayer(10,null,{str:48,dex:38},{});
        g.giveArenaItem('original:34',1,true);g.giveArenaItem('original:116',1,true);
        return {version:1,depth:10,seed:12345,player:clone(g.exportArenaPlayer()),encounter:{type:MonsterType.BabyRedDragon,quantity:1,distance:4,sleeping:false,companions:false,startingHP:95}};
    }finally{try{arena?.exit();r?.game.dispose();}finally{r?.dispose();Object.assign(console,saved);}}
}
function main(){
    const s=makeScenario(), opts={runs:3,policy:'melee',maxFrames:1800,detailRuns:1};
    const a=runBatch([s],opts), b=runBatch([s],opts);
    assert.deepEqual(a,b);assert.equal(a.groups[0].results.length,3);assert.equal(a.groups[0].results[0].seed,s.seed);
    assert.deepEqual(a.groups[0].results.map(r=>r.seed),[12345,12346,12347]);
    assert(a.groups[0].results[0].events.some(e=>e.kind==='player-hit'||e.kind==='player-miss'));
    assert(a.groups[0].results[0].inputTrace.length>0);assert(!Object.hasOwn(a.groups[0].results[1],'events'));
    assert.equal(a.groups[0].summary.totals.damageReceived,a.groups[0].results.reduce((n,r)=>n+r.stats.damageReceived,0));
    assert.equal(a.groups[0].summary.wins+a.groups[0].summary.deaths+a.groups[0].summary.timeouts,3);
    assert.deepEqual(distribution([5,1,3,2,4]),{min:1,mean:3,p50:3,p90:5,p95:5,max:5});
    console.log('PASS real melee input, deterministic batches, per-run telemetry and aggregate distributions');
    const paired=runBatch([s,s],opts);assert.deepEqual(paired.groups[0].results,paired.groups[1].results);assert.deepEqual(paired.groups[0].results,a.groups[0].results);
    assert.equal(paired.comparison.matchingSpawns,3);assert.equal(paired.comparison.winRateDelta,0);assert.equal(paired.comparison.meanPairedDamageReceivedDelta,0);
    const replay=runBatch([s],{...opts,runs:1,seed:12346});const {events,inputTrace,...replaySummary}=replay.groups[0].results[0];assert.deepEqual(replaySummary,a.groups[0].results[1]);
    console.log('PASS interleaved matched seeds, no state bleed and standalone seed replay');
    const resistant=clone(s);resistant.player.defenses.fireResistance=true;
    const stationary=runBatch([s,resistant],{...opts,policy:'wait',maxFrames:1800});
    assert(stationary.groups.every(g=>g.results.every(r=>r.inputs===0&&r.stats.playerHits===0&&r.stats.playerMisses===0)));
    assert(stationary.groups[0].results.some(r=>r.stats.spells.BR_FIRE>0||r.events?.some(e=>e.kind==='spell')));
    for(let i=0;i<opts.runs;i++)assert.deepEqual(stationary.groups[0].results[i].initial.monsters,stationary.groups[1].results[i].initial.monsters);
    console.log('PASS stationary resistance comparison, matched monster spawn and no player attacks');
    const weak=clone(s);weak.encounter={type:MonsterType.GiantWhiteMouse,quantity:1,distance:1,sleeping:false,companions:false,startingHP:1};
    const win=runBatch([weak],{...opts,runs:1,maxFrames:1800}).groups[0].results[0];assert.equal(win.outcome,'win');assert.equal(win.final.monsters.length,0);assert(win.stats.counts['player-kill']>0);
    const doomed=clone(s);doomed.player.hp=1;
    const death=runBatch([doomed],{...opts,runs:1,policy:'wait'}).groups[0].results[0];assert.equal(death.outcome,'death');assert.equal(death.final.player.hp,0);
    const timeout=runBatch([s],{...opts,runs:1,policy:'wait',maxFrames:1}).groups[0].results[0];assert.equal(timeout.outcome,'timeout');assert.equal(timeout.frames,1);
    const bad=clone(s);bad.player.hp=-1;assert.throws(()=>runBatch([bad],{...opts,runs:1}),/HP/);
    assert.throws(()=>runBatch([s],{...opts,runs:0}),/options/);
    assert.equal(runBatch([weak],{...opts,runs:1}).groups[0].results[0].outcome,'win');
    console.log('PASS win/death/timeout classification, invalid scenario rejection and cleanup after error');
}
if(require.main===module)main();
module.exports={makeScenario};
