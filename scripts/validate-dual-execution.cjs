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
const runs=num('runs',5,1,50),steps=num('steps',80,1,500),seed=num('seed',12345,0,4294967295);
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
 g.input={mouseDestination:null,update(){}};
 g.hud={hideGameOver(){},hideShop(){},hideInventory(){},showLootNotification(){},updateInventory(){},isInventoryOpen:false};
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
const records=[];let firstMismatch=null,firstError=null,matched=0,initialMatches=0;
const origRandom=Math.random,origLog=console.log;
try{console.log=()=>{};
 for(let run=0;run<runs&&!firstMismatch&&!firstError;run++){
  const runSeed=(seed+run)>>>0;
  const gameRandom=rng(runSeed),simRandom=rng(runSeed);Math.random=gameRandom;const g=makeGame();g.loadLevel(1,'up');g.playerRenderer.setDirection=()=>{};g.playerRenderer.tweenToEntity=()=>{};g.dungeonRenderer.updateVisibility=()=>{};
  Math.random=simRandom;const s=makeSimulator();s.visibility.update(s.p);
  function compare(frame,action){const left=state(g.player,g.monsters,g.groundItemSystem,g.treasureChestSystem,g.depth),right=state(s.p,s.monsters,s.ground,s.chests,1);
   if(JSON.stringify(left)!==JSON.stringify(right)){
    const keys=Object.keys(left).filter(k=>JSON.stringify(left[k])!==JSON.stringify(right[k]));
    firstMismatch={run,seed:runSeed,frame,action,differentFields:keys,game:left,simulator:right};return false}
   matched++;return true}
  if(!compare(0,'initialization'))break;initialMatches++;
  // Actions are generated independently of both executions. No AI is disabled.
  const actions=rng((runSeed^0xA5A5A5A5)>>>0);
  for(let frame=1;frame<=steps;frame++){
   const dt=50;const action=frame%3===1?dirs[Math.floor(actions()*4)]:null;
   // Same frame order as Game.updateRealtime: cooldown then input then regen/AI.
   g.playerCombatSystem.update(dt);s.combat.update(dt);
   if(action){Math.random=gameRandom;g.movePlayer(action[0],action[1]);Math.random=simRandom;simAction(s,action[0],action[1])}
   g.player.updateRegeneration(Math.min(dt,100));s.p.updateRegeneration(Math.min(dt,100));
   g.monsterUpdateTimer+=dt;s.monsterClock+=dt;
   if(g.monsterUpdateTimer>=500){g.monsterUpdateTimer%=500;Math.random=gameRandom;g.updateMonsters()}
   if(s.monsterClock>=500){s.monsterClock%=500;Math.random=simRandom;s.ai.update(s.monsters,s.p)}
   if(!compare(frame,action?`move(${action})`:'wait'))break;
  }
  records.push({run,seed:runSeed,matchedCheckpoints:matched});
 }
}catch(e){firstError=String(e.stack||e)}finally{Math.random=origRandom;console.log=origLog}
const report={milestone:'M2.21',status:firstError?'ERROR':firstMismatch?'MISMATCH':'PARTIAL PASS — CONTROLLED DUAL EXECUTION ONLY',parameters:{runs,steps,seed},initialMatches,matchedCheckpoints:matched,firstMismatch,firstError,notTested:['Real input dispatch and complete bot decision trace','Staircase transitions in the dual-execution loop','Independent rendering and browser loop','Full simulator navigation and long playthrough parity']};
fs.writeFileSync(path.join(out,'report.json'),JSON.stringify(report,null,2)+'\n');
fs.writeFileSync(path.join(out,'run-records.json'),JSON.stringify(records,null,2)+'\n');
const archive=out+'.zip';let z;
if(process.platform==='win32'){const q=x=>x.replace(/'/g,"''");z=cp.spawnSync('powershell.exe',['-NoProfile','-Command',`Compress-Archive -Path '${q(path.join(out,'*'))}' -DestinationPath '${q(archive)}' -Force`],{encoding:'utf8'});}else{z=cp.spawnSync('python3',['-c','import os,sys,zipfile;d,z=sys.argv[1:];a=zipfile.ZipFile(z,"w",zipfile.ZIP_DEFLATED);[(a.write(os.path.join(r,f),os.path.relpath(os.path.join(r,f),d))) for r,_,files in os.walk(d) for f in files];a.close()',out,archive],{encoding:'utf8'});}
if(z.status!==0)throw Error('ZIP failed: '+z.stderr);
console.log(JSON.stringify({status:report.status,matchedCheckpoints:matched,firstMismatch,firstError,upload:archive},null,2));
if(firstMismatch||firstError)process.exitCode=1;
