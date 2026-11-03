/* M2.20: Execute actual Game.loadLevel with headless renderer adapters.
   Real level generation, monsters, visibility, movement, loot and chest systems.
   Rendering, HUD, camera and shop are test doubles, NOT full Pixi runtime parity. */
const fs=require('fs'),path=require('path'),cp=require('child_process'),Module=require('module');
const root=path.resolve(__dirname,'..'),ts=require('typescript');
require.extensions['.ts']=(mod,file)=>mod._compile(ts.transpileModule(fs.readFileSync(file,'utf8'),{fileName:file,compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText,file);
const load=p=>require(path.join(root,'src',p));
class Node {constructor(){this.children=[];this.position={set:(x,y)=>{this.x=x;this.y=y},x:0,y:0};this.visible=true;this.alpha=1;}addChild(...xs){this.children.push(...xs);return xs[0]}removeChildren(){const c=this.children;this.children=[];return c}removeChild(x){this.children=this.children.filter(v=>v!==x)} }
class Dummy extends Node {constructor(...args){super();this.args=args} update(){}updateTween(){}updateCombatEffects(){}setHealthBar(){}initialize(){}clear(){this.children=[]}add(){}remove(){}updateVisibility(){}updateVisibilityTween(){} }
const mockClasses=new Set(['Camera','DungeonRenderer','EntityRenderer','MonsterRendererManager','PortalRenderer','HudRenderer','GroundItemRendererManager','TreasureChestRendererManager']);
const originalLoad=Module._load;
Module._load=function(request,parent,isMain){
 if(request==='pixi.js')return {Container:Node,Graphics:Node,Application:Dummy};
 const name=path.basename(request).replace(/\.ts$/,'');
 if(mockClasses.has(name)&&parent?.filename?.includes(path.sep+'src'+path.sep))return {[name]:Dummy};
 return originalLoad.apply(this,arguments);
};
let Game,LevelGenerationSystem,DungeonGenerator,TownGenerator,MonsterSpawner,GroundItemSystem,TreasureChestSystem,VisibilityState,canWalkAt,Player;
try{
 ({Game}=load('core/Game.ts'));
 ({LevelGenerationSystem}=load('systems/LevelGenerationSystem.ts'));
 ({DungeonGenerator}=load('dungeon/DungeonGenerator.ts'));
 ({TownGenerator}=load('dungeon/TownGenerator.ts'));
 ({MonsterSpawner}=load('systems/MonsterSpawner.ts'));
 ({GroundItemSystem}=load('systems/GroundItemSystem.ts'));
 ({TreasureChestSystem}=load('systems/TreasureChestSystem.ts'));
 ({VisibilityState}=load('dungeon/Tile.ts'));
 ({canWalkAt}=load('systems/StairCollision.ts'));
 ({Player}=load('entities/Player.ts'));
}finally{Module._load=originalLoad;}
/* M2.21: dual execution of actual Game methods and independently assembled
 * production systems. This is a deterministic action-trace parity probe,
 * NOT a full bot-playthrough parity certification. */
const {MovementSystem}=load('systems/MovementSystem.ts');
const {PlayerCombatSystem}=load('systems/PlayerCombatSystem.ts');
const {MonsterSystem}=load('systems/MonsterSystem.ts');
const {VisibilitySystem}=load('systems/VisibilitySystem.ts');
const args=process.argv;
function num(k,d,lo,hi){const i=args.indexOf('--'+k),v=i<0?d:Number(args[i+1]);if(!Number.isSafeInteger(v)||v<lo||v>hi)throw Error('Invalid --'+k);return v}
const runs=num('runs',5,1,1000),steps=num('steps',80,1,500),seed=num('seed',12345,0,4294967295);
const out=path.join(root,'simulation-results','dual-execution-validation');fs.mkdirSync(out,{recursive:true});
function rng(n){let s=n>>>0;return()=>{s=(s+0x6D2B79F5)>>>0;let t=s;t=Math.imul(t^t>>>15,t|1);t^=t+Math.imul(t^t>>>7,t|61);return ((t^t>>>14)>>>0)/4294967296}}
const dirs=[[0,-1],[1,0],[0,1],[-1,0]];
const state=(p,monsters,ground,chests,depth)=>({depth,player:{x:p.x,y:p.y,hp:p.health,maxHp:p.maxHealth,xp:p.experience,level:p.level,gold:p.gold,defense:p.defensePower,weapon:p.equippedWeapon?.name||null,inventory:p.inventory.map(i=>i.name)},monsters:monsters.map(m=>({x:m.x,y:m.y,hp:m.health,type:m.type,dead:m.isDead})).sort((a,b)=>a.y-b.y||a.x-b.x||a.type-b.type),ground:ground.groundItems.map(i=>({x:i.x,y:i.y,item:i.item?.name||null})).sort((a,b)=>a.y-b.y||a.x-b.x),chests:chests.chests.map(c=>({x:c.x,y:c.y})).sort((a,b)=>a.y-b.y||a.x-b.x)});
function makeGame(){
 const g=Object.create(Game.prototype),world=new Node();
 const fakeRenderer=()=>({clear(){},add(){},remove(){},updateVisibility(){}});
 g.world=world;g.app={screen:{width:1024,height:768}};
 g.levelGeneration=new LevelGenerationSystem(new DungeonGenerator(),new TownGenerator());g.monsterSpawner=new MonsterSpawner();
 g.groundItemSystem=new GroundItemSystem(fakeRenderer());g.treasureChestSystem=new TreasureChestSystem(fakeRenderer());
  // Object.create(Game.prototype) bypasses Game field initializers. Rebuild the production lifecycle wiring.
  const {DungeonContentOrchestrator}=load('systems/DungeonContentOrchestrator.ts');
  const {DungeonLevelLifecycle}=load('systems/DungeonLevelLifecycle.ts');
  g.dungeonContent=new DungeonContentOrchestrator(g.monsterSpawner,g.treasureChestSystem);
  g.dungeonLifecycle=new DungeonLevelLifecycle(g.levelGeneration,g.dungeonContent);
 g.monsterRenderers={initialize(){},update(){},showHit(){},remove(){},updateCombatEffects(){},updateTweens(){}};
 g.shopSystem={close(){},restockAll(){},replenishHealthPotions(){},isOpen:false};
 g.input={mouseDestination:null,update(){},clear(){}};
 g.hud={showGameOver(){},hideGameOver(){},hideShop(){},hideInventory(){},showLootNotification(){},updateInventory(){},isInventoryOpen:false};
 g.updateHud=()=>{};g.updateStairPrompt=()=>{};g.updateMonsterVisibility=()=>{};g.checkReturnPortal=()=>{};
 g.entrancePrompt=new Node();g.entrancePromptBackground=new Node();g.entrancePromptKey=new Node();g.entrancePromptLabel=new Node();
 g.debugSystem={isMapRevealed:false};g.depth=1;g.deepestDepthReached=1;g.returnPortalDepth=null;
 g.player=new Player(3,3);g.playerCombatSystem=new PlayerCombatSystem(g.groundItemSystem);
 g.monsterUpdateTimer=0;g.playerHealthBarTimeMs=0;g.playerMoveDurationMs=100;g.isGameOver=false;
 return g;
}
function makeSimulator(){const p=new Player(3,3),generator=new DungeonGenerator(),spawner=new MonsterSpawner();const level=generator.generate(60,40,1),room=level.rooms[0];
 p.x=room.centerX;p.y=room.centerY-2;
 if(!canWalkAt(level,p.x,p.y)){const alt=dirs.map(([dx,dy])=>({x:room.centerX+dx*2,y:room.centerY+dy*2})).find(v=>canWalkAt(level,v.x,v.y));if(alt){p.x=alt.x;p.y=alt.y}}
 const monsters=spawner.spawn(level,p.x,p.y),renderer={add(){},remove(){},clear(){}};
 const ground=new GroundItemSystem(renderer),chests=new TreasureChestSystem(renderer);
 chests.spawn(level,p,monsters);
 return {p,level,monsters,ground,chests,combat:new PlayerCombatSystem(ground),movement:new MovementSystem(level),ai:new MonsterSystem(level),visibility:new VisibilitySystem(level),monsterClock:0};
}
function simAction(s,dx,dy){const x=s.p.x+dx,y=s.p.y+dy;
 const monster=s.monsters.find(m=>m.x===x&&m.y===y);
 if(monster){const killed=s.combat.attack(s.p,monster,1);if(killed)s.monsters=s.monsters.filter(m=>m!==monster);return}
 const chest=s.chests.getChestAt(x,y);if(chest){s.chests.open(chest,s.p,1);return}
 if(s.movement.move(s.p,dx,dy)){s.ground.pickup(s.p,1);s.visibility.update(s.p)}
}
function simFrame(s,ms){s.combat.update(ms);s.p.updateRegeneration(Math.min(ms,100));s.monsterClock+=ms;if(s.monsterClock>=500){s.monsterClock%=500;Math.random=simRandom;s.ai.update(s.monsters,s.p)}}

/* M2.23: source trace -> actual Game runtime replay, strict mismatch reporting.
 * This test may expose a generator/initialization mismatch before any action.
 * Such a mismatch is a real parity blocker, not a passing test. */
const output=path.join(root,'simulation-results','game-action-replay-validation');
fs.mkdirSync(output,{recursive:true});
const maxTicks=num('max-ticks',500,10,100000);
const maxDepth=num('max-depth',3,1,25);
const simScript=path.join(__dirname,'simulate-dungeon.cjs');
const simOut=path.join(output,'source-simulator');
const proc=cp.spawnSync(process.execPath,[simScript,'--runs',String(runs),'--max-depth',String(maxDepth),'--seed',String(seed),'--max-ticks',String(maxTicks),'--detailed-runs',String(runs),'--state-checkpoints','yes','--out',simOut],{encoding:'utf8',maxBuffer:20*1024*1024,stdio:['ignore','pipe','inherit'],env:{...process.env,UTUMNO_PROGRESS_SCALE:'50',UTUMNO_PROGRESS_BASE:'0'}});
const combatTrace=[];
let error=null,firstMismatch=null,matched=0,actionCount=0,initialized=0,frameCount=0,aiBoundaryCount=0;
let firstAiMismatch=null;
let firstClockMismatch=null;const depthClockTransitions=[];let aiClockFramesCompared=0;
const records=[],originalRandom=Math.random,originalLog=console.log;
// Replay progress is the second half of the overall two-phase operation.
let replayProgressLast=-1;
function showReplayProgress(completed,total){
 const pct=Math.floor(completed/total*100);
 if(pct===replayProgressLast)return;
 replayProgressLast=pct;
 const overall=50+Math.round(pct/2),width=28,fill=Math.round(overall*width/100);
 process.stderr.write('\rReplay     ['+'#'.repeat(fill)+'-'.repeat(width-fill)+'] '+String(overall).padStart(3)+'% ('+completed+'/'+total+' runs)'+(completed===total?'\n':''));
}

// Dead monsters may remain in the simulator's historical collection while
// Game removes them immediately. Compare active entities without erasing
// evidence of kills or illegal resurrection.
const sortMonsters=(a,b)=>a.y-b.y||a.x-b.x||String(a.type).localeCompare(String(b.type))||a.hp-b.hp;
function sourceMonsters(e){return e.monsters.map(m=>({x:m.x,y:m.y,hp:m.hp,type:m.type,dead:!!m.dead}));}
function gameMonsters(g){return g.monsters.map(m=>({x:m.x,y:m.y,hp:m.health,type:m.type,dead:!!m.isDead}));}
function active(ms){return ms.filter(m=>!m.dead&&m.hp>0).map(({dead,id,...m})=>m).sort(sortMonsters);}
// Identity is retained in diagnostics, never included in state equality.
const itemStats=item=>item?{name:item.name,type:item.type,damage:item.damage??null,defense:item.defense,strength:item.strength,equipmentSlot:item.equipmentSlot??null,visualId:item.visualId??null}:null;
const sameStats=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
function checkpoint(e){return {depth:e.depth,player:{x:e.position.x,y:e.position.y,hp:e.hp,maxHp:e.maxHp,xp:e.xp,level:e.level,gold:e.gold,defense:e.defense,weapon:e.weapon},monsters:active(sourceMonsters(e))}}
function current(g){return {depth:g.depth,player:{x:g.player.x,y:g.player.y,hp:g.player.health,maxHp:g.player.maxHealth,xp:g.player.experience,level:g.player.level,gold:g.player.gold,defense:g.player.defensePower,weapon:g.player.equippedWeapon?.name||'Unarmed'},monsters:active(gameMonsters(g))}}
let lifecycleChecks=0,simulatorDeadSeen=0,gameDeadRetained=0;
let lastSourceDeadByRun=new Map();
function compare(run,e,g,stage,action){
 const source=sourceMonsters(e),game=gameMonsters(g);
 const sourceDead=source.filter(m=>m.dead||m.hp<=0);
 const gameDead=game.filter(m=>m.dead||m.hp<=0);
 simulatorDeadSeen+=sourceDead.length;gameDeadRetained+=gameDead.length;
 // A dead monster must never remain an active participant. Validate that
 // source and Game agree on all living monsters, and that dead source entries
 // do not have an active Game counterpart at their coordinates and type.
 const resurrected=sourceDead.filter(d=>game.some(m=>m.x===d.x&&m.y===d.y&&m.type===d.type&&!m.dead&&m.hp>0));
 const deadSourceInvalid=sourceDead.filter(m=>m.hp>0&&!m.dead);
 const deadGameInvalid=gameDead.filter(m=>m.hp>0&&!m.dead);
 const expected=checkpoint(e),actual=current(g);
 const fields=Object.keys(expected).filter(k=>JSON.stringify(expected[k])!==JSON.stringify(actual[k]));
 if(resurrected.length||deadSourceInvalid.length||deadGameInvalid.length)fields.push('monsterLifecycle');
 lifecycleChecks++;
 if(fields.length){firstMismatch={run,seed:e.seed,depth:e.depth,tick:e.tick,elapsedMs:e.elapsedMs,stage,action,differentFields:fields,expected,actual,monsterLifecycle:{sourceDead,gameDead,resurrected,deadSourceInvalid,deadGameInvalid}};return false}
 matched++;return true;
}
// Regression: historical dead entries are excluded, but active HP/position
// differences and an apparent resurrection remain visible.
function regression(){
 const dead={x:1,y:2,hp:0,type:'rat',dead:true};
 const live={x:2,y:2,hp:3,type:'orc',dead:false};
 if(JSON.stringify(active([dead,live]))!==JSON.stringify(active([live])))throw Error('Dead monster normalization regression failed');
 if(JSON.stringify(active([live]))===JSON.stringify(active([{...live,hp:2}])))throw Error('Live HP mismatch was hidden');
 if(JSON.stringify(active([live]))===JSON.stringify(active([{...live,x:3}])))throw Error('Live position mismatch was hidden');
 if(!([dead].some(d=>[{...dead,hp:1,dead:false}].some(m=>m.x===d.x&&m.y===d.y&&m.type===d.type&&!m.dead&&m.hp>0))))throw Error('Resurrection regression failed');
}
regression();
function aiIdentityRegression(){
 const source=[{id:7,x:2,y:3,hp:3,type:0,dead:false}];
 const game=[{x:2,y:3,hp:3,type:0,dead:false}];
 if(JSON.stringify(active(source))!==JSON.stringify(active(game)))throw Error('AI ID normalization regression failed');
 if(JSON.stringify(active(source))===JSON.stringify(active([{...game[0],x:4}])))throw Error('AI position mismatch hidden by normalization');
 if(JSON.stringify(active(source))===JSON.stringify(active([{...game[0],hp:2}])))throw Error('AI HP mismatch hidden by normalization');
}
aiIdentityRegression();
try{
 if(proc.stderr)process.stderr.write(proc.stderr);
 if(proc.status!==0)throw Error('Source simulator failed: '+proc.stderr+' '+proc.stdout?.slice(-1500));
 showReplayProgress(0,runs);
 const events=fs.readFileSync(path.join(simOut,'events.jsonl'),'utf8').split(/\r?\n/).filter(Boolean).map(JSON.parse);
 fs.writeFileSync(path.join(output,'source-events.jsonl'),events.map(e=>JSON.stringify(e)).join('\n')+'\n');
 console.log=()=>{};
 for(let run=0;run<runs&&!firstMismatch;run++){
  const es=events.filter(e=>e.run===run),runSeed=(seed+run)>>>0;
  const initial=es.find(e=>e.kind==='state-checkpoint'&&e.phase==='depth-enter');
  if(!initial)throw Error('Missing initial source checkpoint for run '+run);
  const underlyingGameRandom=rng(runSeed);let gameRngCount=0;const gameRngHistory=[];const gameRandom=()=>{const value=underlyingGameRandom();gameRngHistory.push({index:++gameRngCount,value});return value};Math.random=gameRandom;const g=makeGame();g.loadLevel(1,'up');
  g.playerRenderer.setDirection=()=>{};g.playerRenderer.tweenToEntity=()=>{};g.playerRenderer.showHit=()=>{};g.playerRenderer.updateCombatEffects=()=>{};g.playerRenderer.updateTween=()=>{};g.playerRenderer.setHealthBar=()=>{};g.dungeonRenderer.updateVisibility=()=>{};
  initialized++;
  if(!compare(run,initial,g,'initialization',null))break;
  // M2.23.3: consume the source's exact frame boundaries, not deltas
  // between input decisions. The source advances cooldown at frame start,
  // executes input (if any), then regeneration and monster AI at frame end.
  let lastAction=null,openFrame=null,pendingAi=null,pendingAiBefore=null;
  let lastAttackDiagnostic=null;
  let gameAiBefore=null,gameAiAfter=null;
  const rawUpdateMonsters=g.updateMonsters.bind(g);
  g.updateMonsters=()=>{gameAiBefore={rngCount:gameRngCount,monsters:g.monsters.map((m,id)=>({id,x:m.x,y:m.y,hp:m.health,dead:!!m.isDead,type:m.type}))};rawUpdateMonsters();gameAiAfter={rngCount:gameRngCount,monsters:g.monsters.map((m,id)=>({id,x:m.x,y:m.y,hp:m.health,dead:!!m.isDead,type:m.type}))}};
  for(const e of es){
   if(firstMismatch)break;
   // Stair actions belong to the departing floor; Game.checkStairs has
   // already loaded the arriving floor. Treat the source's depth-exit as
   // bookkeeping, then validate the new floor at its depth-enter checkpoint.
   if(e.kind==='depth-exit'||e.kind==='stair-down')continue;
   if(e.kind==='state-checkpoint'&&e.phase==='depth-exit')continue;
   if(e.kind==='depth-enter'){
    depthClockTransitions.push({run,seed:runSeed,depth:e.depth,tick:e.tick,sourceClockMs:e.aiClockMs,gameClockMs:g.monsterUpdateTimer});
    if(e.aiClockMs!==undefined&&e.aiClockMs!==g.monsterUpdateTimer){
     firstClockMismatch={run,seed:runSeed,depth:e.depth,tick:e.tick,stage:'depth-enter',sourceClockMs:e.aiClockMs,gameClockMs:g.monsterUpdateTimer,reason:'AI timer differs on entry to dungeon depth'};
     firstMismatch={...firstClockMismatch,differentFields:['ai-clock']};break;
    }
    continue;
   }
   if(e.kind==='state-checkpoint'&&e.phase==='depth-enter'){
    if(!compare(run,e,g,'depth-enter',null))break;
    continue;
   }
   if(e.depth!==g.depth){firstMismatch={run,seed:runSeed,tick:e.tick,stage:'depth-transition',expectedDepth:e.depth,actualDepth:g.depth,sourceEvent:e.kind};break}
   // loadLevel may replace renderer objects during transitions.
   if(g.playerRenderer){g.playerRenderer.setDirection=()=>{};g.playerRenderer.tweenToEntity=()=>{};g.playerRenderer.showHit=()=>{};g.playerRenderer.updateCombatEffects=()=>{};g.playerRenderer.updateTween=()=>{};g.playerRenderer.setHealthBar=()=>{}}
   if(g.dungeonRenderer)g.dungeonRenderer.updateVisibility=()=>{};
   if(e.kind==='frame-start'){
    if(openFrame)throw Error('Nested frame start at run '+run+' tick '+e.tick);
    openFrame={dt:e.dt,index:e.frameIndex};frameCount++;
    g.playerCombatSystem.update(e.dt);
   }else if(e.kind==='bot-decision'){
    if(!openFrame&&e.action!=='stair-down')throw Error('Decision outside a frame');
    lastAction=e.action;actionCount++;
    if(e.action==='move')g.movePlayer(e.dx,e.dy);
    else if(e.action==='attack'||e.action==='open-chest'){
     const targetBefore=g.monsters.find(m=>m.x===e.target.x&&m.y===e.target.y);
     const beforeHp=targetBefore?.health??null;
     const cooldownBefore=g.playerCombatSystem.attackCooldown;
     const rngBefore=gameRngCount;
     const weapon=g.player.equippedWeapon;
     const attackPower=g.player.attackPower;
     const dx=e.target.x-g.player.x,dy=e.target.y-g.player.y;
     if(Math.abs(dx)+Math.abs(dy)!==1)throw Error('Non-adjacent target at run '+run+' tick '+e.tick);
     g.movePlayer(dx,dy);
     if(e.action==='attack'){
      const afterHp=targetBefore?.health??null;
      const sourceAttack=es.find(v=>v.kind==='attack'&&v.tick===e.tick&&v.depth===e.depth);
      const sourceKill=es.find(v=>v.kind==='kill'&&v.tick===e.tick&&v.depth===e.depth);
      const sourceRng=es.find(v=>v.kind==='attack-rng'&&v.tick===e.tick&&v.depth===e.depth);
      const gameValues=gameRngHistory.slice(rngBefore,gameRngCount);
      const sourceValues=sourceRng?.values??[];
      lastAttackDiagnostic={run,seed:runSeed,depth:e.depth,tick:e.tick,elapsedMs:e.elapsedMs,target:e.target,
       game:{hpBefore:beforeHp,hpAfter:afterHp,damage:beforeHp===null||afterHp===null?null:beforeHp-afterHp,
        cooldownBefore,cooldownAfter:g.playerCombatSystem.attackCooldown,
        rngBefore,rngAfter:gameRngCount,rngUsed:gameRngCount-rngBefore,
        attackPower,weapon:weapon?.name||'Unarmed',weaponDamage:weapon?.damage??null,removed:!g.monsters.includes(targetBefore)},
       source:{damage:sourceAttack?.damage??0,attackEvent:!!sourceAttack,killed:!!sourceKill,monster:sourceAttack?.monster??null},
       rngSequence:{sourceBefore:sourceRng?.rngBefore??null,sourceAfter:sourceRng?.rngAfter??null,sourceValues,sourceAttackPower:sourceRng?.attackPower??null,sourceWeapon:sourceRng?.weapon??null,sourceWeaponDamage:sourceRng?.weaponDamage??null,gameBefore:rngBefore,gameAfter:gameRngCount,gameValues,gameRecentBefore:gameRngHistory.slice(Math.max(0,rngBefore-12),rngBefore),sourceRecentBefore:sourceRng?.recentBefore??[],sameIndicesAndValues:JSON.stringify(sourceValues)===JSON.stringify(gameValues),sameCallPosition:sourceRng?.rngBefore===rngBefore}};
      combatTrace.push(lastAttackDiagnostic);
     }
    }else if(e.action==='stair-down')g.checkStairs?.();
    else if(e.action!=='wait')throw Error('Unknown action '+e.action);
   }else if(e.kind==='equipment-change'){
    // The bot explicitly auto-equips newly collected loot. Game.movePlayer
    // collects loot but intentionally does not auto-equip; replay that bot
    // inventory decision through the production Player.equipIfBetter method.
    // Match the exact generated item statistics, never just the display name.
    // Identically named loot can have different dice or armour values.
    const candidates=g.player.inventory.filter(item=>item.name===e.item);
    const candidate=candidates.find(item=>sameStats(itemStats(item),e.itemStats));
    if(!candidate){
     firstMismatch={stage:'equipment-instance',run,seed:runSeed,tick:e.tick,depth:e.depth,elapsedMs:e.elapsedMs,
      expectedItem:e.itemStats,actualCandidates:candidates.map(itemStats),
      expectedEquipped:e.equippedWeaponStats,actualEquipped:itemStats(g.player.equippedWeapon),
      reason:candidates.length?'Same-name inventory items have different stats':'Expected item absent from inventory'};
     break;
    }
    g.player.equipIfBetter(candidate);
    const weapon=g.player.equippedWeapon?.name||'Unarmed';
    if(weapon!==e.weapon||g.player.defensePower!==e.newDefense||!sameStats(itemStats(g.player.equippedWeapon),e.equippedWeaponStats)){
     firstMismatch={stage:'equipment-result',run,seed:runSeed,tick:e.tick,depth:e.depth,elapsedMs:e.elapsedMs,
      expectedWeapon:e.equippedWeaponStats,actualWeapon:itemStats(g.player.equippedWeapon),
      expectedDefense:e.newDefense,actualDefense:g.player.defensePower};break;
    }
   }else if(e.kind==='frame-end'){
    if(!openFrame||openFrame.dt!==e.dt)throw Error('Frame duration mismatch');
    g.player.updateRegeneration(Math.min(e.dt,100));
    g.monsterUpdateTimer+=e.dt;
    if(g.monsterUpdateTimer>=500){g.monsterUpdateTimer%=500;g.updateMonsters()}
    if(e.aiClockMs!==undefined){
     aiClockFramesCompared++;
     if(e.aiClockMs!==g.monsterUpdateTimer){
      firstClockMismatch={run,seed:runSeed,depth:e.depth,tick:e.tick,frameIndex:e.frameIndex,stage:'frame-end',dt:e.dt,sourceClockMs:e.aiClockMs,gameClockMs:g.monsterUpdateTimer,reason:'AI timer differs after frame'};
      firstMismatch={...firstClockMismatch,differentFields:['ai-clock']};break;
     }
    }
    if(pendingAi){
     const expected=active(pendingAi.monsters),actual=active(gameMonsters(g));
     const rngDiagnostic={sourceBefore:pendingAiBefore?.rngCount??null,sourceAfter:pendingAi.rngCount??null,gameBefore:gameAiBefore?.rngCount??null,gameAfter:gameAiAfter?.rngCount??null};
     const monsterIdentityDiagnostic={sourceBefore:pendingAiBefore?.monsters??null,sourceAfter:pendingAi.monsters,gameBefore:gameAiBefore?.monsters??null,gameAfter:gameAiAfter?.monsters??null};
     if(JSON.stringify(expected)!==JSON.stringify(actual)){
      firstAiMismatch={run,seed:runSeed,depth:e.depth,tick:e.tick,elapsedMs:e.elapsedMs,frameIndex:e.frameIndex,expected,actual,rngDiagnostic,monsterIdentityDiagnostic};
      firstMismatch={stage:'ai-boundary',...firstAiMismatch};
     }
     pendingAi=null;pendingAiBefore=null;gameAiBefore=null;gameAiAfter=null;
    }
    openFrame=null;
   }else if(e.kind==='ai-before'){pendingAiBefore=e;}else if(e.kind==='ai-boundary'){
    // The source emits this after AI; the Game update is applied on frame-end.
    // Store it and compare when that frame-end has executed.
    aiBoundaryCount++;
    pendingAi=e;
   }else if(e.kind==='state-checkpoint'&&e.phase==='after-action'){
    if(!compare(run,e,g,'after-action',lastAction)){
     if(firstMismatch&&lastAction==='attack')firstMismatch.attackDiagnostic=lastAttackDiagnostic;
     break;
    }
   }
  }
  records.push({run,seed:runSeed,actionsAttempted:actionCount,checkpointsMatched:matched});
  showReplayProgress(run+1,runs);
 }
}catch(e){error=String(e.stack||e)}finally{Math.random=originalRandom;console.log=originalLog}
const report={milestone:'M2.24.2',status:error?'ERROR':firstMismatch?'MISMATCH — PARITY BLOCKER':'PASS — HEADLESS GAME ACTION REPLAY (SCOPED)',parameters:{runs,seed,maxTicks,maxDepth},initialized,actionsAttempted:actionCount,matchedCheckpoints:matched,framesReplayed:frameCount,aiBoundariesCompared:aiBoundaryCount,firstAiMismatch,firstClockMismatch,depthClockTransitions,aiClockFramesCompared,aiIdentityRegression:'PASS',monsterLifecycle:{checks:lifecycleChecks,sourceDeadEntriesObserved:simulatorDeadSeen,gameDeadEntriesObserved:gameDeadRetained},firstMismatch,attackDiagnostics:combatTrace.slice(-25),error,notTested:['Browser keyboard input and Pixi rendering','Frame boundaries are replayed with production cooldown/regen/AI calls; full Game.updateRealtime including InputSystem is NOT exercised','Simulator and Game dungeon generation may have different entry semantics','Complete end-to-end parity unless all actions and depths have been compared']};
// M2.24: aggregate completed simulator outcomes for triage, not as validated
// balance statistics when the replay stops early or detects a mismatch.
function csvRows(file){
 const txt=fs.readFileSync(file,'utf8').trim();if(!txt)return [];
 const lines=txt.split(/\r?\n/),headers=lines.shift().split(',');
 return lines.map(line=>{const cells=line.split(',');return Object.fromEntries(headers.map((h,i)=>[h,cells[i]??'']));});
}
let expanded=null;
try{
 const simRuns=csvRows(path.join(simOut,'runs.csv'));
 const simDepths=csvRows(path.join(simOut,'depths.csv'));
 const counts={};for(const r of simRuns)counts[r.outcome]=(counts[r.outcome]||0)+1;
 const avg=k=>simRuns.length?simRuns.reduce((sum,r)=>sum+(Number(r[k])||0),0)/simRuns.length:null;
 const depths={};for(const d of simDepths)depths[d.depth]=(depths[d.depth]||0)+1;
 expanded={simulatedRuns:simRuns.length,simulatedDepthEntries:simDepths.length,outcomes:counts,depthEntries:depths,
  averageDepthReached:avg('depthReached'),averageKills:avg('kills'),averageDamageTaken:avg('damageTaken'),
  averageGold:avg('gold'),averageTicks:avg('ticks'),
  interpretation:'Simulator aggregates only. Do not use as verified balance statistics unless replay status has no mismatch/error and all requested runs were validated.'};
}catch(ex){expanded={error:String(ex)};}
report.expandedSummary=expanded;
fs.writeFileSync(path.join(output,'report.json'),JSON.stringify(report,null,2)+'\n');
fs.writeFileSync(path.join(output,'replay-records.json'),JSON.stringify(records,null,2)+'\n');
const archive=output+'.zip';let z;
if(process.platform==='win32'){const q=x=>x.replace(/'/g,"''");z=cp.spawnSync('powershell.exe',['-NoProfile','-Command',`Compress-Archive -Path '${q(path.join(output,'*'))}' -DestinationPath '${q(archive)}' -Force`],{encoding:'utf8'});}
else z=cp.spawnSync('python3',['-c','import os,sys,zipfile;d,z=sys.argv[1:];a=zipfile.ZipFile(z,"w",zipfile.ZIP_DEFLATED);[(a.write(os.path.join(r,f),os.path.relpath(os.path.join(r,f),d))) for r,_,files in os.walk(d) for f in files];a.close()',output,archive],{encoding:'utf8'});
if(z.status!==0)throw Error('ZIP failed: '+z.stderr);
console.log(JSON.stringify({status:report.status,initialized,actionsAttempted:actionCount,matchedCheckpoints:matched,framesReplayed:frameCount,aiBoundariesCompared:aiBoundaryCount,firstMismatch,error,upload:archive},null,2));
if(firstMismatch||error)process.exitCode=1;
