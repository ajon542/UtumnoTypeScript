if (require.main === module) require('./validation/console-status.cjs').installValidationConsole(__filename);
const {wireDungeonLifecycle}=require('./validation/game-lifecycle-fixture.cjs');
/* M2.19: Execute actual Game.loadLevel with headless renderer adapters.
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
const out=path.join(root,'simulation-results','runtime-lifecycle-validation');fs.mkdirSync(out,{recursive:true});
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
 g.input={mouseDestination:[1,1]};g.hud={setEquipmentComparisonPlayer(){},hideGameOver(){},hideShop(){}};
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
const report={milestone:'M2.19',status:failures.length?'FAIL':'PARTIAL PASS — NOT FULL GAME PARITY',parameters:{runs,maxDepth,seed},passed:checks.filter(x=>x.status==='PASS').length,failed:failures.length,checks,firstFailure:failures[0]||null,notTested:['Real Pixi renderer pixels, textures and GPU lifecycle (headless doubles used)','Real camera positioning and HUD display correctness (test doubles only)','Keyboard-driven checkStairs and town portal transitions','Full Game constructor, browser input loop, and simulator-vs-game replay']};
fs.writeFileSync(path.join(out,'report.json'),JSON.stringify(report,null,2)+'\n');fs.writeFileSync(path.join(out,'transitions.jsonl'),a.map(v=>JSON.stringify(v)).join('\n')+'\n');
const zip=out+'.zip';let z;if(process.platform==='win32'){const q=s=>s.replace(/'/g,"''");z=cp.spawnSync('powershell.exe',['-NoProfile','-Command',`Compress-Archive -Path '${q(path.join(out,'*'))}' -DestinationPath '${q(zip)}' -Force`],{encoding:'utf8'});}else{z=cp.spawnSync('python3',['-c','import os,sys,zipfile;d,z=sys.argv[1:];a=zipfile.ZipFile(z,"w",zipfile.ZIP_DEFLATED);[(a.write(os.path.join(r,f),os.path.relpath(os.path.join(r,f),d))) for r,_,files in os.walk(d) for f in files];a.close()',out,zip],{encoding:'utf8'})}
if(z.status!==0)throw Error('ZIP creation failed: '+z.stderr);
console.log(JSON.stringify({status:report.status,passed:report.passed,failed:report.failed,firstFailure:report.firstFailure},null,2));console.log('Upload: '+zip);if(failures.length)process.exitCode=1;
