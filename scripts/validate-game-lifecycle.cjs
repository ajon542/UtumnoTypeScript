/* M2.18: lifecycle contract, stair and visibility validation.
 * Tests real LevelGenerationSystem, MonsterSpawner, TreasureChestSystem.
 * Does not instantiate rendered Game.loadLevel. */
if (require.main === module) require('./validation/console-status.cjs').installValidationConsole(__filename);
const fs=require('node:fs'),path=require('node:path'),cp=require('node:child_process');
const root=path.resolve(__dirname,'..'),ts=require('typescript');
require.extensions['.ts']=(mod,file)=>mod._compile(ts.transpileModule(fs.readFileSync(file,'utf8'),{fileName:file,compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText,file);
const load=p=>require(path.join(root,'src',p));
const {LevelGenerationSystem}=load('systems/LevelGenerationSystem.ts');
const {TownGenerator}=load('dungeon/TownGenerator.ts');
const {MonsterSpawner}=load('systems/MonsterSpawner.ts');
const {TreasureChestSystem}=load('systems/TreasureChestSystem.ts');
const {GroundItemSystem}=load('systems/GroundItemSystem.ts');
const {Player}=load('entities/Player.ts');
const {canWalkAt}=load('systems/StairCollision.ts');
const {stairAtEntrance}=load('systems/StairFootprint.ts');
const {VisibilitySystem}=load('systems/VisibilitySystem.ts');
const {VisibilityState}=load('dungeon/Tile.ts');
const args=process.argv;function numberArg(k,d){const i=args.indexOf('--'+k);return i<0?d:Number(args[i+1]);}
const runs=numberArg('runs',5),maxDepth=numberArg('max-depth',3),seed=numberArg('seed',12345);
if(!Number.isInteger(runs)||runs<1||runs>50||!Number.isInteger(maxDepth)||maxDepth<2||maxDepth>15||!Number.isSafeInteger(seed)||seed<0||seed>4294967295)throw Error('Invalid arguments');
const out=path.join(root,'simulation-results','game-lifecycle-validation');
fs.mkdirSync(out,{recursive:true});
const checks=[],traces=[],failures=[];function check(name,ok,details){checks.push({name,status:ok?'PASS':'FAIL',details});if(!ok)failures.push({name,details});}
function rand(initial){let s=initial>>>0;return ()=>{s=(s+0x6D2B79F5)>>>0;let t=s;t=Math.imul(t^t>>>15,t|1);t^=t+Math.imul(t^t>>>7,t|61);return ((t^t>>>14)>>>0)/4294967296;};}
const original=Math.random,originalLog=console.log;
function sequence(){
 const all=[],renderer={clear(){},add(){},remove(){}};
 const generation=new LevelGenerationSystem(new TownGenerator());
 const spawner=new MonsterSpawner();
 const chests=new TreasureChestSystem(renderer),ground=new GroundItemSystem(renderer);
 let rendererClears=0; const tracking={clear(){rendererClears++},add(){},remove(){},updateVisibility(){}};
 const trackedChests=new TreasureChestSystem(tracking),trackedGround=new GroundItemSystem(tracking);
 for(let run=0;run<runs;run++){
  Math.random=rand((seed+run*1009)>>>0);
  let player=new Player(0,0),prev=null;
  player.gainExperience(7);player.addGold(19);player.takeDamage(2);
  const identity=player;
  for(let depth=1;depth<=maxDepth;depth++){
   const before={hp:player.health,maxHp:player.maxHealth,level:player.level,xp:player.experience,gold:player.gold,inventory:player.inventory.length,weapon:player.equippedWeapon?.name||null,armor:Object.keys(player.equippedArmorSlots).sort()};
   ground.clear();chests.clear();
   trackedGround.clear();trackedChests.clear();
   if(trackedGround.groundItems.length!==0||trackedChests.chests.length!==0)throw Error('Lifecycle cleanup failed');
   const result=generation.generate(depth,'up',player);player=result.player;
   const level=result.level,monsters=spawner.spawn(level,player.x,player.y);
   chests.spawn(level,player,monsters);
   trackedChests.spawn(level,player,monsters);
   const visibility=new VisibilitySystem(level);visibility.update(player);
   const visible=level.tiles.flat().filter(tile=>tile.visibility===VisibilityState.Visible).length;
   const visibleAtSpawn=level.getTile(player.x,player.y)?.visibility===VisibilityState.Visible;
   const placedChests=trackedChests.chests;
   const chestPositionsValid=placedChests.every(c=>canWalkAt(level,c.x,c.y)&&!(c.x===player.x&&c.y===player.y)&&!monsters.some(m=>m.x===c.x&&m.y===c.y));
   const chestPositionsUnique=new Set(placedChests.map(c=>c.x+','+c.y)).size===placedChests.length;
   const stairAccess=[];for(let y=0;y<level.tiles.length;y++)for(let x=0;x<level.tiles[y].length;x++){if(!canWalkAt(level,x,y))continue;const s=stairAtEntrance(level,x,y,depth);if(s)stairAccess.push({x,y,direction:s});}
   const after={hp:player.health,maxHp:player.maxHealth,level:player.level,xp:player.experience,gold:player.gold,inventory:player.inventory.length,weapon:player.equippedWeapon?.name||null,armor:Object.keys(player.equippedArmorSlots).sort()};
   const snapshot={run,depth,enteringFrom:'up',playerIdentityPreserved:player===identity,before,after,playerPosition:[player.x,player.y],spawnWalkable:canWalkAt(level,player.x,player.y),monsterCount:monsters.length,monsterPositionsValid:monsters.every(m=>canWalkAt(level,m.x,m.y)&&!(m.x===player.x&&m.y===player.y)),chestCount:placedChests.length,chestPositionsValid,chestPositionsUnique,visible,visibleAtSpawn,stairAccessCount:stairAccess.length,stairDirections:[...new Set(stairAccess.map(s=>s.direction))].sort(),rendererClears};
   all.push(snapshot);
   if(prev&&depth!==prev.depth+1)throw Error('Depth sequence skipped');
   prev=snapshot;
  }
 }
 return all;
}
let a,b,error=null;
try{console.log=()=>{};a=sequence();b=sequence();}catch(e){error=String(e.stack||e);}finally{Math.random=original;console.log=originalLog;}
check('Production level lifecycle completes',!error,error);
if(!error){
 traces.push(...a);
 check('Seeded level lifecycle replay identical',JSON.stringify(a)===JSON.stringify(b),{snapshots:a.length});
 check('Every generated level has valid walkable spawn',a.every(v=>v.spawnWalkable),a.filter(v=>!v.spawnWalkable).slice(0,3));
 check('Existing Player instance preserved across transitions',a.every(v=>v.playerIdentityPreserved),a.filter(v=>!v.playerIdentityPreserved).slice(0,3));
 check('HP XP level gold and equipment preserved',a.every(v=>JSON.stringify(v.before)===JSON.stringify(v.after)),a.filter(v=>JSON.stringify(v.before)!==JSON.stringify(v.after)).slice(0,3));
 check('Monsters do not spawn on player or blocked tiles',a.every(v=>v.monsterPositionsValid),a.filter(v=>!v.monsterPositionsValid).slice(0,3));
 check('Every run entered each requested depth',a.length===runs*maxDepth,{snapshots:a.length,expected:runs*maxDepth});
 check('Monster spawning exercised',a.some(v=>v.monsterCount>0),{totalMonsters:a.reduce((n,v)=>n+v.monsterCount,0)});
 check('Spawn tile visible after production visibility update',a.every(v=>v.visibleAtSpawn&&v.visible>0),a.filter(v=>!v.visibleAtSpawn).slice(0,3));
 check('Spawned chests have valid non-overlapping positions',a.every(v=>v.chestPositionsValid&&v.chestPositionsUnique),a.filter(v=>!v.chestPositionsValid||!v.chestPositionsUnique).slice(0,3));
 check('Chest placement exercised',a.some(v=>v.chestCount>0),{totalChests:a.reduce((n,v)=>n+v.chestCount,0)});
 check('Stair interaction reachable on every generated level',a.every(v=>v.stairAccessCount>0),a.filter(v=>!v.stairAccessCount).slice(0,3));
 check('Dungeon down-stair access exercised',a.some(v=>v.stairDirections.includes('down')),{directions:[...new Set(a.flatMap(v=>v.stairDirections))]});
 check('Ground and chest clear invokes renderer cleanup',a.every(v=>v.rendererClears>=v.depth*2),a.filter(v=>v.rendererClears<v.depth*2).slice(0,3));
 const gameSource=fs.readFileSync(path.join(root,'src','core','Game.ts'),'utf8');
 const start=gameSource.indexOf('    private loadLevel('),end=gameSource.indexOf('    private handleMovementKey(',start);
 const body=start>=0&&end>start?gameSource.slice(start,end):'';
  // M2.31: the production call sequence is distributed across Game, the
  // lifecycle coordinator and the content orchestrator. Assert each boundary
  // and its internal ordering instead of demanding the old inline Game calls.
  const lifecycleSource=fs.readFileSync(path.join(root,'src','systems','DungeonLevelLifecycle.ts'),'utf8');
  const contentSource=fs.readFileSync(path.join(root,'src','systems','DungeonContentOrchestrator.ts'),'utf8');
  const ordered=(source,fragments)=>{
    const positions=fragments.map(fragment=>source.indexOf(fragment));
    return {positions,pass:positions.every((p,i)=>p>=0&&(i===0||p>positions[i-1]))};
  };
  // M2.36.2: Check observable phases, not obsolete coordinator names.
  // Refactors may move generation, initialization and chest creation between
  // Game and the lifecycle/content delegates without changing call order.
  const phaseSpecs=[
    ['clear ground', /this\.groundItemSystem\.clear\s*\(/g],
    ['clear chests', /this\.treasureChestSystem\.clear\s*\(/g],
    ['generate level', /this\.(?:dungeonLifecycle|levelGeneration)\.generate\s*\(/g],
    ['initialize dungeon', /this\.dungeonLifecycle\.initialize\s*\(|this\.monsterSpawner\.spawn\s*\(/g],
    ['initialize monster renderers', /this\.monsterRenderers\.initialize\s*\(/g],
    ['create chests', /this\.dungeonContent\.createChests\s*\(|this\.treasureChestSystem\.spawn\s*\(/g],
    ['update camera', /this\.camera\.update\s*\(/g]
  ];
  const phases=phaseSpecs.map(([name,pattern])=>({name,position:body.search(pattern)}));
  const gameOrderPass=phases.every((phase,i)=>phase.position>=0&&(i===0||phase.position>phases[i-1].position));
  // Delegates are checked only when the Game method actually uses them.
  const usesLifecycle=/this\.dungeonLifecycle\.(?:generate|initialize)\s*\(/.test(body);
  const usesContent=/this\.dungeonContent\.createChests\s*\(/.test(body);
  const initContract=[
    'this.content.createMonsters(',
    'new MovementSystem(',
    'new PlayerNavigationSystem(',
    'new MonsterSystem(',
    'new VisibilitySystem(',
    'visibility.update('
  ];
  const initOrder=ordered(lifecycleSource,initContract);
  const contentContract=['this.monsters.spawn(', 'this.chests.spawn('];
  const contentDelegates=contentContract.every(fragment=>contentSource.includes(fragment));
  const delegatePass=(!usesLifecycle||(initOrder.pass&&lifecycleSource.includes('this.generation.generate(')))
    &&(!usesContent||contentDelegates);
  check('Game.loadLevel lifecycle call-order contract (static)',gameOrderPass&&delegatePass,
    {phases,gameOrderPass,usesLifecycle,usesContent,initContract,initPositions:initOrder.positions,
     contentContract,contentDelegates,delegatePass});
 const stairBody=gameSource.slice(gameSource.indexOf('    private checkStairs()'),gameSource.indexOf('    private checkReturnPortal()'));
 check('Game.checkStairs dispatch contract (static)',stairBody.includes('stairAtEntrance(')&&stairBody.includes('this.loadLevel(this.depth, "up")')&&stairBody.includes('this.loadLevel(this.depth, "down")'),{source:'src/core/Game.ts'});

}
const unresolved=[
 'Game.loadLevel runtime rendering/HUD/camera lifecycle not executed (static call-order contract only)',
 'Game.checkStairs runtime key interaction and town portal transitions not executed',
 'Renderer.clear invocation verified; actual Pixi renderer object state not asserted',
 'Natural navigation and complete simulator-versus-Game replay not independently compared'
];
const report={milestone:'M2.18',status:failures.length?'FAIL':'PARTIAL PASS — NOT FULL GAME PARITY',parameters:{runs,maxDepth,seed},passed:checks.filter(c=>c.status==='PASS').length,failed:failures.length,checks,firstFailure:failures[0]||null,unresolved};
fs.writeFileSync(path.join(out,'report.json'),JSON.stringify(report,null,2)+'\n');
fs.writeFileSync(path.join(out,'transitions.jsonl'),traces.map(t=>JSON.stringify(t)).join('\n')+'\n');
const archive=out+'.zip';let z;
if(process.platform==='win32'){
 const q=s=>s.replace(/'/g,"''");
 z=cp.spawnSync('powershell.exe',['-NoProfile','-Command',`Compress-Archive -Path '${q(path.join(out,'*'))}' -DestinationPath '${q(archive)}' -Force`],{encoding:'utf8'});
}else{
 z=cp.spawnSync('python3',['-c','import os,sys,zipfile;d,z=sys.argv[1:];a=zipfile.ZipFile(z,"w",zipfile.ZIP_DEFLATED);[(a.write(os.path.join(r,f),os.path.relpath(os.path.join(r,f),d))) for r,_,files in os.walk(d) for f in files];a.close()',out,archive],{encoding:'utf8'});
}
if(z.status!==0)throw Error('Could not ZIP results: '+z.stderr);
console.log(JSON.stringify({status:report.status,passed:report.passed,failed:report.failed,firstFailure:report.firstFailure},null,2));
console.log('Upload: '+archive);
if(failures.length)process.exitCode=1;
