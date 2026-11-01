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
const args={}; for(let i=2;i<process.argv.length;i++){if(process.argv[i].startsWith('--')){const key=process.argv[i].slice(2); args[key]=process.argv[++i];}}
const num=(key,fallback,min,max)=>{const v=args[key]===undefined?fallback:Number(args[key]);if(!Number.isSafeInteger(v)||v<min||v>max)throw Error(`Invalid --${key}: ${args[key]}`);return v;};
const runs=num('runs',10,1,100000),maxDepth=num('max-depth',25,1,1000),seed=num('seed',12345,0,4294967295),maxTicks=num('max-ticks',6000,10,1000000);
const strategy=args.strategy||'balanced';if(!['aggressive','balanced','cautious'].includes(strategy))throw Error('Invalid --strategy');
const detail=num('detailed-runs',3,0,1000);
const out=path.resolve(args.out||path.join(root,'simulation-results',`dungeon-${strategy}-s${seed}-n${runs}`));
fs.mkdirSync(out,{recursive:true});
const rng=initial=>{let s=initial>>>0;return ()=>{s=(s+0x6D2B79F5)>>>0;let t=s;t=Math.imul(t^t>>>15,t|1);t^=t+Math.imul(t^t>>>7,t|61);return ((t^t>>>14)>>>0)/4294967296;};};
const key=(x,y)=>x+','+y,dist=(a,b)=>Math.abs(a.x-b.x)+Math.abs(a.y-b.y);
const dirs=[[0,-1],[0,1],[-1,0],[1,0]];
function pathTo(level,start,goal,blocked){const q=[start],seen=new Set([key(start.x,start.y)]),prev=new Map();let i=0,found=false;const end=key(goal.x,goal.y);while(i<q.length){const p=q[i++],pk=key(p.x,p.y);if(pk===end){found=true;break;}for(const [dx,dy] of dirs){const x=p.x+dx,y=p.y+dy,k=key(x,y);if(seen.has(k)||blocked.has(k)||!canWalkAt(level,x,y))continue;seen.add(k);prev.set(k,pk);q.push({x,y});}}if(!found)return null;const result=[];let cur=end;while(cur!==key(start.x,start.y)){const [x,y]=cur.split(',').map(Number);result.unshift({x,y});cur=prev.get(cur);if(!cur)return null;}return result;}
const rows=[],depthRows=[],events=[];const originalRandom=Math.random,originalLog=console.log;
const start=Date.now();
try{
 console.log=()=>{};
 for(let run=0;run<runs;run++){
  const runSeed=(seed+run)>>>0;Math.random=rng(runSeed);
  const player=new Player(0,0),generator=new DungeonGenerator(),spawner=new MonsterSpawner();
  // Render-free adapters: production systems own all loot and chest state.
  const noRender={add(){},remove(){},clear(){},updateVisibility(){}};
  const ground=new GroundItemSystem(noRender),combat=new PlayerCombatSystem(ground),chests=new TreasureChestSystem(noRender);
  let totalTicks=0,kills=0,damageTaken=0,healed=0,items=0,attacks=0,monsterAttacks=0,depthReached=0,reason='max-depth',stuck=0;
  const event=(kind,extra={})=>{if(run<detail)events.push({run,seed:runSeed,tick:totalTicks,depth:depthReached,kind,level:player.level,hp:player.health,maxHp:player.maxHealth,defense:player.defensePower,...extra});};
  for(let depth=1;depth<=maxDepth&&!player.isDead;depth++){
   depthReached=depth;
   const level=generator.generate(60,40,depth),entry=level.rooms[0];if(!entry){reason='generation-failure';break;}
   player.x=entry.centerX;player.y=entry.centerY-2;
   if(!canWalkAt(level,player.x,player.y)){const pos=dirs.map(([dx,dy])=>({x:entry.centerX+dx*2,y:entry.centerY+dy*2})).find(p=>canWalkAt(level,p.x,p.y));if(!pos){reason='invalid-entry';break;}player.x=pos.x;player.y=pos.y;}
   const monsters=spawner.spawn(level,player.x,player.y),ai=new MonsterSystem(level),movement=new MovementSystem(level);
   ground.clear();chests.clear();chests.spawn(level,player,monsters);
   const exitRoom=level.rooms[level.rooms.length-1],exit={x:exitRoom.centerX,y:exitRoom.centerY};
   const exitPositions=dirs.map(([dx,dy])=>({x:exit.x+dx*2,y:exit.y+dy*2})).filter(p=>canWalkAt(level,p.x,p.y));
   let depthKills=0,depthDamage=0,depthTicks=0,visited=new Set(),unreachable=0,monsterClock=0;
   event('depth-enter',{monsters:monsters.length});
   while(!player.isDead&&depthTicks<maxTicks){
    totalTicks++;depthTicks++;const beforeHp=player.health;
    // Each step represents 500 ms; real monster AI is invoked every step.
    const alive=monsters.filter(m=>!m.isDead),adjacent=alive.filter(m=>dist(m,player)===1);
    if(adjacent.length){const target=adjacent.sort((a,b)=>a.health-b.health)[0];const hp=target.health;const killed=combat.attack(player,target,depth);if(target.health<hp){attacks++;event('attack',{monster:MonsterType[target.type],damage:hp-target.health});}
      if(killed){kills++;depthKills++;event('kill',{monster:MonsterType[target.type],xp:target.experienceReward});}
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
        if(chest){const found=chests.open(chest,player,depth);for(const item of found.items){player.equipIfBetter(item);items++;}event('chest',{gold:found.gold,items:found.items.map(i=>i.name)});}
        else if(!movement.move(player,dx,dy)){reason='invalid-movement';break;}
        const found=ground.pickup(player,depth);
        if(found){for(const item of found.items){player.equipIfBetter(item);items++;}event('pickup',{gold:found.gold,items:found.items.map(i=>i.name)});}
       }else if(best.kind==='exit'){reason='max-depth';break;}unreachable=0;}
      else {unreachable++;if(unreachable>8){reason='unreachable-target';break;}}
    }
    // 500ms elapsed per bot decision remains an explicit approximation.
    // Combat cooldown, regeneration and monster clock use the production update methods.
    combat.update(500);
    if(!player.isDead){const hpBeforeRegen=player.health;for(let frame=0;frame<5;frame++)player.updateRegeneration(100);if(player.health>hpBeforeRegen){healed+=player.health-hpBeforeRegen;event('regen');}}
    monsterClock+=500;
    if(monsterClock>=500){monsterClock%=500;const hpBeforeAI=player.health;ai.update(monsters,player);if(player.health<hpBeforeAI){monsterAttacks++;const d=hpBeforeAI-player.health;damageTaken+=d;depthDamage+=d;event('damage',{damage:d});}}
    if(!monsters.some(m=>!m.isDead)&&exitPositions.some(p=>p.x===player.x&&p.y===player.y)){reason='max-depth';break;}
   }
   depthRows.push({run,seed:runSeed,depth,level:player.level,hp:player.health,maxHp:player.maxHealth,defense:player.defensePower,weapon:player.equippedWeapon?.name||'Unarmed',kills:depthKills,damage:depthDamage,ticks:depthTicks,monsters:monsters.length});
   event('depth-exit',{kills:depthKills,ticks:depthTicks});
   if(player.isDead){reason='death';break;}
   if(depthTicks>=maxTicks){reason='tick-limit';break;}
   if(['unreachable-target','invalid-entry','invalid-movement'].includes(reason))break;
  }
  rows.push({run,seed:runSeed,strategy,depthReached,level:player.level,hp:player.health,maxHp:player.maxHealth,defense:player.defensePower,weapon:player.equippedWeapon?.name||'Unarmed',kills,items,gold:player.gold,damageTaken,healed,attacks,monsterAttacks,ticks:totalTicks,outcome:reason});
 }
}finally{Math.random=originalRandom;console.log=originalLog;require.extensions['.ts']=prior;}
function csv(data){if(!data.length)return '';const fields=Object.keys(data[0]);const cell=v=>JSON.stringify(v??'');return [fields.join(','),...data.map(row=>fields.map(f=>cell(row[f])).join(','))].join('\n')+'\n';}
fs.writeFileSync(path.join(out,'runs.csv'),csv(rows));fs.writeFileSync(path.join(out,'depths.csv'),csv(depthRows));
fs.writeFileSync(path.join(out,'events.jsonl'),events.map(e=>JSON.stringify(e)).join('\n')+'\n');
const config={mode:'headless-dungeon-bot-v2-partial-parity',runs,maxDepth,seed,maxTicks,strategy,detailedRuns:detail,notes:['Uses production MovementSystem, PlayerCombatSystem, GroundItemSystem and TreasureChestSystem with headless render adapters.','Combat kills now grant XP and ground loot through the same production path.','Player moves use MovementSystem; chests are opened when encountered; ground loot is collected on entry.','NOT CERTIFIED: 500ms per bot decision remains an approximation of actual input timing.','NOT CERTIFIED: stair transitions use the original simplified exit heuristic, not Game.checkStairs.','NOT CERTIFIED: bot full-clears levels, and pathfinding can choose unrealistic targets.','Run a parity audit and inspect incomplete outcomes before treating balance results as representative.']};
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
