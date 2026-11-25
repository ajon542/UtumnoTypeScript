'use strict';
const {createRuntime, FRAME_MS, modules}=require('../survival/headless-runtime.cjs');
const {ArenaSession, MONSTER_DEFINITIONS, TileType}=modules;
const {createHash}=require('node:crypto');
const clone=x=>JSON.parse(JSON.stringify(x));
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const sum=xs=>xs.reduce((a,b)=>a+b,0);
const ratio=(a,b)=>b?a/b:null;
const directions=[[0,-1,8],[1,0,6],[0,1,2],[-1,0,4],[-1,-1,7],[1,-1,9],[1,1,3],[-1,1,1]];
const distance=(a,b)=>Math.max(Math.abs(a.x-b.x),Math.abs(a.y-b.y));

// This is a controlled combat driver, not a survival AI. It knows all target
// positions; it does not read health or hidden item effects to choose actions.
// Every move/attack goes through production keyboard input and action clocks.
function meleeInput(g){
    const p=g.player;
    if(p.isParalyzed || !g.playerActionClock.isReady || g.activePlayerStep)return null;
    const live=g.monsters.filter(m=>!m.isDead);
    if(!live.length)return null;
    const target=live.reduce((a,b)=>distance(p,b)<distance(p,a)?b:a);
    const candidates=directions.filter(([dx,dy])=>g.level.getTile(p.x+dx,p.y+dy)?.type===TileType.Floor)
        .map(d=>({d,dist:distance({x:p.x+d[0],y:p.y+d[1]},target),
            exact:p.x+d[0]===target.x&&p.y+d[1]===target.y}));
    // Prefer a direct diagonal/cardinal attack when adjacent. Otherwise make
    // progress toward the target, preferring the direct vector on ties.
    const directX=Math.sign(target.x-p.x),directY=Math.sign(target.y-p.y);
    candidates.sort((a,b)=>Number(b.exact)-Number(a.exact)||a.dist-b.dist||
        Number(b.d[0]===directX&&b.d[1]===directY)-Number(a.d[0]===directX&&a.d[1]===directY));
    return candidates[0]?.d[2]??null;
}
function distribution(values){
    if(!values.length)return null;
    const sorted=[...values].sort((a,b)=>a-b);
    const percentile=p=>sorted[Math.max(0,Math.ceil(sorted.length*p)-1)];
    return {min:sorted[0],mean:sum(sorted)/sorted.length,p50:percentile(.5),p90:percentile(.9),p95:percentile(.95),max:sorted.at(-1)};
}
function aggregate(runs){
    const wins=runs.filter(r=>r.outcome==='win').length, deaths=runs.filter(r=>r.outcome==='death').length,
        timeouts=runs.filter(r=>r.outcome==='timeout').length;
    const totals={damageDealt:0,damageReceived:0,playerHits:0,playerMisses:0,monsterHits:0,monsterMisses:0,playerKills:0,elapsedMs:0,spells:{}};
    for(const r of runs){
        for(const key of Object.keys(totals))if(!['spells','playerKills'].includes(key))totals[key]+=r.stats[key];
        totals.playerKills+=r.stats.counts['player-kill']??0;
        for(const [spell,count] of Object.entries(r.stats.spells))totals.spells[spell]=(totals.spells[spell]??0)+count;
    }
    const dist=fn=>distribution(runs.map(fn));
    const spellDamage={};
    for(const r of runs)for(const [spell,data] of Object.entries(r.spellDamage??{})){
        const entry=spellDamage[spell]??={casts:0,hpLost:0,maxHpLost:0};
        entry.casts+=data.casts;entry.hpLost+=data.hpLost;entry.maxHpLost=Math.max(entry.maxHpLost,data.maxHpLost);
    }
    for(const entry of Object.values(spellDamage))entry.meanHpLostPerCast=ratio(entry.hpLost,entry.casts);
    return {runs:runs.length,wins,deaths,timeouts,winRate:ratio(wins,runs.length),deathRate:ratio(deaths,runs.length),timeoutRate:ratio(timeouts,runs.length),
        endedAlive:runs.length-deaths,totals,spellDamage:{completeRuns:runs.filter(r=>r.spellDamage!==null).length,bySpell:spellDamage},
        playerHitRate:ratio(totals.playerHits,totals.playerHits+totals.playerMisses),monsterHitRate:ratio(totals.monsterHits,totals.monsterHits+totals.monsterMisses),
        pooledDamageDealtPerSecond:ratio(totals.damageDealt*1000,totals.elapsedMs),pooledDamageReceivedPerSecond:ratio(totals.damageReceived*1000,totals.elapsedMs),
        damageDealt:dist(r=>r.stats.damageDealt),damageReceived:dist(r=>r.stats.damageReceived),
        durationSeconds:dist(r=>r.stats.elapsedMs/1000),winningDurationSeconds:distribution(runs.filter(r=>r.outcome==='win').map(r=>r.stats.elapsedMs/1000)),
        finalHP:dist(r=>r.final.player.hp),finalHPFraction:dist(r=>r.final.player.hp/r.final.player.maxHP),
        spellsPerRun:dist(r=>sum(Object.values(r.stats.spells)))};
}
function runEncounter(runtime,arena,scenario,seed,{policy,maxFrames,detail}){
    const s=clone(scenario);s.seed=seed;
    const spawned=arena.loadScenario(s);
    const g=arena.currentGame;
    const initial=clone(g.arenaState()), initialProfile=clone(g.exportArenaPlayer());
    let frames=0,inputs=0;
    const inputTrace=[];
    while(frames<maxFrames&&!g.isGameOver&&!g.player.isDead&&g.monsters.some(m=>!m.isDead)){
        const key=policy==='melee'?meleeInput(g):null;
        if(key!==null){
            if(detail)inputTrace.push({frame:frames,key:`Numpad${key}`});
            runtime.tap(String(key),`Numpad${key}`);inputs++;
        }
        // A death or final kill may occur on a keyboard input itself. Do not
        // add another frame (and a possible regeneration tick) after it.
        if(g.isGameOver||g.player.isDead||!g.monsters.some(m=>!m.isDead))break;
        runtime.tick(1);frames++;
    }
    const final=clone(g.arenaState()), telemetry=g.arenaTelemetry.export(), stats=telemetry.summary;
    // The underlying telemetry keeps exact cast counts but bounds event memory.
    // Do not silently treat a truncated tail as a full spell damage distribution.
    const spellDamage=stats.omittedEvents?null:{};
    if(spellDamage)for(const event of telemetry.events)if(event.kind==='spell'){
        const key=String(event.spell), entry=spellDamage[key]??={casts:0,hpLost:0,maxHpLost:0};
        const damage=Number(event.hpLost??0);entry.casts++;entry.hpLost+=damage;entry.maxHpLost=Math.max(entry.maxHpLost,damage);
    }
    const outcome=g.isGameOver||g.player.isDead?'death':g.monsters.every(m=>m.isDead)?'win':'timeout';
    const result={seed,outcome,frames,inputs,spawned,initialSha256:hash({initial,player:initialProfile}),spawnSha256:hash(initial.monsters),initial,final,stats,spellDamage};
    if(detail){result.inputTrace=inputTrace;result.events=telemetry.events;}
    return result;
}
function runBatch(scenarios,options,onRun=()=>{}){
    if(!Array.isArray(scenarios)||scenarios.length<1||scenarios.length>2)throw new Error('Expected one or two scenarios');
    for(const s of scenarios)if(!s||!modules.isValidLevelSeed(s.seed))throw new Error('Invalid scenario seed');
    const {runs,maxFrames,detailRuns,policy,seed=scenarios[0].seed}=options;
    if(!modules.isValidLevelSeed(seed)||!Number.isSafeInteger(runs)||runs<1||runs>10000||
        !Number.isSafeInteger(maxFrames)||maxFrames<1||maxFrames>216000||
        !Number.isSafeInteger(detailRuns)||detailRuns<0||detailRuns>runs||!['melee','wait'].includes(policy))throw new Error('Invalid arena batch options');
    const saved={log:console.log,info:console.info,debug:console.debug};
    let runtime,arena;
    const groups=scenarios.map((s,i)=>({label:i?'B':'A',scenario:clone(s),monster:MONSTER_DEFINITIONS[s.encounter?.type]?.name??null,results:[]}));
    try{
        console.log=console.info=console.debug=()=>{};
        // Reuse one parked host; each loadScenario creates and disposes a real
        // isolated Game with a fresh RNG. No simulation state crosses runs.
        runtime=createRuntime(0);arena=new ArenaSession(runtime.game,runtime.app);
        for(let i=0;i<runs;i++)for(const group of groups){
            const result=runEncounter(runtime,arena,group.scenario,(seed+i)>>>0,{policy,maxFrames,detail:i<detailRuns});
            group.results.push(result);
            onRun(group.label,i+1,runs,result);
        }
    }finally{
        try{arena?.exit();runtime?.game.dispose();}finally{runtime?.dispose();Object.assign(console,saved);}
    }
    for(const group of groups)group.summary=aggregate(group.results);
    const output={version:'arena-batch-v1',options:{seed,runs,maxFrames,detailRuns,policy,frameMs:FRAME_MS},
        limitations:['Fixed 60 Hz production Game with headless presentation.','Melee policy pursues the closest target using exact positions; no consumable use, gear changes, defensive decisions or ranged player attacks. Wait policy issues no input.','Wins require all live enemies (including offspring and escorts) to be gone with the player alive. Death takes priority. Timeouts are not wins.','Changing the seed can change rolled monster HP and groups; matched seeds do not guarantee identical random draws after different actions.','Damage dealt counts player melee HP loss; damage received counts actual player HP loss, including indirect effects. Hit rates exclude spells. DPS includes approach and idle time.','Detailed events follow CombatTelemetry retention limits; omittedEvents reports dropped history. Per-spell direct HP loss excludes runs with truncated events (completeRuns reports coverage). Percentiles use nearest rank.'],groups};
    if(groups.length===2){
        const [a,b]=groups, paired=a.results.map((r,i)=>({seed:r.seed,a:r.outcome,b:b.results[i].outcome,matchingSpawn:r.spawnSha256===b.results[i].spawnSha256,damageReceivedDelta:b.results[i].stats.damageReceived-r.stats.damageReceived,damageDealtDelta:b.results[i].stats.damageDealt-r.stats.damageDealt}));
        output.comparison={direction:'B minus A',matchingSpawns:paired.filter(p=>p.matchingSpawn).length,winRateDelta:b.summary.winRate-a.summary.winRate,deathRateDelta:b.summary.deathRate-a.summary.deathRate,
            winsOnlyA:paired.filter(p=>p.a==='win'&&p.b!=='win').length,winsOnlyB:paired.filter(p=>p.b==='win'&&p.a!=='win').length,
            meanPairedDamageReceivedDelta:sum(paired.map(p=>p.damageReceivedDelta))/runs,meanPairedDamageDealtDelta:sum(paired.map(p=>p.damageDealtDelta))/runs,paired};
    }
    return output;
}
module.exports={runBatch,aggregate,distribution};
