/* Utumno Balance Lab M2 — automated headless dungeon exploration.
 * Actual OriginalDungeonLayout, MonsterSpawner, MonsterSystem, CombatSystem, Player, LootSystem.
 * Bot exploration/targeting is an approximation of human input, NOT original-game AI.
 */
const fs=require('node:fs'),path=require('node:path'),cp=require('node:child_process');
const ts=require('typescript'),Module=require('node:module');
const prior=require.extensions['.ts'];
require.extensions['.ts']=(mod,file)=>mod._compile(ts.transpileModule(fs.readFileSync(file,'utf8'),{fileName:file,compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText,file);
const root=path.resolve(__dirname,'..');
const load=p=>require(path.join(root,'src',p));
const {OriginalDungeonLayout,ORIGINAL_DUNGEON_WIDTH,ORIGINAL_DUNGEON_HEIGHT}=load('dungeon/OriginalDungeonLayout.ts');
const {originalStairArrival}=load('dungeon/OriginalStairPlacement.ts');
const {MonsterSpawner}=load('systems/MonsterSpawner.ts');
const {OriginalDungeonPressure}=load('systems/OriginalDungeonPressure.ts');
const {MonsterSystem}=load('systems/MonsterSystem.ts');
const {ORIGINAL_ENERGY_STEP_MS}=load('systems/OriginalEnergy.ts');
const {PlayerCombatSystem}=load('systems/PlayerCombatSystem.ts');
const {MovementSystem}=load('systems/MovementSystem.ts');
const {GroundItemSystem}=load('systems/GroundItemSystem.ts');
const {TreasureChestSystem}=load('systems/TreasureChestSystem.ts');

const {Player}=load('entities/Player.ts');
const {MonsterType}=load('entities/Monster.ts');
const {TileType}=load('dungeon/Tile.ts');
const {canWalkAt}=load('systems/StairCollision.ts');
const {stairAtEntrance}=load('systems/StairFootprint.ts');
const args={}; for(let i=2;i<process.argv.length;i++){if(process.argv[i].startsWith('--')){const key=process.argv[i].slice(2); args[key]=process.argv[++i];}}
const num=(key,fallback,min,max)=>{const v=args[key]===undefined?fallback:Number(args[key]);if(!Number.isSafeInteger(v)||v<min||v>max)throw Error(`Invalid --${key}: ${args[key]}`);return v;};
const runs=num('runs',10,1,100000),maxDepth=num('max-depth',25,1,1000),seed=num('seed',12345,0,4294967295),maxTicks=num('max-ticks',6000,10,1000000);
const strategy=args.strategy||'balanced';if(!['aggressive','balanced','cautious','health-aware'].includes(strategy))throw Error('Invalid --strategy');
const detail=num('detailed-runs',3,0,1000);
// Explicit absolute seeds reproduce their original independent RNG streams.
const targetSeeds=args['target-seeds']?args['target-seeds'].split(',').map(v=>Number(v.trim())):null;
if(targetSeeds&&(!targetSeeds.length||targetSeeds.some(v=>!Number.isSafeInteger(v)||v<0||v>4294967295)||new Set(targetSeeds).size!==targetSeeds.length))throw Error('Invalid --target-seeds: unique comma-separated unsigned integers required');
const failureTailEvents=num('failure-tail-events',600,0,10000);
const snapshotEvery=num('snapshot-every',100,1,1000000);
const retreatDamagePct=num('depth-retreat-damage-pct',140,40,1000),retryKills=num('depth-retry-kills',8,1,1000),maxVisits=num('max-depth-visits',80,1,10000);

const recoverBelow=num('recover-below',60,1,99),resumeAt=num('resume-at',90,recoverBelow+1,100),clearTarget=num('clear-target',80,1,100);
const recoveryThreatRadius=num('recovery-threat-radius',2,1,20),retreatSearchRadius=num('retreat-search-radius',6,2,15);
const actionMs=num('action-ms',150,10,5000),frameMs=num('frame-ms',50,1,100);
const framePattern=args['frame-pattern']?args['frame-pattern'].split(',').map(Number):[frameMs];
if(!framePattern.length||framePattern.length>1000||framePattern.some(n=>!Number.isSafeInteger(n)||n<1||n>100))throw Error('Invalid --frame-pattern: comma-separated integer frame durations 1..100ms');
const scenario=args.scenario||'normal';if(!['normal','forced-stair'].includes(scenario))throw Error('Invalid --scenario');
const out=path.resolve(args.out||path.join(root,'simulation-results',`dungeon-${strategy}-s${seed}-n${runs}`));
fs.mkdirSync(out,{recursive:true});
const rng=initial=>{let s=initial>>>0;return ()=>{s=(s+0x6D2B79F5)>>>0;let t=s;t=Math.imul(t^t>>>15,t|1);t^=t+Math.imul(t^t>>>7,t|61);return ((t^t>>>14)>>>0)/4294967296;};};
const key=(x,y)=>x+','+y,dist=(a,b)=>Math.abs(a.x-b.x)+Math.abs(a.y-b.y);
const dirs=[[0,-1],[0,1],[-1,0],[1,0]];
function pathTo(level,start,goal,blocked){const q=[start],seen=new Set([key(start.x,start.y)]),prev=new Map();let i=0,found=false;const end=key(goal.x,goal.y);while(i<q.length){const p=q[i++],pk=key(p.x,p.y);if(pk===end){found=true;break;}for(const [dx,dy] of dirs){const x=p.x+dx,y=p.y+dy,k=key(x,y);if(seen.has(k)||blocked.has(k)||!canWalkAt(level,x,y))continue;seen.add(k);prev.set(k,pk);q.push({x,y});}}if(!found)return null;const result=[];let cur=end;while(cur!==key(start.x,start.y)){const [x,y]=cur.split(',').map(Number);result.unshift({x,y});cur=prev.get(cur);if(!cur)return null;}return result;}
const itemStats=item=>item?{name:item.name,type:item.type,damage:item.damage??null,defense:item.defense,strength:item.strength,equipmentSlot:item.equipmentSlot??null,visualId:item.visualId??null}:null;
// M2.39.3: observational equipment telemetry; no gameplay or RNG calls.
const equipmentSnapshot=player=>({
  weaponStats:JSON.stringify(itemStats(player.equippedWeapon)),
  armorSlots:JSON.stringify(Object.fromEntries(Object.entries(player.equippedArmorSlots).map(([slot,item])=>[slot,itemStats(item)]))),
  xp:player.experience,
  xpToNextLevel:player.experienceToNextLevel,
  poisonRemainingMs:player.poisonRemainingMs,
  paralysisRemainingMs:player.paralysisRemainingMs,
  inventoryCount:player.inventory.length
});
const sameItemStats=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
// M2.39.9: observational maximum raw damage per monster action.
// This is deliberately NOT an exact damage-after-defence prediction.
const monsterThreatSnapshot=(m,player)=>{
 const blows=m.originalBlows?.length?m.originalBlows.map(b=>({method:b.method,effect:b.effect,dice:b.dice,maxRawDamage:b.dice[0]*b.dice[1]})):null;
 const maxRawDamage=blows?blows.reduce((n,b)=>n+b.maxRawDamage,0):(m.attackDice?m.attackDice[0]*m.attackDice[1]:m.damage);
 return {type:MonsterType[m.type],distance:dist(m,player),hp:m.health,maxHp:m.maxHealth,maxRawDamage,playerHp:player.health,playerMaxHp:player.maxHealth,playerDefense:player.defensePower,rawDamageToCurrentHpRatio:player.health?Number((maxRawDamage/player.health).toFixed(3)):null,originalSpeed:m.actionInterval,blows,attackEffect:m.attackEffect||null,warning:maxRawDamage>=player.health?'raw-potential-one-hit':maxRawDamage*2>=player.health?'raw-potential-two-hit':'lower-raw-threat'};
};

// M2.39.10: conservative bot-only avoidance. Estimates are raw upper bounds,
// not predictions of damage after defence or of actual hit probability.
const avoidThreat=(m,player)=>{
 const t=monsterThreatSnapshot(m,player);
 const effect=t.blows?.some(b=>b.effect && !['HURT','NONE'].includes(String(b.effect).toUpperCase())) || !!t.attackEffect;
 return t.maxRawDamage>=Math.max(3,player.maxHealth*0.60) ||
        t.maxRawDamage>=Math.max(2,player.health*0.85) || effect;
};
// M2.39.12: bot-only, conservative encounter awareness. Raw damage is a
// screening estimate, not a replacement for production combat resolution.
const encounterRisk=(target,alive,player)=>{
 const nearby=alive.filter(m=>m!==target && !m.isDead && dist(m,target)<=3);
 const dangerous=nearby.filter(m=>avoidThreat(m,player));
 const raw=monsterThreatSnapshot(target,player).maxRawDamage+
   nearby.filter(m=>dist(m,target)<=2).reduce((n,m)=>n+monsterThreatSnapshot(m,player).maxRawDamage,0);
 return {nearby:nearby.length,dangerous:dangerous.length,raw,
   unsafe:dangerous.length>0 || raw>=Math.max(3,player.health*0.75) || nearby.length>=3};
};
const tacticalEscape=(level,player,alive,visited)=>{
 const occupied=new Set(alive.map(m=>key(m.x,m.y)));
 const riskAt=p=>alive.reduce((score,m)=>{
   const d=dist(m,p),raw=monsterThreatSnapshot(m,player).maxRawDamage;
   return score+(d===1?100:d===2?35:d===3?10:0)*(avoidThreat(m,player)?2:1)+
     (d<=2?raw*3:0);
 },0);
 const current=riskAt(player);
 const options=dirs.map(([dx,dy])=>({x:player.x+dx,y:player.y+dy}))
   .filter(p=>canWalkAt(level,p.x,p.y)&&!occupied.has(key(p.x,p.y)))
   .map(p=>({p,risk:riskAt(p),known:visited.has(key(p.x,p.y))}))
   .sort((a,b)=>a.risk-b.risk || Number(b.known)-Number(a.known));
 return options.length && options[0].risk<current ? {...options[0],current}:null;
};
const rows=[],depthRows=[],events=[],behaviorRows=[],navigationFailures=[],failureInvestigations=[],progressRows=[],activityRows=[],deathRows=[],stairRows=[];const originalRandom=Math.random,originalLog=console.log;
// Progress is written to stderr so stdout remains machine-readable JSON.
const progressWidth=28;
const progressScale=Math.max(1,Math.min(100,Number(process.env.UTUMNO_PROGRESS_SCALE)||100));
const progressBase=Math.max(0,Math.min(99,Number(process.env.UTUMNO_PROGRESS_BASE)||0));
let progressLast=-1;
function showProgress(completed,total){
 const pct=Math.floor(completed/total*100);
 if(pct===progressLast)return;
 progressLast=pct;
 const overall=Math.min(100,progressBase+Math.round(pct*progressScale/100));
 const fill=Math.round(overall*progressWidth/100);
 process.stderr.write('\rSimulation ['+'#'.repeat(fill)+'-'.repeat(progressWidth-fill)+'] '+String(overall).padStart(3)+'% ('+completed+'/'+total+' runs)'+(completed===total?'\n':''));
}
const start=Date.now();
const runCount=targetSeeds?targetSeeds.length:runs;
showProgress(0,runCount);
try{
 console.log=()=>{};
 for(let run=0;run<runCount;run++){
  const runSeed=targetSeeds?targetSeeds[run]:(seed+run)>>>0;
  const eventTail=[];let lastDecision=null;const underlyingRandom=rng(runSeed);let rngCount=0;const rngHistory=[];Math.random=()=>{const value=underlyingRandom();rngHistory.push({index:++rngCount,value});return value};
  const player=new Player(0,0),spawner=new MonsterSpawner();
  // Render-free adapters: production systems own all loot and chest state.
  const noRender={add(){},remove(){},clear(){},updateVisibility(){},setLevel(){}};
  const ground=new GroundItemSystem(noRender),combat=new PlayerCombatSystem(ground),chests=new TreasureChestSystem(noRender);
  let totalTicks=0,totalElapsedMs=0,kills=0,damageTaken=0,healed=0,items=0,attacks=0,monsterAttacks=0,depthReached=0,reason='max-depth',stuck=0;
  let lastHarm=null;const actionCounts={};let lastSnapshotTick=-1;
  let currentDepth=1,visitCount=0,ascents=0,descents=0,maxDepthVisited=1;
  const depthRetreats=new Map();let retreatToUp=false;let regenerationReturnDepth=null;
  const progressSnapshot=(phase,force=false)=>{
    if(!force && (totalTicks===lastSnapshotTick || totalTicks%snapshotEvery!==0))return;
    lastSnapshotTick=totalTicks;
    progressRows.push({run,seed:runSeed,tick:totalTicks,elapsedMs:totalElapsedMs,depth:depthReached,phase,
      x:player.x,y:player.y,level:player.level,xp:player.experience,xpToNextLevel:player.experienceToNextLevel,
      hp:player.health,maxHp:player.maxHealth,defense:player.defensePower,gold:player.gold,
      kills,items,damageTaken,healed,attacks,monsterAttacks,
      poisonRemainingMs:player.poisonRemainingMs,paralysisRemainingMs:player.paralysisRemainingMs,
      weapon:player.equippedWeapon?.name||'Unarmed',...equipmentSnapshot(player)});
  };
  let depthClockStartMs=0;
  // Production Game.originalMonsterUpdateTimer survives ordinary depth transitions.
  // Reset only when starting a new independent simulation run.
  let originalMonsterClock=0;
  // Optional deterministic state snapshots from the SAME simulator execution path.
  // Snapshots are emitted at every action and depth boundary; no gameplay changes.
  let snapshotLevel=null,snapshotMonsters=null,snapshotGround=null,snapshotChests=null;
  const stateCheckpoint=(phase)=>{
    if(run>=detail||!args['state-checkpoints'])return;
    const monstersNow=(snapshotMonsters||[]).map(m=>({
      x:m.x,y:m.y,hp:m.health,dead:!!m.isDead,type:m.type
    })).sort((a,b)=>a.y-b.y||a.x-b.x||String(a.type).localeCompare(String(b.type)));
    event('state-checkpoint',{
      phase,position:{x:player.x,y:player.y},xp:player.experience,
      gold:player.gold,weapon:player.equippedWeapon?.name||'Unarmed',weaponStats:itemStats(player.equippedWeapon),
      defense:player.defensePower,monsters:monstersNow,
      alive:monstersNow.filter(m=>!m.dead).length
    });
  };
  let recoveryAudit=null;
  const event=(kind,extra={})=>{
    // Aggregate from production frame events, even for runs without detailed logs.
    if(recoveryAudit){
      if(kind==='bot-decision'){
        const next=extra.reason==='tactical-retreat'?'retreat':extra.reason==='health-recovery'?'wait':extra.reason==='forced-defense'?'defense':'other';
        recoveryAudit.lastAction=next;
        if(next==='retreat')recoveryAudit.retreatActions++;
        if(next==='wait')recoveryAudit.waitActions++;
      }else if(kind==='regen'){
        const gain=extra.hpGained||0;
        if(recoveryAudit.lastAction==='retreat')recoveryAudit.hpRegenRetreat+=gain;
        else if(recoveryAudit.lastAction==='wait')recoveryAudit.hpRegenWait+=gain;
        else if(recoveryAudit.lastAction==='defense')recoveryAudit.hpRegenDefense+=gain;
        else recoveryAudit.hpRegenOther+=gain;
      }else if(kind==='damage'){
        if(recoveryAudit.lastAction==='retreat')recoveryAudit.damageDuringRetreat+=extra.damage||0;
        if(recoveryAudit.lastAction==='wait')recoveryAudit.damageDuringWait+=extra.damage||0;
      }else if(kind==='recovery-end' && extra.reason==='health-restored'){
        recoveryAudit.recoveryCompleted++;
        if(recoveryAudit.retreatActions>recoveryAudit.retreatAtRecoveryStart)recoveryAudit.recoveryCompletedWithRetreat++;
      }else if(kind==='recovery-start'){
        recoveryAudit.retreatAtRecoveryStart=recoveryAudit.retreatActions;
      }
    }
    if(kind==='bot-decision'){
      lastDecision={depth:depthReached,tick:totalTicks,...extra};
      const activity=extra.reason||extra.action||'unknown';actionCounts[activity]=(actionCounts[activity]||0)+1;
      progressSnapshot('interval');
    }
    if(kind==='damage' || kind==='status-damage')lastHarm={tick:totalTicks,depth:depthReached,kind,damage:extra.damage??0,effect:extra.effect||null};
    // Bounded diagnostic ring: captures the final sequence for every targeted run,
    // including seeds excluded from --detailed-runs.
    if(failureTailEvents>0){
      const diagnostic={depth:depthReached,tick:totalTicks,elapsedMs:totalElapsedMs,kind,hp:player.health,maxHp:player.maxHealth,...extra};
      if(eventTail.length>=failureTailEvents)eventTail.shift();
      eventTail.push(diagnostic);
    }
    if(! (run<detail))return;
    // Do not let event metadata override the authoritative cumulative clock.
    if(Object.prototype.hasOwnProperty.call(extra,'elapsedMs') || Object.prototype.hasOwnProperty.call(extra,'depthElapsedMs'))
      throw Error('Event metadata must not override clock fields');
    events.push({run,seed:runSeed,tick:totalTicks,elapsedMs:totalElapsedMs,
      depthElapsedMs:totalElapsedMs-depthClockStartMs,depth:depthReached,kind,
      level:player.level,hp:player.health,maxHp:player.maxHealth,defense:player.defensePower,...extra,visit:visitCount});
  };
  let enteringFrom='up';
  for(;currentDepth<=maxDepth&&!player.isDead&&visitCount<maxVisits;){
   const depth=currentDepth;visitCount++;maxDepthVisited=Math.max(maxDepthVisited,depth);
   depthReached=depth;depthClockStartMs=totalElapsedMs;
   const level=new OriginalDungeonLayout().generate(ORIGINAL_DUNGEON_WIDTH,ORIGINAL_DUNGEON_HEIGHT,depth);
   const arrival=originalStairArrival(level,enteringFrom);
   player.x=arrival.x;player.y=arrival.y;
   const monsters=spawner.spawn(level,player.x,player.y),ai=new MonsterSystem(level),movement=new MovementSystem(level);
   ground.clear();chests.clear();chests.spawn(level,player,monsters);ground.populateFloor(level,player,monsters);
   const pressure=(scenario!=='forced-stair')
     ? new OriginalDungeonPressure(level,spawner,monsters,player,Math.random,
       ()=>[...chests.listPositions(),...ground.listPositions()]) : null;
   if(pressure)pressure.generateTraps([...chests.listPositions(),...ground.listPositions()]);
   let trapdoorTriggered=false;
   const triggerTrap=()=>{
     if(!pressure)return;
     const result=pressure.triggerAt(player.x,player.y);
     if(!result)return;
     event('trap-trigger',{effect:result.kind,damage:result.damage,added:result.addedMonsters.length,
       x:player.x,y:player.y,descend:result.descend});
     damageTaken+=result.damage;depthDamage+=result.damage;
     if(result.descend)trapdoorTriggered=true;
   };
   snapshotLevel=level;snapshotMonsters=monsters;snapshotGround=ground;snapshotChests=chests;
   const exitPositions=[],upPositions=[];
   for(let y=0;y<level.height;y++)for(let x=0;x<level.width;x++)
     if(canWalkAt(level,x,y)){const direction=stairAtEntrance(level,x,y,depth);if(direction==='down')exitPositions.push({x,y});else if(direction==='up')upPositions.push({x,y});}
   let depthKills=0,depthDamage=0,depthTicks=0,visited=new Set(),unreachable=0,depthElapsedMs=0,frameIndex=0,inputTimer=0;
  // Match Game.updateRealtime's original energy clock, persistent across depth transitions.
  const runMonsterStep=()=>{
    const hpBeforeAI=player.health,poisonBeforeAI=player.poisonRemainingMs,paralysisBeforeAI=player.paralysisRemainingMs;
    event('ai-before',{rngCount,monsters:monsters.map((m,id)=>({id,x:m.x,y:m.y,hp:m.health,dead:!!m.isDead,type:m.type}))});
    ai.update(monsters,player);
    if(player.poisonRemainingMs>poisonBeforeAI)event('status-applied',{effect:'poison',remainingMs:player.poisonRemainingMs});
    if(player.paralysisRemainingMs>paralysisBeforeAI)event('status-applied',{effect:'paralysis',remainingMs:player.paralysisRemainingMs});
    if(player.health<hpBeforeAI){monsterAttacks++;const d=hpBeforeAI-player.health;damageTaken+=d;depthDamage+=d;event('damage',{damage:d});}
    event('ai-boundary',{rngCount,monsters:monsters.map((m,id)=>({id,x:m.x,y:m.y,hp:m.health,dead:!!m.isDead,type:m.type}))});
  };

   let committedRetreatGoal=null,retreatGoalReuses=0,retreatGoalSwitches=0,retreatGoalInvalidations=0;
   let previousRetreatTile=null,retreatReversalsRejected=0;
   let descended=false,ascended=false;const initialMonsters=monsters.length;
   const priorRetreat=depthRetreats.get(depth+1);
   const entryLevel=player.level;
   let retryUnlockLogged=false;
   const retryLocked=()=>!!priorRetreat && (player.level<=priorRetreat.level && player.defensePower<=priorRetreat.defense && JSON.stringify(itemStats(player.equippedWeapon))===priorRetreat.weapon);
   // A training-floor refresh is a deliberate down/up round trip, not a retry.
   // Even a zero-action visit must have entry/exit records and a CSV row.
   if(regenerationReturnDepth===depth){
     regenerationReturnDepth=null;
     const returnStairs=stairAtEntrance(level,player.x,player.y,depth)==='up'?{x:player.x,y:player.y}:undefined;
     if(!returnStairs){reason='invalid-regeneration-return-stair';event('training-floor-regeneration-error',{depth,reason});break;}
     event('depth-enter',{monsters:monsters.length,x:player.x,y:player.y,aiClockMs:originalMonsterClock});stateCheckpoint('depth-enter');
     event('training-floor-regeneration-return',{fromDepth:depth,toDepth:depth-1});
     event('stair-up',{x:player.x,y:player.y});
     depthRows.push({run,seed:runSeed,visit:visitCount,depth,level:player.level,hp:player.health,maxHp:player.maxHealth,defense:player.defensePower,weapon:player.equippedWeapon?.name||'Unarmed',kills:0,damage:0,ticks:0,elapsedMs:0,monsters:monsters.length,...equipmentSnapshot(player)});
     stateCheckpoint('depth-exit');event('depth-exit',{kills:0,ticks:0,reason:'training-floor-regeneration-return',descended:false,aiClockMs:originalMonsterClock});
     stairRows.push({run,seed:runSeed,tick:totalTicks,fromDepth:depth,toDepth:depth-1,direction:'up',visit:visitCount,level:player.level,hp:player.health,kills});
     ascents++;enteringFrom='down';currentDepth=depth-1;retreatToUp=false;
     continue;
   }
   let refreshTrainingFloor=false;
   let floorDamage=0;let recovering=false,recoveryWaits=0,recoveryStarts=0,recoveryInterruptions=0,lowHpEngagements=0,exitChosen=0;let recoveryLastHp=player.health,recoveryEpisodeTicks=0,recoveryThreatInterruptions=0,recoveryHpGained=0,recoveryMaxEpisodeTicks=0;let retreatSteps=0,retreatStarts=0,retreatFailures=0,retreatSuccesses=0,retreatThreatAtStart=0,retreatMode=false,forcedLowHpFights=0,healedWhileWaiting=0;
   // Audit-only counters. No decisions, movement, AI or recovery rules are changed.
   let retreatSafeEscapes=0,retreatRecoveredWithoutEscape=0,retreatUnresolved=0,retreatNoRouteDecisions=0,retreatDistanceGains=0,retreatDistanceLosses=0,retreatDistanceUnchanged=0,retreatPeakDistance=0,retreatEpisodeSteps=0,retreatEpisodeStartTick=0;
   let unreachableNoGoals=0,unreachableNoPaths=0,unreachableExitGoals=0,unreachableMonsterGoals=0;let blockerApproaches=0,blockerAttacks=0,blockerNoRoute=0;
   recoveryAudit={lastAction:'other',retreatActions:0,waitActions:0,hpRegenRetreat:0,hpRegenWait:0,hpRegenDefense:0,hpRegenOther:0,damageDuringRetreat:0,damageDuringWait:0,recoveryCompleted:0,recoveryCompletedWithRetreat:0,retreatAtRecoveryStart:0};
   const closeRetreat=(outcome,nearestThreat,hpPercent)=>{
     if(!retreatMode)return;
     if(outcome==='safe-distance')retreatSafeEscapes++;
     else if(outcome==='health-restored')retreatRecoveredWithoutEscape++;
     else retreatUnresolved++;
     event('retreat-audit-end',{outcome,nearestThreat,hpPercent,startThreat:retreatThreatAtStart,peakThreat:retreatPeakDistance,steps:retreatEpisodeSteps,decisions:depthTicks-retreatEpisodeStartTick});
     retreatMode=false;committedRetreatGoal=null;
   };
   if(scenario==='forced-stair'){
     // Controlled fixture: bypass navigation/combat ONLY to force the actual
     // production stair rule and exercise the simulator's depth-transition loop.
     // This is NOT proof of successful natural navigation or Game.loadLevel parity.
     for(const m of monsters)m.health=0;
     if(exitPositions.length){player.x=exitPositions[0].x;player.y=exitPositions[0].y;}
   }
   progressSnapshot('depth-enter',true);event('depth-enter',{monsters:monsters.length,x:player.x,y:player.y,aiClockMs:originalMonsterClock});stateCheckpoint('depth-enter');
   if(scenario==='forced-stair'){
     if(stairAtEntrance(level,player.x,player.y,depth)!=='down')throw Error('Forced fixture lacks a valid down stair');
     event('stair-down',{x:player.x,y:player.y});descended=true;reason='max-depth';
   }
   while(!descended&&!player.isDead&&depthTicks<maxTicks&&totalTicks<maxTicks){
    totalTicks++;depthTicks++;const beforeHp=player.health;
    // Production Game.updateRealtime: combat cooldown is advanced BEFORE input.
    // The first bot action occurs within the first frame, not at t=0.
    let firstDt;
    // Frame-first input: cooldown update, input timer decrement, then action.
    // The frame's regeneration and AI happen after the input action.
    do {
      firstDt=framePattern[frameIndex++%framePattern.length];
      event('frame-start',{dt:firstDt,frameIndex});
      combat.update(firstDt);totalElapsedMs+=firstDt;depthElapsedMs+=firstDt;
      inputTimer=Math.max(0,inputTimer-firstDt);
      if(inputTimer>0){
        const hpBeforeRegen=player.health;const poisonBefore=player.poisonRemainingMs;const paralysisBefore=player.paralysisRemainingMs;
        player.updateRegeneration(Math.min(firstDt,100));
        if(player.health>hpBeforeRegen){healed+=player.health-hpBeforeRegen;event('regen',{deltaMs:firstDt,hpGained:player.health-hpBeforeRegen});}
        if(player.health<hpBeforeRegen){const damage=hpBeforeRegen-player.health;damageTaken+=damage;depthDamage+=damage;event('status-damage',{effect:'poison',damage});}
        if(poisonBefore>0&&player.poisonRemainingMs===0)event('status-expired',{effect:'poison'});
        if(paralysisBefore>0&&player.paralysisRemainingMs===0)event('status-expired',{effect:'paralysis'});
        originalMonsterClock+=firstDt;
        while(originalMonsterClock>=ORIGINAL_ENERGY_STEP_MS&&!player.isDead){originalMonsterClock-=ORIGINAL_ENERGY_STEP_MS;runMonsterStep();if(pressure)pressure.worldStep();}
        event('frame-end' ,{dt:firstDt,frameIndex,aiClockMs:originalMonsterClock});
      }
    } while(inputTimer>0&&!player.isDead);
    if(player.isDead)break;
    inputTimer=actionMs;
    stateCheckpoint('before-input');
    event('input-action',{frameMs:firstDt});
    // One bot input action every actionMs; real-time systems advance in small frames.
    if(player.isParalyzed){
      event('bot-decision',{action:'wait',reason:'paralyzed',remainingMs:player.paralysisRemainingMs});
    }else{
    visited.add(key(player.x,player.y));
    const alive=monsters.filter(m=>!m.isDead),adjacent=alive.filter(m=>dist(m,player)===1);
    const hpPercent=player.maxHealth>0?100*player.health/player.maxHealth:0;
    if(strategy==='health-aware' && totalTicks%snapshotEvery===0){
      const threats=alive.map(m=>monsterThreatSnapshot(m,player)).sort((a,b)=>b.maxRawDamage-a.maxRawDamage);
      event('monster-threat-audit',{depth,playerHp:player.health,playerDefense:player.defensePower,nearby:threats.filter(t=>t.distance<=6),highRisk:threats.filter(t=>t.warning!=='lower-raw-threat').length});
    }
    if(priorRetreat && !retryLocked() && !retryUnlockLogged){retryUnlockLogged=true;event('depth-retry-unlocked',{targetDepth:depth+1,level:player.level,defense:player.defensePower,weapon:itemStats(player.equippedWeapon),hpPercent});}
    if(depth>1 && !retreatToUp && upPositions.length && depthDamage>=player.maxHealth*retreatDamagePct/100 && hpPercent<resumeAt){retreatToUp=true;event('strategic-retreat',{depth,damage:depthDamage,hpPercent,upstairs:upPositions.length});}
    // Recovery is a persistent objective, not a fixed-length wait budget.
    // Threats may interrupt resting but do not cancel the recovery objective.
    const nearestThreat=alive.length?Math.min(...alive.map(m=>dist(m,player))):Infinity;
    if(strategy==='health-aware'){
      if(!recovering && hpPercent<recoverBelow){
        recovering=true;recoveryStarts++;recoveryLastHp=player.health;recoveryEpisodeTicks=0;
        event('recovery-start',{hpPercent,nearestThreat});
      }
      if(recovering){
        const gained=Math.max(0,player.health-recoveryLastHp);
        recoveryHpGained+=gained;recoveryLastHp=player.health;
        recoveryMaxEpisodeTicks=Math.max(recoveryMaxEpisodeTicks,recoveryEpisodeTicks);
        if(hpPercent>=resumeAt){
          recovering=false;
          if(retreatMode)closeRetreat('health-restored',nearestThreat,hpPercent);
          event('recovery-end',{hpPercent,reason:'health-restored',waitTicks:recoveryEpisodeTicks,nearestThreat});
        }
      }
      if(adjacent.length && hpPercent<recoverBelow)lowHpEngagements++;
    }
    // M2.25.9 diagnostic only: record every immediately available retreat choice.
    // No candidate is selected here and no gameplay RNG is consumed.
    if(strategy==='health-aware' && recovering && (nearestThreat<=recoveryThreatRadius+2 || adjacent.length)){
      const occupiedNow=new Set(alive.map(m=>key(m.x,m.y)));
      const adjacentOptions=dirs.map(([dx,dy])=>{
        const x=player.x+dx,y=player.y+dy,k=key(x,y);
        const walkable=canWalkAt(level,x,y),occupied=occupiedNow.has(k),known=visited.has(k);
        const threatDistance=alive.length?Math.min(...alive.map(m=>dist(m,{x,y}))):null;
        const exits=dirs.filter(([ex,ey])=>canWalkAt(level,x+ex,y+ey)&&!occupiedNow.has(key(x+ex,y+ey))).length;
        return {x,y,walkable,occupied,visited:known,threatDistance,exits,
          increasesDistance:threatDistance!==null&&threatDistance>nearestThreat};
      });
      event('tactical-audit',{position:{x:player.x,y:player.y},hpPercent,recovering,
        nearestThreat,adjacentMonsters:adjacent.length,
        monsters:alive.map(m=>({x:m.x,y:m.y,type:MonsterType[m.type],hp:m.health,distance:dist(m,player)})),
        options:adjacentOptions,weapon:player.equippedWeapon?.name||'Unarmed',defense:player.defensePower});
    }
    if(depthTicks%100===0){
      event('progress-audit',{depthTicks,progressDepthElapsedMs:depthElapsedMs,position:{x:player.x,y:player.y},
        hpPercent,nearestThreat,recovering,kills:depthKills,initialMonsters,
        visitedTiles:visited.size,recoveryWaits,retreatSteps,forcedLowHpFights,
        exitGoals:exitPositions.length,weapon:player.equippedWeapon?.name||'Unarmed'});
    }
    let retreatNext=null,retreatUsedUnknown=false,retreatGoalAction="none";
    if(recovering && nearestThreat<=recoveryThreatRadius){
      // Prefer known retreat routes. If none exists, permit an immediately
      // adjacent unvisited walkable tile that increases monster distance.
      // Unknown tiles are a last resort, never a magically known distant route.
      const occupied=new Set(alive.map(m=>key(m.x,m.y)));
      const currentSafety=nearestThreat;
      const options=[];
      for(const posKey of visited){
        const [x,y]=posKey.split(',').map(Number);
        const p={x,y};
        if(!canWalkAt(level,x,y)||occupied.has(posKey)||dist(p,player)>retreatSearchRadius)continue;
        const safety=Math.min(...alive.map(m=>dist(m,p)));
        if(safety<=currentSafety)continue;
        const route=pathTo(level,player,p,occupied);
        if(!route||!route.length||route.length>retreatSearchRadius)continue;
        // Prefer safety, but penalize long routes and tight spaces.
        const exits=dirs.filter(([dx,dy])=>canWalkAt(level,x+dx,y+dy)&&!occupied.has(key(x+dx,y+dy))).length;
        const score=safety*10-route.length*2+Math.min(exits,3);
        options.push({route,safety,score});
      }
      options.sort((a,b)=>b.score-a.score||a.route.length-b.route.length);
      // M2.25.13: retain a safe destination to avoid changing direction every turn.
      // Re-evaluate its route and safety against current monster positions.
      // Never persist a goal that is occupied, unreachable, or no longer safer
      // than the player's present tile. An overwhelmingly better option may override it.
      let chosen=options[0]||null;
      if(committedRetreatGoal){
        const prior=options.find(o=>{
          const goal=o.route[o.route.length-1];
          return goal.x===committedRetreatGoal.x&&goal.y===committedRetreatGoal.y;
        });
        if(prior && (!chosen || chosen.score-prior.score<=12)){
          chosen=prior;retreatGoalReuses++;retreatGoalAction='reuse';
        }else{
          retreatGoalInvalidations+=prior?0:1;
          retreatGoalSwitches++;
          retreatGoalAction=prior?'better-route':'unsafe-or-unreachable';
          committedRetreatGoal=null;
        }
      }
      if(chosen){
        retreatNext=chosen.route[0];
        const goal=chosen.route[chosen.route.length-1];
        committedRetreatGoal={x:goal.x,y:goal.y};
        if(retreatGoalAction==='none')retreatGoalAction='new';
      }
      // M2.25.12: expose the actual route ranking for loop diagnosis.
      // This is observation only: no route or score is changed.
      event('retreat-route-audit',{from:{x:player.x,y:player.y},hpPercent,
        nearestThreat,currentSafety,visitedCount:visited.size,
        selected:options.length?{next:options[0].route[0],goal:options[0].route[options[0].route.length-1],score:options[0].score,safety:options[0].safety,length:options[0].route.length}:null,
        alternatives:options.slice(0,5).map(o=>({next:o.route[0],goal:o.route[o.route.length-1],score:o.score,safety:o.safety,length:o.route.length}))});
      if(!retreatNext){
        // M2.25.10: do not force combat when a legal one-step escape exists.
        // Limit unknown exploration to adjacent tiles (no omniscient pathfinding).
        const fallback=[];
        for(const [dx,dy] of dirs){
          const x=player.x+dx,y=player.y+dy,k=key(x,y),p={x,y};
          if(visited.has(k)||occupied.has(k)||!canWalkAt(level,x,y))continue;
          const safety=Math.min(...alive.map(m=>dist(m,p)));
          if(safety<=currentSafety)continue;
          const exits=dirs.filter(([ex,ey])=>canWalkAt(level,x+ex,y+ey)&&!occupied.has(key(x+ex,y+ey))).length;
          fallback.push({p,safety,exits});
        }
        fallback.sort((a,b)=>b.safety-a.safety||b.exits-a.exits);
        if(fallback.length){retreatNext=fallback[0].p;retreatUsedUnknown=true;committedRetreatGoal=null;retreatGoalAction='unknown-fallback';event('retreat-unknown-fallback',{from:{x:player.x,y:player.y},to:retreatNext,beforeThreat:currentSafety,afterThreat:fallback[0].safety,alternatives:fallback.length});}
      }
      if(!retreatMode){retreatStarts++;retreatThreatAtStart=nearestThreat;retreatPeakDistance=nearestThreat;retreatEpisodeSteps=0;retreatEpisodeStartTick=depthTicks;retreatMode=true;event('retreat-start',{hpPercent,nearestThreat});}
      if(!retreatNext){retreatNoRouteDecisions++;committedRetreatGoal=null;}
      event('retreat-commitment',{action:retreatGoalAction,goal:committedRetreatGoal,next:retreatNext});
    }else if(retreatMode && recovering){
      retreatSuccesses++;closeRetreat('safe-distance',nearestThreat,hpPercent);
      event('retreat-end',{reason:'safe-distance',hpPercent,nearestThreat});
    }
    // M2.39.20: reject immediate retreat reversals unless they genuinely
    // improve separation. This is bot policy only; all movement/combat still
    // goes through production systems. Never block the only safe escape when
    // the monster has moved and returning is now actually safer.
    if(retreatNext && previousRetreatTile &&
       retreatNext.x===previousRetreatTile.x && retreatNext.y===previousRetreatTile.y){
      const nextSafety=alive.length?Math.min(...alive.map(m=>dist(m,retreatNext))):Infinity;
      if(nextSafety<=nearestThreat){
        event('retreat-reversal-rejected',{from:{x:player.x,y:player.y},to:retreatNext,
          currentSafety:nearestThreat,nextSafety});
        retreatReversalsRejected++;
        retreatNext=null;
        committedRetreatGoal=null;
      }
    }
    // Escape dangerous multi-monster encounters before choosing an attack.
    // Movement still uses the production MovementSystem and consumes a normal tick.
    if(!retreatNext && adjacent.length && !recovering){
      const unsafe=adjacent.some(m=>avoidThreat(m,player)||encounterRisk(m,alive,player).unsafe);
      if(unsafe){
        const escape=tacticalEscape(level,player,alive,visited);
        event('encounter-assessment',{depth,adjacent:adjacent.map(m=>({type:MonsterType[m.type],...encounterRisk(m,alive,player)})),escape:escape?escape.p:null});
        if(escape){retreatNext=escape.p;retreatUsedUnknown=!escape.known;
          event('tactical-escape-selected',{from:{x:player.x,y:player.y},to:escape.p,riskBefore:escape.current,riskAfter:escape.risk});}
      }
    }
    if(retreatNext){
      const dx=retreatNext.x-player.x,dy=retreatNext.y-player.y;
      event('bot-decision',{action:'move',reason:'tactical-retreat',unknownFallback:retreatUsedUnknown,dx,dy,from:{x:player.x,y:player.y},target:retreatNext});
      const retreatFrom={x:player.x,y:player.y};
      if(!movement.move(player,dx,dy)){reason='invalid-movement';break;}
      previousRetreatTile=retreatFrom;
      retreatSteps++;retreatEpisodeSteps++;
      const afterThreat=alive.length?Math.min(...alive.map(m=>dist(m,player))):Infinity;
      if(afterThreat>nearestThreat)retreatDistanceGains++;
      else if(afterThreat<nearestThreat)retreatDistanceLosses++;
      else retreatDistanceUnchanged++;
      retreatPeakDistance=Math.max(retreatPeakDistance,afterThreat);
      event('retreat-audit-step',{beforeThreat:nearestThreat,afterThreat,unknownFallback:retreatUsedUnknown,episodeSteps:retreatEpisodeSteps});
      event('move',{x:player.x,y:player.y,dx,dy});
      triggerTrap();
      const found=ground.pickup(player,depth);
      if(found){for(const item of found.items){const oldWeapon=player.equippedWeapon?.name||'Unarmed',oldWeaponStats=itemStats(player.equippedWeapon),oldDefense=player.defensePower;player.equipIfBetter(item);items++;if(!sameItemStats(oldWeaponStats,itemStats(player.equippedWeapon))||oldDefense!==player.defensePower)event('equipment-change',{item:item.name,itemStats:itemStats(item),equippedWeaponStats:itemStats(player.equippedWeapon),weapon:player.equippedWeapon?.name||'Unarmed',oldWeapon,oldDefense,newDefense:player.defensePower});}event('pickup',{gold:found.gold,items:found.items.map(i=>i.name)});}
    }else if(recovering && !adjacent.length){
      previousRetreatTile=null;
      recoveryWaits++;recoveryEpisodeTicks++;
      event('bot-decision',{action:'wait',reason:'health-recovery',hpPercent,nearestThreat,from:{x:player.x,y:player.y}});
    }else if(recovering && adjacent.length){
      previousRetreatTile=null;
      // Retreat is not viable from the currently known safe tiles. Fight to
      // create an opening; do not abandon recovery after this forced combat.
      retreatFailures++;forcedLowHpFights++;
      const target=adjacent.sort((a,b)=>a.health-b.health)[0];
      event('monster-engagement-risk',{forced:true,...monsterThreatSnapshot(target,player)});
      event('bot-decision',{action:'attack',reason:'forced-defense',target:{x:target.x,y:target.y,type:target.type},from:{x:player.x,y:player.y}});
      const hp=target.health,attackRngBefore=rngCount,killed=combat.attack(player,target,depth);
      event('attack-rng',{target:{x:target.x,y:target.y,type:target.type},hpBefore:hp,hpAfter:target.health,attackPower:player.attackPower,weapon:player.equippedWeapon?.name||'Unarmed',weaponDamage:player.equippedWeapon?.damage??null,rngBefore:attackRngBefore,rngAfter:rngCount,values:rngHistory.slice(attackRngBefore,rngCount),recentBefore:rngHistory.slice(Math.max(0,attackRngBefore-12),attackRngBefore)});
      if(target.health<hp){attacks++;event('attack',{monster:MonsterType[target.type],damage:hp-target.health});}
      if(killed){kills++;depthKills++;event('kill',{monster:MonsterType[target.type],xp:target.experienceReward});const deadIndex=monsters.indexOf(target);if(deadIndex<0)throw Error('Killed monster absent from active collection');monsters.splice(deadIndex,1);}
    }
    else
    if(adjacent.length){const target=adjacent.sort((a,b)=>Number(avoidThreat(a,player))-Number(avoidThreat(b,player)) || a.health-b.health)[0];if(avoidThreat(target,player))event('threat-forced-adjacent-engagement',{...monsterThreatSnapshot(target,player),reason:'adjacent-no-safe-escape-implemented'});event('monster-engagement-risk',{forced:false,...monsterThreatSnapshot(target,player)});event('bot-decision',{action:'attack',target:{x:target.x,y:target.y,type:target.type},from:{x:player.x,y:player.y}});const hp=target.health;const attackRngBefore=rngCount;const killed=combat.attack(player,target,depth);event('attack-rng',{target:{x:target.x,y:target.y,type:target.type},hpBefore:hp,hpAfter:target.health,attackPower:player.attackPower,weapon:player.equippedWeapon?.name||'Unarmed',weaponDamage:player.equippedWeapon?.damage??null,rngBefore:attackRngBefore,rngAfter:rngCount,values:rngHistory.slice(attackRngBefore,rngCount),recentBefore:rngHistory.slice(Math.max(0,attackRngBefore-12),attackRngBefore)});if(target.health<hp){attacks++;event('attack',{monster:MonsterType[target.type],damage:hp-target.health});}
      if(killed){kills++;depthKills++;event('kill',{monster:MonsterType[target.type],xp:target.experienceReward});
        // Match Game.movePlayer: killed monsters leave the active collection immediately.
        const deadIndex=monsters.indexOf(target);if(deadIndex<0)throw Error('Killed monster absent from active collection');
        monsters.splice(deadIndex,1);
      }
    }else if(strategy==='health-aware' && !retreatToUp && depth<maxDepth && (retryLocked() || depthKills<8 && player.level===entryLevel) && monsters.every(m=>m.isDead || avoidThreat(m,player)) && 100*player.health/player.maxHealth<resumeAt){
      // M2.39.8: An exhausted training floor has no navigation goals while
      // the next depth is retry-locked. Rest until the regeneration HP threshold.
      // Normal frame processing below still applies production HP regeneration,
      // poison, status effects, and monster AI; this is not a free heal.
      recoveryWaits++;
      event('bot-decision',{action:'wait',reason:'training-floor-regeneration-recovery',depth,hpPercent,requiredHpPercent:resumeAt});
    }else{
      // Explore toward nearest living monster, then toward an accessible stair approach.
      // Pathing uses actual dungeon walkability, not the game's interactive navigation controls.
      const occupied=new Set(alive.map(m=>key(m.x,m.y)));
      const goals=[];
      const avoidable=alive.filter(m=>avoidThreat(m,player));
      const safeTargets=alive.filter(m=>!avoidThreat(m,player) && !encounterRisk(m,alive,player).unsafe);
      for(const m of safeTargets){for(const [dx,dy] of dirs){const p={x:m.x+dx,y:m.y+dy};if(canWalkAt(level,p.x,p.y)&&!occupied.has(key(p.x,p.y)))goals.push({p,kind:'monster'});}}
      const clearPct=initialMonsters?100*(initialMonsters-alive.length)/initialMonsters:100;
      const floorExhausted=!safeTargets.length;
      if(avoidable.length && totalTicks%snapshotEvery===0)event('threat-avoidance-summary',{depth,avoided:avoidable.map(m=>MonsterType[m.type]),safeTargets:safeTargets.length});
      // A cleared set of *safe* targets is not permission to enter a more
      // dangerous floor. Earn progression through safe kills or a level-up.
      const trained=depthKills>=8 || player.level>entryLevel;
      const readyToDescend=!retreatToUp && !retryLocked() && trained && hpPercent>=resumeAt && (clearPct>=clearTarget || floorExhausted);
      const readyToRefresh=!retreatToUp && floorExhausted && !readyToDescend && depth<maxDepth && hpPercent>=resumeAt;
      if(floorExhausted && !trained && totalTicks%snapshotEvery===0)event('safe-farming-required',{depth,depthKills,entryLevel,currentLevel:player.level,avoided:avoidable.length});
      if(floorExhausted && !readyToDescend && !retreatToUp && depth<maxDepth && !readyToRefresh && totalTicks%snapshotEvery===0)event('training-floor-refresh-deferred',{depth,hpPercent,requiredHpPercent:resumeAt,reason:'recovering'});
      const wantUp=depth>1 && upPositions.length>0 && retreatToUp;
      if(wantUp){for(const p of upPositions)goals.push({p,kind:'up'});goals.splice(0,goals.length,...goals.filter(g=>g.kind==='up'));}
      if(readyToDescend || readyToRefresh){for(const p of exitPositions)goals.push({p,kind:readyToRefresh?'refresh':'exit'});}
      if(strategy==='health-aware' && (readyToDescend||readyToRefresh))goals.splice(0,goals.length,...goals.filter(g=>g.kind==='exit'||g.kind==='refresh'));
      goals.sort((a,b)=>dist(a.p,player)-dist(b.p,player));
      let best=null;
      for(const goal of goals){const p=pathTo(level,player,goal.p,occupied);if(p){
        const dangerousSteps=p.filter(step=>alive.some(m=>dist(step,m)<=1 && (avoidThreat(m,player)||encounterRisk(m,alive,player).unsafe))).length;
        const score=p.length+dangerousSteps*25;
        if(!best||score<best.score)best={path:p,kind:goal.kind,score,dangerousSteps};
      }if(best&&best.path.length<=1)break;}
      // M2.25.7: A living monster can block every route to a staircase.
      // Instead of giving up, find an accessible attack position next to a
      // monster occupying an otherwise valid route. Never path through its tile.
      if(!best && (readyToDescend||readyToRefresh||wantUp) && alive.length){
        const candidates=[];
        for(const exit of (wantUp?upPositions:exitPositions)){
          const openPath=pathTo(level,player,exit,new Set());
          if(!openPath)continue;
          for(const step of openPath){
            if(!occupied.has(key(step.x,step.y)))continue;
            const blocker=alive.find(m=>m.x===step.x&&m.y===step.y);
            if(!blocker)continue;
            for(const [dx,dy] of dirs){
              const approach={x:blocker.x+dx,y:blocker.y+dy};
              if(!canWalkAt(level,approach.x,approach.y)||occupied.has(key(approach.x,approach.y)))continue;
              const approachPath=pathTo(level,player,approach,occupied);
              if(approachPath)candidates.push({path:approachPath,kind:'blocker',blocker});
            }
            break; // Deal with the first blocker on each candidate stair route.
          }
        }
        candidates.sort((a,b)=>a.path.length-b.path.length);
        if(candidates.length){best=candidates[0];blockerApproaches++;
          event('navigation-blocker-approach',{monster:{x:best.blocker.x,y:best.blocker.y,type:MonsterType[best.blocker.type]},steps:best.path.length});
        }else{blockerNoRoute++;event('navigation-blocker-no-route',{alive:alive.length,exitGoals:exitPositions.length});}
      }
      if(best){if(best.path.length){
        const next=best.path[0],dx=next.x-player.x,dy=next.y-player.y;
        const chest=chests.getChestAt(next.x,next.y);
        if(chest){event('bot-decision',{action:'open-chest',target:{x:next.x,y:next.y},from:{x:player.x,y:player.y}});const found=chests.open(chest,player,depth);if(found.overflow.length)ground.dropLoot(chest.x,chest.y,{gold:0,items:found.overflow});for(const item of found.items){const oldWeapon=player.equippedWeapon?.name||'Unarmed',oldWeaponStats=itemStats(player.equippedWeapon),oldDefense=player.defensePower;player.equipIfBetter(item);items++;if(!sameItemStats(oldWeaponStats,itemStats(player.equippedWeapon))||oldDefense!==player.defensePower)event('equipment-change',{item:item.name,itemStats:itemStats(item),equippedWeaponStats:itemStats(player.equippedWeapon),weapon:player.equippedWeapon?.name||'Unarmed',oldWeapon,oldDefense,newDefense:player.defensePower});}event('chest',{gold:found.gold,items:found.items.map(i=>i.name)});}
        else {event('bot-decision',{action:'move',dx,dy,from:{x:player.x,y:player.y},target:{x:next.x,y:next.y}});if(!movement.move(player,dx,dy)){reason='invalid-movement';break;}else {event('move',{x:player.x,y:player.y,dx,dy});triggerTrap();}}
        const found=ground.pickup(player,depth);
        if(found){for(const item of found.items){const oldWeapon=player.equippedWeapon?.name||'Unarmed',oldWeaponStats=itemStats(player.equippedWeapon),oldDefense=player.defensePower;player.equipIfBetter(item);items++;if(!sameItemStats(oldWeaponStats,itemStats(player.equippedWeapon))||oldDefense!==player.defensePower)event('equipment-change',{item:item.name,itemStats:itemStats(item),equippedWeaponStats:itemStats(player.equippedWeapon),weapon:player.equippedWeapon?.name||'Unarmed',oldWeapon,oldDefense,newDefense:player.defensePower});}event('pickup',{gold:found.gold,items:found.items.map(i=>i.name)});}
       }else if(best.kind==='blocker'){
        // At an attack position. The adjacent-monster branch on the next
        // decision performs the production combat action (and recovery rules).
        blockerAttacks++;event('navigation-blocker-engage',{x:best.blocker.x,y:best.blocker.y});
       }else if(best.kind==='up'){
        if(stairAtEntrance(level,player.x,player.y,depth)!=='up'){reason='invalid-stair';break;}
        event('bot-decision',{action:'stair-up',from:{x:player.x,y:player.y}});event('stair-up',{x:player.x,y:player.y});ascended=true;break;
       }else if(best.kind==='exit'||best.kind==='refresh'){if(best.kind==='refresh'){refreshTrainingFloor=true;event('training-floor-regeneration-start',{depth,lockedDepth:depth+1,hpPercent,reason:'no-safe-targets-and-not-ready-to-progress'});}exitChosen++;event('bot-decision',{action:'stair-down',from:{x:player.x,y:player.y}});if(stairAtEntrance(level,player.x,player.y,depth)!=='down'){reason='invalid-stair';break;}event('stair-down',{x:player.x,y:player.y});descended=true;reason='max-depth';break;}unreachable=0;}
      else {if(!goals.length)unreachableNoGoals++;else unreachableNoPaths++;
        unreachableExitGoals+=goals.filter(g=>g.kind==='exit').length;
        unreachableMonsterGoals+=goals.filter(g=>g.kind==='monster').length;
        event('navigation-audit',{reason:goals.length?'no-reachable-path':'no-goals',goalCount:goals.length,exitGoals:goals.filter(g=>g.kind==='exit').length,monsterGoals:goals.filter(g=>g.kind==='monster').length,alive:alive.length,clearPct,readyToDescend,position:{x:player.x,y:player.y}});
        event('bot-decision',{action:'wait',from:{x:player.x,y:player.y}});unreachable++;if(unreachable>8){
          // Diagnostic snapshot on terminal navigation failure, independent of --detailed-runs.
          // No movement, pathing, RNG, or game state is changed by this audit.
          const reachable=(blocked)=>{const queue=[{x:player.x,y:player.y}],seen=new Set([key(player.x,player.y)]);for(let i=0;i<queue.length;i++){const p=queue[i];for(const [dx,dy] of dirs){const x=p.x+dx,y=p.y+dy,k=key(x,y);if(!seen.has(k)&&!blocked.has(k)&&canWalkAt(level,x,y)){seen.add(k);queue.push({x,y});}}}return seen;};
          const openReach=reachable(new Set()),blockedReach=reachable(occupied);
          const goalAudit=goals.map(g=>({kind:g.kind,x:g.p.x,y:g.p.y,walkable:canWalkAt(level,g.p.x,g.p.y),occupied:occupied.has(key(g.p.x,g.p.y)),reachableWithoutMonsters:openReach.has(key(g.p.x,g.p.y)),reachableWithMonsters:blockedReach.has(key(g.p.x,g.p.y))}));
          const tileRows=[];for(let y=0;y<level.height;y++){let line='';for(let x=0;x<level.width;x++)line+=canWalkAt(level,x,y)?'.':'#';tileRows.push(line);}
          const snapshot={run,seed:runSeed,depth,depthTicks,reason:'unreachable-target',player:{x:player.x,y:player.y,hp:player.health,maxHp:player.maxHealth},initialMonsters,killed:depthKills,clearPercent:clearPct,readyToDescend,unreachableConsecutive:unreachable,exitPositions,monsters:alive.map(m=>({x:m.x,y:m.y,type:MonsterType[m.type],hp:m.health})),goals:goalAudit,goalSummary:{total:goalAudit.length,exit:goalAudit.filter(g=>g.kind==='exit').length,monster:goalAudit.filter(g=>g.kind==='monster').length,reachableIgnoringMonsters:goalAudit.filter(g=>g.reachableWithoutMonsters).length,reachableWithMonsters:goalAudit.filter(g=>g.reachableWithMonsters).length},reachableTileCountIgnoringMonsters:openReach.size,reachableTileCountWithMonsters:blockedReach.size,walkableTileCount:tileRows.join('').split('.').length-1,visitedTileCount:visited.size,walkabilityMap:{legend:'# blocked, . walkable; coordinates are zero-based x,y',width:level.width,height:level.height,rows:tileRows}};
          navigationFailures.push(snapshot);
          event('navigation-failure-snapshot',{goalSummary:snapshot.goalSummary,reachableTileCountWithMonsters:blockedReach.size});
          reason='unreachable-target';break;
        }}
    }
    } // End non-paralyzed input decision.
    if(trapdoorTriggered){descended=true;reason='trapdoor';break;}
    // Complete the first frame (regeneration and AI happen AFTER input),
    // then advance remaining frames until the next input opportunity.
    // For exact cadence, choose action-ms divisible by frame-ms.
    const finishFrame=(dt)=>{
      const hpBeforeRegen=player.health;const poisonBefore=player.poisonRemainingMs;const paralysisBefore=player.paralysisRemainingMs;
      player.updateRegeneration(Math.min(dt,100));
      if(player.health>hpBeforeRegen){healed+=player.health-hpBeforeRegen;event('regen',{deltaMs:dt,hpGained:player.health-hpBeforeRegen});}
        if(player.health<hpBeforeRegen){const damage=hpBeforeRegen-player.health;damageTaken+=damage;depthDamage+=damage;event('status-damage',{effect:'poison',damage});}
        if(poisonBefore>0&&player.poisonRemainingMs===0)event('status-expired',{effect:'poison'});
        if(paralysisBefore>0&&player.paralysisRemainingMs===0)event('status-expired',{effect:'paralysis'});
      originalMonsterClock+=dt;
        while(originalMonsterClock>=ORIGINAL_ENERGY_STEP_MS&&!player.isDead){originalMonsterClock-=ORIGINAL_ENERGY_STEP_MS;runMonsterStep();if(pressure)pressure.worldStep();}
        event('frame-end' ,{dt,frameIndex,aiClockMs:originalMonsterClock});
    };
    finishFrame(firstDt);
    stateCheckpoint('after-action');
    if(!retreatToUp && !refreshTrainingFloor && !retryLocked() && (depthKills>=8 || player.level>entryLevel) && 100*player.health/player.maxHealth>=resumeAt && (!monsters.some(m=>!m.isDead)||(strategy==='health-aware' && initialMonsters>0 && 100*depthKills/initialMonsters>=clearTarget))&&stairAtEntrance(level,player.x,player.y,depth)==='down'){exitChosen++;event('bot-decision',{action:'stair-down',from:{x:player.x,y:player.y}});event('stair-down',{x:player.x,y:player.y});descended=true;reason='max-depth';break;}
   }
   if(retreatMode)closeRetreat('depth-ended',monsters.filter(m=>!m.isDead).length?Math.min(...monsters.filter(m=>!m.isDead).map(m=>dist(m,player))):Infinity,player.maxHealth?100*player.health/player.maxHealth:0);
   behaviorRows.push({run,seed:runSeed,depth,initialMonsters,killed:depthKills,clearPercent:initialMonsters?Number((100*depthKills/initialMonsters).toFixed(2)):100,recoveryStarts,recoveryWaits,recoveryInterruptions,recoveryThreatInterruptions,recoveryHpGained,recoveryMaxEpisodeTicks,retreatSteps,retreatStarts,retreatFailures,retreatSuccesses,retreatGoalReuses,retreatGoalSwitches,retreatGoalInvalidations,retreatSafeEscapes,retreatRecoveredWithoutEscape,retreatUnresolved,retreatNoRouteDecisions,retreatDistanceGains,retreatDistanceLosses,retreatDistanceUnchanged,...Object.fromEntries(Object.entries(recoveryAudit).filter(([k])=>!(['lastAction','retreatAtRecoveryStart'].includes(k)))),forcedLowHpFights,lowHpEngagements,exitChosen,unreachableNoGoals,unreachableNoPaths,unreachableExitGoals,unreachableMonsterGoals,blockerApproaches,blockerAttacks,blockerNoRoute,depthTicks,depthOutcome:reason});
   recoveryAudit=null;
   progressSnapshot('depth-exit',true);
   depthRows.push({run,seed:runSeed,visit:visitCount,depth,level:player.level,hp:player.health,maxHp:player.maxHealth,defense:player.defensePower,weapon:player.equippedWeapon?.name||'Unarmed',kills:depthKills,damage:depthDamage,ticks:depthTicks,elapsedMs:depthElapsedMs,monsters:monsters.length,...equipmentSnapshot(player)});
   stateCheckpoint('depth-exit');event('depth-exit',{kills:depthKills,ticks:depthTicks,reason,descended,aiClockMs:originalMonsterClock});
   if(player.isDead){reason='death';break;}
   if(ascended){
     depthRetreats.set(depth,{kills,level:player.level,defense:player.defensePower,weapon:JSON.stringify(itemStats(player.equippedWeapon))});
     stairRows.push({run,seed:runSeed,tick:totalTicks,fromDepth:depth,toDepth:depth-1,direction:'up',visit:visitCount,level:player.level,hp:player.health,kills});
     ascents++;enteringFrom='down';currentDepth=depth-1;retreatToUp=false;continue;
   }
   if(descended){if(refreshTrainingFloor)regenerationReturnDepth=depth+1;stairRows.push({run,seed:runSeed,tick:totalTicks,fromDepth:depth,toDepth:depth+1,direction:'down',visit:visitCount,level:player.level,hp:player.health,kills});descents++;enteringFrom='up';currentDepth=depth+1;retreatToUp=false;continue;}
   if(depthTicks>=maxTicks||totalTicks>=maxTicks){reason='tick-limit';break;}
   if(!descended && !player.isDead && depthTicks<maxTicks && reason==='max-depth'){reason='missing-descent';break;}
   if(['unreachable-target','invalid-entry','invalid-movement','invalid-stair','invalid-regeneration-return-stair','missing-descent'].includes(reason))break;
  }
  if(visitCount>=maxVisits && currentDepth<=maxDepth && !player.isDead)reason='visit-limit';
  if(reason!=='max-depth'){
    failureInvestigations.push({run,seed:runSeed,outcome:reason,depth:depthReached,
      player:{x:player.x,y:player.y,hp:player.health,maxHp:player.maxHealth,level:player.level,weapon:itemStats(player.equippedWeapon),defense:player.defensePower,gold:player.gold},
      totals:{ticks:totalTicks,kills,items,damageTaken,healed,attacks,monsterAttacks},
      lastDecision,finalEvents:eventTail.slice()});
  }
  progressSnapshot('run-end',true);
  for(const [activity,count] of Object.entries(actionCounts))activityRows.push({run,seed:runSeed,activity,count});
  if(player.isDead)deathRows.push({run,seed:runSeed,tick:totalTicks,depth:depthReached,level:player.level,
    lastHarmKind:lastHarm?.kind||'unknown',lastHarmEffect:lastHarm?.effect||'',
    lastHarmTick:lastHarm?.tick??'',lastHarmDamage:lastHarm?.damage??'',
    attribution:'last observed damage category; killing monster not established'});
  rows.push({run,seed:runSeed,strategy,ascents,descents,visitCount,maxDepthVisited,depthReached,level:player.level,hp:player.health,maxHp:player.maxHealth,defense:player.defensePower,weapon:player.equippedWeapon?.name||'Unarmed',kills,items,gold:player.gold,damageTaken,healed,attacks,monsterAttacks,ticks:totalTicks,elapsedMs:totalElapsedMs,outcome:reason,...equipmentSnapshot(player)});
  showProgress(run+1,runCount);
 }
}finally{Math.random=originalRandom;console.log=originalLog;require.extensions['.ts']=prior;}
function csv(data){if(!data.length)return '';const fields=Object.keys(data[0]);const cell=v=>{const t=v==null?'':String(v);return '"'+t.replace(/"/g,'""')+'"';};return [fields.join(','),...data.map(row=>fields.map(f=>cell(row[f])).join(','))].join('\n')+'\n';}
// M2.25.11: post-run failure classification. Observation only; no bot/game state changes.
const failureAnalysis=failureInvestigations.map(f=>{
 const e=f.finalEvents||[], decisions=e.filter(x=>x.kind==='bot-decision');
 const counts={};for(const d of decisions){const k=d.reason||d.action||'unknown';counts[k]=(counts[k]||0)+1;}
 const checkpoints=e.filter(x=>x.kind==='progress-audit');
 const recoveryStarts=e.filter(x=>x.kind==='recovery-start').length;
 const recoveryEnds=e.filter(x=>x.kind==='recovery-end').length;
 const damages=e.filter(x=>x.kind==='damage');
 const moves=decisions.filter(x=>x.action==='move');
 let reversals=0;for(let i=2;i<moves.length;i++){
  const a=moves[i-2].from,b=moves[i].from;
  if(a&&b&&a.x===b.x&&a.y===b.y)reversals++;
 }
 // M2.25.12: find short, repetitive retreat patterns without changing decisions.
 const retreatMoves=moves.filter(x=>x.reason==='tactical-retreat'&&x.from&&x.target);
 const routeAudits=e.filter(x=>x.kind==='retreat-route-audit');
 const pos=p=>p?`${p.x},${p.y}`:null;
 let immediateRetreatReversals=0,shortRetreatCycles=0,longestSameCorridor=0;
 const transitions=retreatMoves.map(x=>({tick:x.tick,from:pos(x.from),to:pos(x.target),hp:x.hp}));
 for(let i=1;i<transitions.length;i++){
   if(transitions[i].from===transitions[i-1].to&&transitions[i].to===transitions[i-1].from)immediateRetreatReversals++;
 }
 for(let i=3;i<transitions.length;i++){
   if(transitions[i].to===transitions[i-2].to&&transitions[i-1].to===transitions[i-3].to)shortRetreatCycles++;
 }
 const positions=new Map();for(const t of transitions)positions.set(t.to,(positions.get(t.to)||0)+1);
 const frequentPositions=[...positions.entries()].sort((a,b)=>b[1]-a[1]).slice(0,8).map(([position,visits])=>({position,visits}));
 const recentRouteChoices=routeAudits.slice(-30).map(x=>({tick:x.tick,from:x.from,hp:x.hp,nearestThreat:x.nearestThreat,selected:x.selected,alternatives:x.alternatives}));
 const progress=checkpoints.map(x=>({tick:x.depthTicks,elapsedMs:x.progressDepthElapsedMs,
  position:x.position,hpPercent:x.hpPercent,kills:x.kills,visitedTiles:x.visitedTiles,
  recoveryWaits:x.recoveryWaits,retreatSteps:x.retreatSteps,forcedLowHpFights:x.forcedLowHpFights,
  recovering:x.recovering,nearestThreat:x.nearestThreat}));
 const first=progress[0],last=progress[progress.length-1];
 const delta=(k)=>first&&last?last[k]-first[k]:null;
 return {seed:f.seed,outcome:f.outcome,depth:f.depth,player:f.player,
  eventWindow:{count:e.length,firstTick:e[0]?.tick??null,lastTick:e[e.length-1]?.tick??null,
   firstDepth:e[0]?.depth??null,lastDepth:e[e.length-1]?.depth??null},
  decisionCounts:counts,moveDecisions:moves.length,positionReversals:reversals,
  retreatLoopAudit:{retreatMoves:retreatMoves.length,immediateRetreatReversals,shortRetreatCycles,frequentPositions,finalRetreatTransitions:transitions.slice(-60),recentRouteChoices},
  recoveryStarts,recoveryEnds,damageEvents:damages.length,
  damageInWindow:damages.reduce((sum,x)=>sum+(x.damage||0),0),
  progressCheckpoints:progress,
  checkpointDeltas:{kills:delta('kills'),visitedTiles:delta('visitedTiles'),
   recoveryWaits:delta('recoveryWaits'),retreatSteps:delta('retreatSteps'),
   forcedLowHpFights:delta('forcedLowHpFights')},
  finalDecisions:decisions.slice(-30).map(x=>({tick:x.tick,depth:x.depth,action:x.action,
   reason:x.reason||null,from:x.from||null,target:x.target||null,hp:x.hp,maxHp:x.maxHp})),
  lastDamage:damages.slice(-10).map(x=>({tick:x.tick,depth:x.depth,hp:x.hp,damage:x.damage})),
  note:'Counts and deltas cover only the bounded failure event window, not necessarily the entire floor.'};
});
fs.writeFileSync(path.join(out,'failure-analysis.json'),JSON.stringify(failureAnalysis,null,2)+'\n');
fs.writeFileSync(path.join(out,'failure-investigations.json'),JSON.stringify(failureInvestigations,null,2)+'\n');
fs.writeFileSync(path.join(out,'navigation-failures.json'),JSON.stringify(navigationFailures,null,2)+'\n');
fs.writeFileSync(path.join(out,'behavior.csv'),csv(behaviorRows));
fs.writeFileSync(path.join(out,'player-snapshots.csv'),csv(progressRows));
fs.writeFileSync(path.join(out,'activity-counts.csv'),csv(activityRows));
fs.writeFileSync(path.join(out,'death-context.csv'),csv(deathRows));
fs.writeFileSync(path.join(out,'stair-transitions.csv'),csv(stairRows));
fs.writeFileSync(path.join(out,'runs.csv'),csv(rows));fs.writeFileSync(path.join(out,'depths.csv'),csv(depthRows));
const eventFile = fs.openSync(path.join(out, 'events.jsonl'), 'w');
try {
  for (const event of events) {
    fs.writeSync(eventFile, JSON.stringify(event) + '\n');
  }
} finally {
  fs.closeSync(eventFile);
}
const config={patch:'M2.39.20-bot-retreat-reversal-guard',retreatDamagePct,retryKills,maxVisits,mode:'headless-dungeon-bot-v2-partial-parity',runs:runCount,targetSeeds,failureTailEvents,maxDepth,seed,maxTicks,strategy,recoverBelow,resumeAt,clearTarget,recoveryThreatRadius,retreatSearchRadius,detailedRuns:detail,snapshotEvery,scenario,actionMs,frameMs,framePattern,notes:['M2.39.4: periodic player snapshots and aggregated activity/death-context CSVs are observational only; death attribution is not a verified killing monster.','M2.25.13 BOT: retain a previously selected safe retreat destination while reachable and competitive; invalidate on occupancy, path failure or insufficient safety; diagnostics count goal reuse and switches. No production gameplay changes.','M2.25.12 DIAGNOSTICS: retreat-route-audit records top ranked visited retreat goals and first steps; failure-analysis.json adds reversals, repeated positions and final route choices. No bot or game changes.','M2.25.11 DIAGNOSTICS: failure-analysis.json summarizes action distribution, recovery, damage, checkpoint progress and movement reversals within bounded failure event tails. No bot or gameplay logic changes.','M2.25.10: when no previously visited retreat route increases distance, consider adjacent unvisited walkable and unoccupied tiles that increase distance; prefer visited routes and keep recovery thresholds unchanged. This changes bot decisions only, not gameplay.','M2.25.9 DIAGNOSTICS: tactical-audit records adjacent tile options, current monsters, HP and equipment during threatened recovery; progress-audit records 100-tick progress checkpoints. Both are observation-only. M2.25.8 DIAGNOSTICS: --target-seeds selects absolute seeds without changing the RNG stream for each run; failure-investigations.json captures bounded final events for each non-max-depth outcome. --failure-tail-events controls event history. Bot decisions and production gameplay are unchanged.','Uses production MovementSystem, PlayerCombatSystem, GroundItemSystem and TreasureChestSystem with headless render adapters.','Combat kills now grant XP and ground loot through the same production path.','Player moves use MovementSystem; chests are opened when encountered; ground loot is collected on entry.','Uses frame-first input, production cooldown-before-input ordering, original-monster fixed-step energy clock persists across depth transitions. Browser ticker integration remains unverified.','Stair interaction uses the production stairAtEntrance rule; the full Game.loadLevel transition remains unverified.','Health-aware recovery persists until resume HP, including after forced fights. Uses visited-tile retreat when a nearby threat is present. No artificial recovery timeout or cooldown. Production AI and regeneration remain active during waits. Descends after approximate clear target if reachable.','NOT CERTIFIED: exploration pathfinding can choose unrealistic targets; retreat considers all spawned monsters and visited tiles, not true line-of-sight. Retreat does not guarantee escape or avoid all future threats.','M2.25.4 AUDIT ONLY: retreatSafeEscapes requires threat distance > recovery-threat-radius; retreatRecoveredWithoutEscape means recovery ended before verified safety; retreatUnresolved means depth ended with retreat active. retreatSuccesses is the legacy heuristic and is NOT a verified escape. retreatFailures counts forced defensive decisions, not failed retreat episodes. Distances are Manhattan measurements against all living monsters, not line-of-sight, and do not prove sustained safety.', 'M2.25.5 AUDIT ONLY: hpRegenRetreat/hpRegenWait measure actual production regeneration during frames after the last retreat/wait decision; damageDuringRetreat/damageDuringWait similarly attribute monster damage. recoveryCompletedWithRetreat counts recovery objectives that reached the resume threshold after at least one retreat action. Attribution is to the last bot action, not proof of safety or monster disengagement. No bot decision rules changed.', 'M2.25.7: when monster occupancy blocks stair paths, seek a reachable adjacent attack position on an otherwise walkable route. Production combat handles the blocker. Counts blockerApproaches, blockerAttacks, blockerNoRoute. No gameplay code changed.', 'M2.25.6: navigation-failures.json captures every terminal unreachable-target failure regardless of --detailed-runs, with full walkability map, player/monster/exit positions, and flood-fill reachability with/without monster blocking. Diagnostic only; no bot/gameplay decisions changed.']};
const avg=k=>rows.reduce((s,r)=>s+r[k],0)/rows.length;
const outcomes={};for(const r of rows)outcomes[r.outcome]=(outcomes[r.outcome]||0)+1;
const summary={configuration:config,results:{averageDepth:avg('depthReached'),averageLevel:avg('level'),averageKills:avg('kills'),averageDamageTaken:avg('damageTaken'),averageHealing:avg('healed'),outcomes,elapsedSeconds:Math.round((Date.now()-start)/1000)}};
fs.writeFileSync(path.join(out,'config.json'),JSON.stringify(config,null,2)+'\n');fs.writeFileSync(path.join(out,'summary.json'),JSON.stringify(summary,null,2)+'\n');
const archive=out+'.zip';
// Windows PowerShell built-in zip; Python standard-library fallback on other platforms.
let result;
if(process.platform==='win32'){
 const quote=s=>s.replace(/'/g,"''");
 result=cp.spawnSync('powershell.exe',['-NoProfile','-Command',`Compress-Archive -Path '${quote(path.join(out,'*'))}' -DestinationPath '${quote(archive)}' -Force`],{encoding:'utf8'});
}else{
 result=cp.spawnSync('python3',['-c','import os,sys,zipfile; folder,dest=sys.argv[1:]; z=zipfile.ZipFile(dest,"w",zipfile.ZIP_DEFLATED); [(z.write(os.path.join(root,f),os.path.relpath(os.path.join(root,f),folder))) for root,_,files in os.walk(folder) for f in files]; z.close()',out,archive],{encoding:'utf8'});
}
if(result.status!==0||!fs.existsSync(archive))throw Error('Simulation completed but automatic ZIP failed: '+(result.stderr||result.error||''));
console.log(JSON.stringify(summary,null,2));console.log('UPLOAD THIS FILE: '+archive);
