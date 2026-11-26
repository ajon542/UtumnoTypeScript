if (require.main === module) require('./validation/console-status.cjs').installValidationConsole(__filename);
const {wireDungeonLifecycle}=require('./validation/game-lifecycle-fixture.cjs');
/* M2.20: Execute actual Game.loadLevel with headless renderer adapters.
   Real level generation, monsters, visibility, movement, loot and chest systems.
   Rendering, HUD, camera and shop are test doubles, NOT full Pixi runtime parity. */
const fs=require('fs'),path=require('path'),cp=require('child_process'),Module=require('module');
const root=path.resolve(__dirname,'..'),ts=require('typescript');
require.extensions['.ts']=(mod,file)=>mod._compile(ts.transpileModule(fs.readFileSync(file,'utf8'),{fileName:file,compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText,file);
const load=p=>require(path.join(root,'src',p));
class Node {destroy(){} constructor(){this.children=[];this.position={set:(x,y)=>{this.x=x;this.y=y},x:0,y:0};this.visible=true;this.alpha=1;}addChild(...xs){this.children.push(...xs);return xs[0]}removeChildren(){const c=this.children;this.children=[];return c}removeChild(x){this.children=this.children.filter(v=>v!==x)} }
class Dummy extends Node {constructor(...args){super();this.args=args} update(){}updateTween(){}updateCombatEffects(){}setHealthBar(){}initialize(){}clear(){this.children=[]}add(){}remove(){}updateVisibility(){}updateVisibilityTween(){} }
const mockClasses=new Set(['Camera','DungeonRenderer','EntityRenderer','MonsterRendererManager','PortalRenderer','HudRenderer','GroundItemRendererManager','TreasureChestRendererManager']);
const originalLoad=Module._load;
Module._load=function(request,parent,isMain){
 if(request==='pixi.js')return {Container:Node,Graphics:Node,Application:Dummy};
 const name=path.basename(request).replace(/\.ts$/,'');
 if(mockClasses.has(name)&&parent?.filename?.includes(path.sep+'src'+path.sep))return {[name]:Dummy};
 return originalLoad.apply(this,arguments);
};
let Game,LevelGenerationSystem,TownGenerator,MonsterSpawner,GroundItemSystem,TreasureChestSystem,VisibilityState,canWalkAt,Player;
try{
 ({Game}=load('core/Game.ts'));
 ({LevelGenerationSystem}=load('systems/LevelGenerationSystem.ts'));
 ({TownGenerator}=load('dungeon/TownGenerator.ts'));
 ({MonsterSpawner}=load('systems/MonsterSpawner.ts'));
 ({GroundItemSystem}=load('systems/GroundItemSystem.ts'));
 ({TreasureChestSystem}=load('systems/TreasureChestSystem.ts'));
 ({VisibilityState}=load('dungeon/Tile.ts'));
 ({canWalkAt}=load('systems/StairCollision.ts'));
 ({Player}=load('entities/Player.ts'));
}finally{Module._load=originalLoad;}
const args=process.argv;function num(k,d){const i=args.indexOf('--'+k);return i<0?d:Number(args[i+1])}
const runs=num('runs',5),maxDepth=num('max-depth',3),seed=num('seed',12345);
if(!Number.isInteger(runs)||runs<1||runs>50||!Number.isInteger(maxDepth)||maxDepth<2||maxDepth>15||!Number.isSafeInteger(seed)||seed<0||seed>4294967295)throw Error('Invalid arguments');
const out=path.join(root,'simulation-results','runtime-transition-validation');fs.mkdirSync(out,{recursive:true});
function rng(n){let s=n>>>0;return()=>{s=(s+0x6D2B79F5)>>>0;let t=s;t=Math.imul(t^t>>>15,t|1);t^=t+Math.imul(t^t>>>7,t|61);return ((t^t>>>14)>>>0)/4294967296}}
const checks=[],failures=[];function check(name,pass,details){checks.push({name,status:pass?'PASS':'FAIL',details});if(!pass)failures.push({name,details})}
function state(p){return {hp:p.health,maxHp:p.maxHealth,level:p.level,xp:p.experience,gold:p.gold,inventory:p.inventory.length,weapon:p.equippedWeapon?.name||null,armor:Object.keys(p.equippedArmorSlots).sort()}}
function createGame(){
 const g=Object.create(Game.prototype),counters={worldClear:0,groundClear:0,chestClear:0,shopClose:0,hud:0,prompt:0,camera:0,monsterInit:0};
 const world=new Node();world.removeChildren=function(){counters.worldClear++;return Node.prototype.removeChildren.call(this)};
 const fakeRenderer=()=>({clear(){},add(){},remove(){},updateVisibility(){},setLevel(){}});
 g.world=world;g.app={screen:{width:1024,height:768}};g.levelGeneration=new LevelGenerationSystem(new TownGenerator());g.monsterSpawner=new MonsterSpawner();
 g.groundItemSystem=new GroundItemSystem(fakeRenderer());g.treasureChestSystem=new TreasureChestSystem(fakeRenderer());

 wireDungeonLifecycle(g,load);
 g.rangedCombat=new (load('systems/OriginalRangedCombat.ts').OriginalRangedCombat)();
 g.rangedOverlay={clear(){}};
 g.playerActionClock=new (load('systems/PlayerActionClock.ts').PlayerActionClock)();
 g.trapMarkers=new Map();
 for(const [obj,key] of [[g.groundItemSystem,'groundClear'],[g.treasureChestSystem,'chestClear']]){const f=obj.clear.bind(obj);obj.clear=()=>{counters[key]++;f()}};
 g.monsterRenderers={clear(){},initialize(){counters.monsterInit++},getMonsterLeaving(){return null}};
 g.shopSystem={close(){counters.shopClose++},restockAll(){},replenishHealthPotions(){}};
 g.input={mouseDestination:[1,1]};g.hud={setEquipmentComparisonPlayer(){},hideGameOver(){},hideShop(){},hideInventory(){}};
 g.updateHud=()=>{counters.hud++};g.updateStairPrompt=()=>{counters.prompt++};
 g.entrancePrompt=new Node();g.entrancePromptBackground=new Node();g.entrancePromptKey=new Node();g.entrancePromptLabel=new Node();
 g.debugSystem={isMapRevealed:false};g.depth=1;g.deepestDepthReached=1;g.returnPortalDepth=null;
 g.player=new Player(3,3);g.player.gainExperience(7);g.player.addGold(19);g.player.takeDamage(2);
 return {g,counters};
}
function sequence(){const all=[];for(let run=0;run<runs;run++){
 Math.random=rng((seed+run*1009)>>>0);const {g,counters}=createGame(),originalPlayer=g.player;
 for(let depth=1;depth<=maxDepth;depth++){
 const before=state(g.player),oldLevel=g.level,oldCamera=g.camera,oldGround=[...g.groundItemSystem.listItems()];
 g.depth=depth;g.loadLevel(depth,'up');
 const after=state(g.player),level=g.level,visible=level.tiles.flat().filter(t=>t.visibility===VisibilityState.Visible).length;
 const monsters=g.monsters.map(m=>[m.x,m.y]);const chests=g.treasureChestSystem.chests.map(c=>[c.x,c.y]);
 all.push({run,depth,before,after,identity:g.player===originalPlayer,levelReplaced:level!==oldLevel,cameraReplaced:g.camera!==oldCamera,spawn:[g.player.x,g.player.y],spawnWalkable:canWalkAt(level,g.player.x,g.player.y),spawnVisible:level.getTile(g.player.x,g.player.y)?.visibility===VisibilityState.Visible,visible,monsterCount:monsters.length,monstersValid:monsters.every(([x,y])=>canWalkAt(level,x,y)&&!(x===g.player.x&&y===g.player.y)),chestCount:chests.length,chestsValid:chests.every(([x,y])=>canWalkAt(level,x,y)&&!(x===g.player.x&&y===g.player.y)&&!monsters.some(([mx,my])=>mx===x&&my===y)),worldChildren:g.world.children.length,clearedItems:oldGround.every(item=>!g.groundItemSystem.listItems().includes(item)),resetTarget:g.combatTarget===null,resetInput:g.input.mouseDestination===null,counters:{...counters}});
 }
 }return all;}
let a=[],b=[],error=null;const originalRandom=Math.random,originalLog=console.log;
try{console.log=()=>{};a=sequence();b=sequence()}catch(e){error=String(e.stack||e)}finally{Math.random=originalRandom;console.log=originalLog}
check('Actual Game.loadLevel executed without runtime errors',!error,error);
if(!error){
 check('Identical seeded Game.loadLevel replay',JSON.stringify(a)===JSON.stringify(b),{snapshots:a.length});
 check('All requested transitions executed',a.length===runs*maxDepth,{actual:a.length,expected:runs*maxDepth});
 check('Player identity and progression preserved',a.every(v=>v.identity&&JSON.stringify(v.before)===JSON.stringify(v.after)),a.filter(v=>!v.identity||JSON.stringify(v.before)!==JSON.stringify(v.after)).slice(0,2));
 check('New level and camera created each transition',a.every(v=>v.levelReplaced&&v.cameraReplaced),a.filter(v=>!v.levelReplaced||!v.cameraReplaced).slice(0,2));
 check('Spawn walkable and visible',a.every(v=>v.spawnWalkable&&v.spawnVisible&&v.visible>0),a.filter(v=>!v.spawnWalkable||!v.spawnVisible).slice(0,2));
 check('Monster positions valid',a.every(v=>v.monstersValid)&&a.some(v=>v.monsterCount>0),{monsters:a.reduce((s,v)=>s+v.monsterCount,0)});
 check('Chest positions valid',a.every(v=>v.chestsValid)&&a.some(v=>v.chestCount>0),{chests:a.reduce((s,v)=>s+v.chestCount,0)});
 check('World, item and chest clear methods called each transition',a.every(v=>v.counters.worldClear===v.depth&&v.counters.groundClear===v.depth&&v.counters.chestClear===v.depth&&v.clearedItems),a.filter(v=>v.counters.worldClear!==v.depth||v.counters.groundClear!==v.depth||v.counters.chestClear!==v.depth).slice(0,2));
 check('HUD, prompt, monster renderer initialized each transition',a.every(v=>v.counters.hud===v.depth&&v.counters.prompt===v.depth&&v.counters.monsterInit===v.depth),a.filter(v=>v.counters.hud!==v.depth||v.counters.prompt!==v.depth||v.counters.monsterInit!==v.depth).slice(0,2));
 check('Combat target and queued mouse input reset',a.every(v=>v.resetTarget&&v.resetInput),a.filter(v=>!v.resetTarget||!v.resetInput).slice(0,2));
 check('Render-world receives dungeon and player objects',a.every(v=>v.worldChildren>=2),a.filter(v=>v.worldChildren<2).slice(0,2));
}

// Runtime interaction tests use Game.prototype methods, never a reimplementation of their dispatch.
const {stairAtEntrance}=load('systems/StairFootprint.ts');
const {TileType}=load('dungeon/Tile.ts');
const interactions=[];
function findApproach(level,kind,depth){
 for(let y=0;y<level.tiles.length;y++)for(let x=0;x<level.tiles[y].length;x++){
  if(!canWalkAt(level,x,y))continue;
  if(stairAtEntrance(level,x,y,depth)===kind)return [x,y];
 }
 return null;
}
function interactionSequence(){
 const {g}=createGame();g.loadLevel(1,'up');
 const events=[];
 const initial=state(g.player);
 let calls=[];const realLoad=g.loadLevel.bind(g);
 g.loadLevel=(...params)=>{calls.push(params);return realLoad(...params)};
 const initialDepth=g.depth;
 const nonStair=(()=>{for(let y=0;y<g.level.tiles.length;y++)for(let x=0;x<g.level.tiles[y].length;x++)if(canWalkAt(g.level,x,y)&&!stairAtEntrance(g.level,x,y,g.depth))return [x,y];return null})();
 if(!nonStair)throw Error('No ordinary walkable tile to test rejection');
 g.player.x=nonStair[0];g.player.y=nonStair[1];
 const rejected=g.checkStairs();events.push({action:'ordinary-floor',result:rejected,depth:g.depth,calls:calls.length});
 const down=findApproach(g.level,'down',g.depth);
 if(!down)throw Error('No reachable down-stair approach');
 g.player.x=down[0];g.player.y=down[1];const descended=g.checkStairs();
 events.push({action:'descend',result:descended,depth:g.depth,calls:calls.slice(),playerPreserved:JSON.stringify(state(g.player))===JSON.stringify(initial)});
 const up=findApproach(g.level,'up',g.depth);
 if(!up)throw Error('No reachable up-stair approach');
 g.playerActionClock.update(g.playerActionClock.waitMs);g.player.x=up[0];g.player.y=up[1];const ascended=g.checkStairs();
 events.push({action:'ascend',result:ascended,depth:g.depth,calls:calls.slice(),playerPreserved:JSON.stringify(state(g.player))===JSON.stringify(initial)});
 const depthBeforePortal=g.depth;
 const portal=g.teleportToTown();events.push({action:'teleport-town',result:portal,depth:g.depth,returnPortalDepth:g.returnPortalDepth,portalPresent:!!g.portalRenderer,playerPreserved:JSON.stringify(state(g.player))===JSON.stringify(initial)});
 const repeated=g.teleportToTown();events.push({action:'reject-repeat-teleport',result:repeated,depth:g.depth});
 const wrongPos=g.checkReturnPortal();events.push({action:'reject-return-away-from-portal',result:wrongPos,depth:g.depth});
 g.player.x=21;g.player.y=19;const returned=g.checkReturnPortal();events.push({action:'return-portal',result:returned,depth:g.depth,returnPortalDepth:g.returnPortalDepth,playerPreserved:JSON.stringify(state(g.player))===JSON.stringify(initial)});
 return {events,depthBeforePortal,initialDepth};
}
let interactionsError=null,first=null,second=null;
try{Math.random=rng(seed);console.log=()=>{};first=interactionSequence();Math.random=rng(seed);second=interactionSequence();interactions.push(...first.events)}catch(e){interactionsError=String(e.stack||e)}finally{Math.random=originalRandom;console.log=originalLog}
check('Real Game staircase and portal methods execute',!interactionsError,interactionsError);
if(!interactionsError){
 check('Runtime interaction sequence deterministic',JSON.stringify(first)===JSON.stringify(second),{events:interactions.length});
 const e=first.events;
 check('Ordinary floor rejects staircase interaction',e[0].result===false&&e[0].depth===1&&e[0].calls===0,e[0]);
 check('Down staircase dispatches Game.loadLevel(depth+1, up)',e[1].result===true&&e[1].depth===2&&JSON.stringify(e[1].calls[0])===JSON.stringify([2,'up']),e[1]);
 check('Up staircase dispatches Game.loadLevel(depth-1, down)',e[2].result===true&&e[2].depth===1&&JSON.stringify(e[2].calls[1])===JSON.stringify([1,'down']),e[2]);
 check('Town teleport enters depth zero with return portal',e[3].result===true&&e[3].depth===0&&e[3].returnPortalDepth===1&&e[3].portalPresent,e[3]);
 check('Repeat teleport and off-portal return rejected',e[4].result===false&&e[5].result===false,e.slice(4,6));
 check('Town return portal restores original depth and clears flag',e[6].result===true&&e[6].depth===1&&e[6].returnPortalDepth===null,e[6]);
 check('Player progression preserved by stair and town transitions',e.filter(v=>'playerPreserved' in v).every(v=>v.playerPreserved),e.filter(v=>v.playerPreserved===false));
}
fs.writeFileSync(path.join(out,'interactions.json'),JSON.stringify({events:interactions,error:interactionsError},null,2)+'\n');
const report={milestone:'M2.20',status:failures.length?'FAIL':'PARTIAL PASS — NOT FULL GAME PARITY',parameters:{runs,maxDepth,seed},passed:checks.filter(x=>x.status==='PASS').length,failed:failures.length,checks,firstFailure:failures[0]||null,notTested:['Real Pixi renderer pixels, textures and GPU lifecycle (headless doubles used)','Real camera positioning and HUD display correctness (test doubles only)','Actual keyboard dispatch not exercised; private Game.checkStairs and portal methods executed directly','Full Game constructor, browser input loop, and simulator-vs-game replay']};
fs.writeFileSync(path.join(out,'report.json'),JSON.stringify(report,null,2)+'\n');fs.writeFileSync(path.join(out,'transitions.jsonl'),a.map(v=>JSON.stringify(v)).join('\n')+'\n');
const zip=out+'.zip';let z;if(process.platform==='win32'){const q=s=>s.replace(/'/g,"''");z=cp.spawnSync('powershell.exe',['-NoProfile','-Command',`Compress-Archive -Path '${q(path.join(out,'*'))}' -DestinationPath '${q(zip)}' -Force`],{encoding:'utf8'});}else{z=cp.spawnSync('python3',['-c','import os,sys,zipfile;d,z=sys.argv[1:];a=zipfile.ZipFile(z,"w",zipfile.ZIP_DEFLATED);[(a.write(os.path.join(r,f),os.path.relpath(os.path.join(r,f),d))) for r,_,files in os.walk(d) for f in files];a.close()',out,zip],{encoding:'utf8'})}
if(z.status!==0)throw Error('ZIP creation failed: '+z.stderr);
console.log(JSON.stringify({status:report.status,passed:report.passed,failed:report.failed,firstFailure:report.firstFailure},null,2));console.log('Upload: '+zip);if(failures.length)process.exitCode=1;
