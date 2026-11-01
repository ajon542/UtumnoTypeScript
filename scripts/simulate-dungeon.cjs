/* Utumno Balance Lab M2 — automated headless dungeon exploration.
 * Actual DungeonGenerator, MonsterSpawner, MonsterSystem, CombatSystem, Player, LootSystem.
 * Bot exploration/targeting is an approximation of human input, NOT original-game AI.
 */
const fs=require('node:fs'),path=require('node:path'),cp=require('node:child_process');
const ts=require('typescript'),Module=require('node:module');
const prior=require.extensions['.ts'];
require.extensions['.ts']=(mod,file)=>mod._compile(ts.transpileModule(fs.readFileSync(file,'utf8'),{fileName:file,compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText,file);
const root=path.resolve(__dirname,'..');
const load=p=>require(path.join(root,'src',p));
const {DungeonGenerator}=load('dungeon/DungeonGenerator.ts');
const {MonsterSpawner}=load('systems/MonsterSpawner.ts');
const {MonsterSystem}=load('systems/MonsterSystem.ts');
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
const strategy=args.strategy||'balanced';if(!['aggressive','balanced','cautious'].includes(strategy))throw Error('Invalid --strategy');
const detail=num('detailed-runs',3,0,1000);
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
const sameItemStats=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const rows=[],depthRows=[],events=[];const originalRandom=Math.random,originalLog=console.log;
const start=Date.now();
try{
 console.log=()=>{};
 for(let run=0;run<runs;run++){
  const runSeed=(seed+run)>>>0;const underlyingRandom=rng(runSeed);let rngCount=0;const rngHistory=[];Math.random=()=>{const value=underlyingRandom();rngHistory.push({index:++rngCount,value});return value};
  const player=new Player(0,0),generator=new DungeonGenerator(),spawner=new MonsterSpawner();
  // Render-free adapters: production systems own all loot and chest state.
  const noRender={add(){},remove(){},clear(){},updateVisibility(){}};
  const ground=new GroundItemSystem(noRender),combat=new PlayerCombatSystem(ground),chests=new TreasureChestSystem(noRender);
  let totalTicks=0,totalElapsedMs=0,kills=0,damageTaken=0,healed=0,items=0,attacks=0,monsterAttacks=0,depthReached=0,reason='max-depth',stuck=0;
  let depthClockStartMs=0;
  // Production Game.monsterUpdateTimer survives ordinary depth transitions.
  // Reset only when starting a new independent simulation run.
  let monsterClock=0;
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
  const event=(kind,extra={})=>{
    if(! (run<detail))return;
    // Do not let event metadata override the authoritative cumulative clock.
    if(Object.prototype.hasOwnProperty.call(extra,'elapsedMs') || Object.prototype.hasOwnProperty.call(extra,'depthElapsedMs'))
      throw Error('Event metadata must not override clock fields');
    events.push({run,seed:runSeed,tick:totalTicks,elapsedMs:totalElapsedMs,
      depthElapsedMs:totalElapsedMs-depthClockStartMs,depth:depthReached,kind,
      level:player.level,hp:player.health,maxHp:player.maxHealth,defense:player.defensePower,...extra});
  };
  for(let depth=1;depth<=maxDepth&&!player.isDead;depth++){
   depthReached=depth;depthClockStartMs=totalElapsedMs;
   const level=generator.generate(60,40,depth),entry=level.rooms[0];if(!entry){reason='generation-failure';break;}
   player.x=entry.centerX;player.y=entry.centerY-2;
   if(!canWalkAt(level,player.x,player.y)){const pos=dirs.map(([dx,dy])=>({x:entry.centerX+dx*2,y:entry.centerY+dy*2})).find(p=>canWalkAt(level,p.x,p.y));if(!pos){reason='invalid-entry';break;}player.x=pos.x;player.y=pos.y;}
   const monsters=spawner.spawn(level,player.x,player.y),ai=new MonsterSystem(level),movement=new MovementSystem(level);
   ground.clear();chests.clear();chests.spawn(level,player,monsters);
   snapshotLevel=level;snapshotMonsters=monsters;snapshotGround=ground;snapshotChests=chests;
   const exitPositions=[];
   for(let y=0;y<level.height;y++)for(let x=0;x<level.width;x++)
     if(canWalkAt(level,x,y)&&stairAtEntrance(level,x,y,depth)==='down')exitPositions.push({x,y});
   let depthKills=0,depthDamage=0,depthTicks=0,visited=new Set(),unreachable=0,depthElapsedMs=0,frameIndex=0,inputTimer=0;
   let descended=false;
   if(scenario==='forced-stair'){
     // Controlled fixture: bypass navigation/combat ONLY to force the actual
     // production stair rule and exercise the simulator's depth-transition loop.
     // This is NOT proof of successful natural navigation or Game.loadLevel parity.
     for(const m of monsters)m.health=0;
     if(exitPositions.length){player.x=exitPositions[0].x;player.y=exitPositions[0].y;}
   }
   event('depth-enter',{monsters:monsters.length,x:player.x,y:player.y,aiClockMs:monsterClock});stateCheckpoint('depth-enter');
   while(!player.isDead&&depthTicks<maxTicks){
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
        const hpBeforeRegen=player.health;
        player.updateRegeneration(Math.min(firstDt,100));
        if(player.health>hpBeforeRegen){healed+=player.health-hpBeforeRegen;event('regen',{deltaMs:firstDt});}
        monsterClock+=firstDt;
        if(monsterClock>=500){monsterClock%=500;const hpBeforeAI=player.health;event('ai-before',{frameIndex,rngCount,monsters:monsters.map((m,id)=>({id,x:m.x,y:m.y,hp:m.health,dead:!!m.isDead,type:m.type}))});ai.update(monsters,player);if(player.health<hpBeforeAI){monsterAttacks++;const d=hpBeforeAI-player.health;damageTaken+=d;depthDamage+=d;event('damage',{damage:d});}event('ai-boundary',{frameIndex,rngCount,monsters:monsters.map((m,id)=>({id,x:m.x,y:m.y,hp:m.health,dead:!!m.isDead,type:m.type}))});}
        event('frame-end',{dt:firstDt,frameIndex,aiClockMs:monsterClock});
      }
    } while(inputTimer>0&&!player.isDead);
    if(player.isDead)break;
    inputTimer=actionMs;
    stateCheckpoint('before-input');
    event('input-action',{frameMs:firstDt});
    // One bot input action every actionMs; real-time systems advance in small frames.
    const alive=monsters.filter(m=>!m.isDead),adjacent=alive.filter(m=>dist(m,player)===1);
    if(adjacent.length){const target=adjacent.sort((a,b)=>a.health-b.health)[0];event('bot-decision',{action:'attack',target:{x:target.x,y:target.y,type:target.type},from:{x:player.x,y:player.y}});const hp=target.health;const attackRngBefore=rngCount;const killed=combat.attack(player,target,depth);event('attack-rng',{target:{x:target.x,y:target.y,type:target.type},hpBefore:hp,hpAfter:target.health,attackPower:player.attackPower,weapon:player.equippedWeapon?.name||'Unarmed',weaponDamage:player.equippedWeapon?.damage??null,rngBefore:attackRngBefore,rngAfter:rngCount,values:rngHistory.slice(attackRngBefore,rngCount),recentBefore:rngHistory.slice(Math.max(0,attackRngBefore-12),attackRngBefore)});if(target.health<hp){attacks++;event('attack',{monster:MonsterType[target.type],damage:hp-target.health});}
      if(killed){kills++;depthKills++;event('kill',{monster:MonsterType[target.type],xp:target.experienceReward});
        // Match Game.movePlayer: killed monsters leave the active collection immediately.
        const deadIndex=monsters.indexOf(target);if(deadIndex<0)throw Error('Killed monster absent from active collection');
        monsters.splice(deadIndex,1);
      }
    }else{
      // Explore toward nearest living monster, then toward an accessible stair approach.
      // Pathing uses actual dungeon walkability, not the game's interactive navigation controls.
      const occupied=new Set(alive.map(m=>key(m.x,m.y)));
      const goals=[];
      for(const m of alive){for(const [dx,dy] of dirs){const p={x:m.x+dx,y:m.y+dy};if(canWalkAt(level,p.x,p.y)&&!occupied.has(key(p.x,p.y)))goals.push({p,kind:'monster'});}}
      if(!alive.length){for(const p of exitPositions)goals.push({p,kind:'exit'});}
      goals.sort((a,b)=>dist(a.p,player)-dist(b.p,player));
      let best=null;
      for(const goal of goals){const p=pathTo(level,player,goal.p,occupied);if(p&&(!best||p.length<best.path.length))best={path:p,kind:goal.kind};if(best&&best.path.length<=1)break;}
      if(best){if(best.path.length){
        const next=best.path[0],dx=next.x-player.x,dy=next.y-player.y;
        const chest=chests.getChestAt(next.x,next.y);
        if(chest){event('bot-decision',{action:'open-chest',target:{x:next.x,y:next.y},from:{x:player.x,y:player.y}});const found=chests.open(chest,player,depth);for(const item of found.items){const oldWeapon=player.equippedWeapon?.name||'Unarmed',oldWeaponStats=itemStats(player.equippedWeapon),oldDefense=player.defensePower;player.equipIfBetter(item);items++;if(!sameItemStats(oldWeaponStats,itemStats(player.equippedWeapon))||oldDefense!==player.defensePower)event('equipment-change',{item:item.name,itemStats:itemStats(item),equippedWeaponStats:itemStats(player.equippedWeapon),weapon:player.equippedWeapon?.name||'Unarmed',oldWeapon,oldDefense,newDefense:player.defensePower});}event('chest',{gold:found.gold,items:found.items.map(i=>i.name)});}
        else {event('bot-decision',{action:'move',dx,dy,from:{x:player.x,y:player.y},target:{x:next.x,y:next.y}});if(!movement.move(player,dx,dy)){reason='invalid-movement';break;}else event('move',{x:player.x,y:player.y,dx,dy});}
        const found=ground.pickup(player,depth);
        if(found){for(const item of found.items){const oldWeapon=player.equippedWeapon?.name||'Unarmed',oldWeaponStats=itemStats(player.equippedWeapon),oldDefense=player.defensePower;player.equipIfBetter(item);items++;if(!sameItemStats(oldWeaponStats,itemStats(player.equippedWeapon))||oldDefense!==player.defensePower)event('equipment-change',{item:item.name,itemStats:itemStats(item),equippedWeaponStats:itemStats(player.equippedWeapon),weapon:player.equippedWeapon?.name||'Unarmed',oldWeapon,oldDefense,newDefense:player.defensePower});}event('pickup',{gold:found.gold,items:found.items.map(i=>i.name)});}
       }else if(best.kind==='exit'){event('bot-decision',{action:'stair-down',from:{x:player.x,y:player.y}});if(stairAtEntrance(level,player.x,player.y,depth)!=='down'){reason='invalid-stair';break;}event('stair-down',{x:player.x,y:player.y});descended=true;reason='max-depth';break;}unreachable=0;}
      else {event('bot-decision',{action:'wait',from:{x:player.x,y:player.y}});unreachable++;if(unreachable>8){reason='unreachable-target';break;}}
    }
    // Complete the first frame (regeneration and AI happen AFTER input),
    // then advance remaining frames until the next input opportunity.
    // For exact cadence, choose action-ms divisible by frame-ms.
    const finishFrame=(dt)=>{
      const hpBeforeRegen=player.health;
      player.updateRegeneration(Math.min(dt,100));
      if(player.health>hpBeforeRegen){healed+=player.health-hpBeforeRegen;event('regen',{deltaMs:dt});}
      monsterClock+=dt;
      if(monsterClock>=500){monsterClock%=500;const hpBeforeAI=player.health;event('ai-before',{frameIndex,rngCount,monsters:monsters.map((m,id)=>({id,x:m.x,y:m.y,hp:m.health,dead:!!m.isDead,type:m.type}))});ai.update(monsters,player);if(player.health<hpBeforeAI){monsterAttacks++;const d=hpBeforeAI-player.health;damageTaken+=d;depthDamage+=d;event('damage',{damage:d});}event('ai-boundary',{frameIndex,rngCount,monsters:monsters.map((m,id)=>({id,x:m.x,y:m.y,hp:m.health,dead:!!m.isDead,type:m.type}))});}
      event('frame-end',{dt,frameIndex,aiClockMs:monsterClock});
    };
    finishFrame(firstDt);
    stateCheckpoint('after-action');
    if(!monsters.some(m=>!m.isDead)&&stairAtEntrance(level,player.x,player.y,depth)==='down'){event('bot-decision',{action:'stair-down',from:{x:player.x,y:player.y}});event('stair-down',{x:player.x,y:player.y});descended=true;reason='max-depth';break;}
   }
   depthRows.push({run,seed:runSeed,depth,level:player.level,hp:player.health,maxHp:player.maxHealth,defense:player.defensePower,weapon:player.equippedWeapon?.name||'Unarmed',kills:depthKills,damage:depthDamage,ticks:depthTicks,elapsedMs:depthElapsedMs,monsters:monsters.length});
   stateCheckpoint('depth-exit');event('depth-exit',{kills:depthKills,ticks:depthTicks,reason,descended,aiClockMs:monsterClock});
   if(player.isDead){reason='death';break;}
   if(depthTicks>=maxTicks){reason='tick-limit';break;}
   if(!descended && !player.isDead && depthTicks<maxTicks && reason==='max-depth'){reason='missing-descent';break;}
   if(['unreachable-target','invalid-entry','invalid-movement','invalid-stair','missing-descent'].includes(reason))break;
  }
  rows.push({run,seed:runSeed,strategy,depthReached,level:player.level,hp:player.health,maxHp:player.maxHealth,defense:player.defensePower,weapon:player.equippedWeapon?.name||'Unarmed',kills,items,gold:player.gold,damageTaken,healed,attacks,monsterAttacks,ticks:totalTicks,elapsedMs:totalElapsedMs,outcome:reason});
 }
}finally{Math.random=originalRandom;console.log=originalLog;require.extensions['.ts']=prior;}
function csv(data){if(!data.length)return '';const fields=Object.keys(data[0]);const cell=v=>JSON.stringify(v??'');return [fields.join(','),...data.map(row=>fields.map(f=>cell(row[f])).join(','))].join('\n')+'\n';}
fs.writeFileSync(path.join(out,'runs.csv'),csv(rows));fs.writeFileSync(path.join(out,'depths.csv'),csv(depthRows));
fs.writeFileSync(path.join(out,'events.jsonl'),events.map(e=>JSON.stringify(e)).join('\n')+'\n');
const config={mode:'headless-dungeon-bot-v2-partial-parity',runs,maxDepth,seed,maxTicks,strategy,detailedRuns:detail,scenario,actionMs,frameMs,framePattern,notes:['Uses production MovementSystem, PlayerCombatSystem, GroundItemSystem and TreasureChestSystem with headless render adapters.','Combat kills now grant XP and ground loot through the same production path.','Player moves use MovementSystem; chests are opened when encountered; ground loot is collected on entry.','Uses frame-first input at the first frame (default 50ms), then every 150ms; 500ms AI accumulator and production cooldown-before-input ordering. Supports repeatable variable frame sequences; browser ticker integration remains unverified.','Stair interaction uses the production stairAtEntrance rule; the full Game.loadLevel transition remains unverified.','NOT CERTIFIED: bot full-clears levels, and pathfinding can choose unrealistic targets.','Run a parity audit and inspect incomplete outcomes before treating balance results as representative.']};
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
