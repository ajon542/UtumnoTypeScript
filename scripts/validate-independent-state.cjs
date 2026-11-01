/* M2.14: independent movement oracle + simulator trace audit.
   This is not full Game parity; see README. */
const fs=require('node:fs'),path=require('node:path'),cp=require('node:child_process');
const ts=require('typescript');
require.extensions['.ts']=(mod,file)=>mod._compile(ts.transpileModule(fs.readFileSync(file,'utf8'),{fileName:file,compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText,file);
const root=path.resolve(__dirname,'..'),load=p=>require(path.join(root,'src',p));
const {DungeonGenerator}=load('dungeon/DungeonGenerator.ts'),{MovementSystem}=load('systems/MovementSystem.ts');
const {TileType}=load('dungeon/Tile.ts');
const out=path.join(root,'simulation-results','independent-state-validation');fs.mkdirSync(out,{recursive:true});
const arg=(key,def)=>{const i=process.argv.indexOf('--'+key);return i<0?def:Number(process.argv[i+1]);};
const seed=arg('seed',12345),runs=arg('runs',5),depth=arg('max-depth',3);
if(!Number.isSafeInteger(seed)||seed<0||seed>4294967295||!Number.isInteger(runs)||runs<1||runs>30||!Number.isInteger(depth)||depth<2||depth>20)throw Error('Invalid parameters');
const checks=[];const check=(name,ok,details)=>checks.push({name,status:ok?'PASS':'FAIL',details});
const rand=initial=>{let s=initial>>>0;return ()=>{s=(s+0x6D2B79F5)>>>0;let t=s;t=Math.imul(t^t>>>15,t|1);t^=t+Math.imul(t^t>>>7,t|61);return ((t^t>>>14)>>>0)/4294967296;};};
// Independent oracle: use raw tile data, not MovementSystem or StairCollision.
function oracle(level,x,y){const t=level.getTile(x,y);if(!t||!t.isWalkable)return false;
 if(level.depth!==0)for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){
  const near=level.getTile(x+dx,y+dy);
  if(near&&(near.type===TileType.StairsUp||near.type===TileType.StairsDown))return false;
 }return true;
}
const original=Math.random;let firstMismatch=null,attempts=0,accepted=0,rejected=0;
try{
 for(let d=1;d<=3;d++){
  Math.random=rand((seed+d*1009)>>>0);
  const level=new DungeonGenerator().generate(60,40,d),movement=new MovementSystem(level);
  for(let y=-1;y<=level.height;y++)for(let x=-1;x<=level.width;x++)for(const [dx,dy] of [[0,1],[0,-1],[1,0],[-1,0]]){
   const entity={x,y};const expected=oracle(level,x+dx,y+dy);
   const actual=movement.move(entity,dx,dy);attempts++;
   if(actual)accepted++;else rejected++;
   if(!firstMismatch&&(actual!==expected||entity.x!==x+(actual?dx:0)||entity.y!==y+(actual?dy:0)))firstMismatch={depth:d,from:[x,y],delta:[dx,dy],expected,actual,result:[entity.x,entity.y]};
  }
 }
}finally{Math.random=original;}
check('Production movement matches independent tile oracle',!firstMismatch,{attempts,accepted,rejected,firstMismatch});
check('Oracle exercised accepted and rejected moves',accepted>100&&rejected>100,{accepted,rejected});
function simulate(){const dest=path.join(out,'simulator');const argv=[path.join(__dirname,'simulate-dungeon.cjs'),'--runs',String(runs),'--max-depth',String(depth),'--seed',String(seed),'--detailed-runs',String(runs),'--state-checkpoints','yes','--out',dest];
 const p=cp.spawnSync(process.execPath,argv,{encoding:'utf8',maxBuffer:8*1024*1024});if(p.status!==0)throw Error((p.stderr||p.stdout).slice(-3000));
 return fs.readFileSync(path.join(dest,'events.jsonl'),'utf8').trim().split('\n').filter(Boolean).map(JSON.parse);
}
let events=[],error=null;try{events=simulate();}catch(e){error=String(e.stack||e);}
check('Actual simulator completed and emitted traces',!error&&events.some(e=>e.kind==='state-checkpoint'),error);
let mismatch=null,observed=0,moveCount=0,killCount=0,gearCount=0;
for(let r=0;r<runs;r++){
 const es=events.filter(e=>e.run===r);let previous=null,awaitMove=null;
 for(const e of es){
  if(e.kind==='depth-enter'){previous={x:e.x,y:e.y};awaitMove=null;}
  if(e.kind==='move'){
   moveCount++;
   if(!previous||e.x!==previous.x+e.dx||e.y!==previous.y+e.dy||Math.abs(e.dx)+Math.abs(e.dy)!==1){mismatch??={run:r,reason:'move mismatch',event:e,previous};}
   previous={x:e.x,y:e.y};awaitMove={x:e.x,y:e.y};
  }
  if(e.kind==='state-checkpoint'&&e.phase==='after-action'){
   observed++;
   if(awaitMove&&(e.position.x!==awaitMove.x||e.position.y!==awaitMove.y))mismatch??={run:r,reason:'post-move snapshot mismatch',event:e,awaitMove};
   awaitMove=null;
  }
  if(e.kind==='kill')killCount++;
  if(e.kind==='equipment-change')gearCount++;
 }
}
check('Move events reconcile with independent state checkpoints',!mismatch&&moveCount>0,{moveCount,checkpoints:observed,firstMismatch:mismatch});

// M2.15 controlled independent state oracles. No browser or rendering dependency.
const {Player}=load('entities/Player.ts');
const {Monster,MonsterType}=load('entities/Monster.ts');
const {PlayerCombatSystem}=load('systems/PlayerCombatSystem.ts');
const {GroundItemSystem}=load('systems/GroundItemSystem.ts');
const {MonsterSystem}=load('systems/MonsterSystem.ts');
const {Item,ItemType}=load('items/Item.ts');
const {ARMOR_DAMAGE_REDUCTION_SCALE}=load('core/GameConfig.ts');
const {DungeonLevel}=load('dungeon/DungeonLevel.ts');
const firstDivergence={};
function independentCheck(name,run,expected,actual){
 const ok=JSON.stringify(expected)===JSON.stringify(actual);
 if(!ok)firstDivergence[name]={expected,actual};
 check(name,ok,{cases:run,firstMismatch:ok?null:firstDivergence[name]});
}
// Unarmed combat is deterministic: damage = attackPower, cooldown = 500ms.
// Compare every attempt against an independent arithmetic state machine.
{
 const player=new Player(4,4),monster=new Monster(5,4,MonsterType.Orc,1);
 const drops=[];const ground={drop:(m,d)=>drops.push({x:m.x,y:m.y,depth:d})};
 const combat=new PlayerCombatSystem(ground);
 let expectedHp=monster.maxHealth,expectedCooldown=0,expectedXp=0,expectedHits=0;
 const cases=[];let mismatch=null;
 for(let i=0;i<32;i++){
  const elapsed=[0,50,100,350,500,200,300,100][i%8];
  combat.update(elapsed);expectedCooldown=Math.max(0,expectedCooldown-elapsed);
  const before=expectedHp;
  const eligible=expectedCooldown===0;
  if(eligible){expectedCooldown=500;expectedHp=Math.max(0,expectedHp-player.attackPower);expectedHits++;if(before>0&&expectedHp===0)expectedXp+=monster.experienceReward;}
  const oldLog=console.log;console.log=()=>{};
  let killed;try{killed=combat.attack(player,monster,1);}finally{console.log=oldLog;}
  const expected={hp:expectedHp,hits:expectedHits,xp:expectedXp,killed:eligible&&before>0&&expectedHp===0};
  const actual={hp:monster.health,hits:monster.hitsTaken,xp:player.experience,killed};
  cases.push({i,elapsed,expected,actual});
  if(!mismatch&&JSON.stringify(expected)!==JSON.stringify(actual))mismatch=cases[cases.length-1];
  if(expectedHp===0)break;
 }
 check('Independent unarmed combat: damage, cooldown, kill and XP',!mismatch&&cases.length>=3,{attempts:cases.length,firstMismatch:mismatch,dropCount:drops.length});
 check('Combat kill produces exactly one drop callback',drops.length===1,{drops});
}
// GroundItemSystem dropItem -> pickup: verify gold, inventory and removal.
{
 const render={add:()=>{},remove:()=>{},clear:()=>{}};
 const ground=new GroundItemSystem(render),p=new Player(3,3);
 const item=new Item('M2.15 test sword',ItemType.Weapon,{damage:'1d2'});
 p.addItem(item);
 const dropped=ground.dropItem(p,item);
 const first=ground.pickup(p,1),second=ground.pickup(p,1);
 const actual={dropped,firstItems:first?.items.map(x=>x.name)||[],firstGold:first?.gold??null,secondIsNull:second===null,inventoryCount:p.inventory.filter(x=>x.name===item.name).length};
 const expected={dropped:true,firstItems:[item.name],firstGold:0,secondIsNull:true,inventoryCount:1};
 independentCheck('Independent ground-item drop and pickup',1,expected,actual);
}
// Adjacent rat: compare independent action-interval and damage oracle with
// MonsterSystem update; isolate from random pathfinding by adjacency.
{
 const originalRandom=Math.random;Math.random=()=>0.99;
 let mismatch=null,observed=[];
 try{
  const level=new DungeonGenerator().generate(60,40,1);
  let xy=null;
  for(let y=2;y<level.height-2&&!xy;y++)for(let x=2;x<level.width-2;x++){
   if(oracle(level,x,y)&&oracle(level,x+1,y)){xy={x,y};break;}
  }
  if(!xy)throw Error('No adjacent walkable tiles found for AI fixture');
  const p=new Player(xy.x,xy.y),m=new Monster(xy.x+1,xy.y,MonsterType.Rat,1),ai=new MonsterSystem(level);
  let until=0,hp=p.health;
  for(let tick=0;tick<12;tick++){
   if(until>0)until--;else{until=m.actionInterval-1;const reduction=ARMOR_DAMAGE_REDUCTION_SCALE/(ARMOR_DAMAGE_REDUCTION_SCALE+p.defensePower);hp=Math.max(0,hp-Math.max(1,Math.round(m.damage*reduction)));}
   const oldLog=console.log;console.log=()=>{};try{ai.update([m],p);}finally{console.log=oldLog;}
   const expected={hp,x:p.x,y:p.y,mx:xy.x+1,my:xy.y};
   const actual={hp:p.health,x:p.x,y:p.y,mx:m.x,my:m.y};
   observed.push({tick,expected,actual});
   if(!mismatch&&JSON.stringify(expected)!==JSON.stringify(actual))mismatch=observed[observed.length-1];
  }
 }catch(e){mismatch={error:String(e.stack||e)};}finally{Math.random=originalRandom;}
 check('Independent adjacent monster AI action interval and player HP',!mismatch&&observed.length===12,{ticks:observed.length,firstMismatch:mismatch});
}


// M2.16 expanded independent checks: seeded dice, armour, equipment and loot.
const {CombatSystem}=load('systems/CombatSystem.ts');
const {LootSystem}=load('systems/LootSystem.ts');
const {ARMOR_SLOTS,EquipmentSlot}=load('items/EquipmentSlot.ts');
const {WEAPON_DEFINITIONS}=load('data/WeaponConfig.ts');
const {WEARABLE_ARMOR_DEFINITIONS}=load('data/ArmorConfig.ts');
const extraCoverage={weaponCases:0,armourCases:0,equipmentCases:0,lootCases:0};
function silent(fn){const old=console.log;console.log=()=>{};try{return fn();}finally{console.log=old;}}
// Independent weapon damage oracle: compute each die directly from a known
// deterministic stream, then compare against the production CombatSystem.
{
 let mismatch=null;const observations=[];
 const weapons=[{name:'Rusty Sword',dice:{count:1,sides:4,bonus:0}},
                {name:'Iron Sword',dice:{count:2,sides:4,bonus:0}},
                {name:'Steel Sword',dice:{count:3,sides:4,bonus:1}}];
 const originalRandom=Math.random;
 try{
  for(let wi=0;wi<weapons.length;wi++)for(let trial=0;trial<30;trial++){
   const {name,dice}=weapons[wi];const p=new Player(1,1),m=new Monster(2,1,MonsterType.Orc,1);
   const weapon=new Item(name,ItemType.Weapon,{damage:dice});p.addItem(weapon);p.equipItem(weapon);
   const values=Array.from({length:dice.count},(_,i)=>((wi*13+trial*7+i*11)%97+0.5)/97);
   let index=0;Math.random=()=>values[index++%values.length];
   const expectedDamage=p.attackPower+dice.bonus+values.reduce((sum,v)=>sum+Math.floor(v*dice.sides)+1,0);
   const before=m.health;silent(()=>new CombatSystem().attack(p,m));
   const actualDamage=before-m.health;
   const expected=Math.min(before,expectedDamage);
   extraCoverage.weaponCases++;
   if(actualDamage!==expected&&!mismatch)mismatch={weapon:name,trial,expected,actualDamage,values};
  }
 }catch(e){mismatch??={error:String(e.stack||e)};}finally{Math.random=originalRandom;}
 check('Independent randomized weapon dice damage (3 weapons, 90 cases)',!mismatch&&extraCoverage.weaponCases===90,{cases:extraCoverage.weaponCases,firstMismatch:mismatch});
}
// Armour oracle covers all five independently equipped slots and varied
// incoming damage. Checks exact mitigation and summed defense.
{
 let mismatch=null;
 const pieces=ARMOR_SLOTS.map((slot,i)=>new Item('Fixture '+slot,ItemType.Armor,{equipmentSlot:slot,defense:i+1}));
 for(let equipped=0;equipped<=5;equipped++)for(const incoming of [1,2,3,5,8,13,21]){
  const p=new Player(1,1);for(const piece of pieces.slice(0,equipped)){p.addItem(piece);p.equipItem(piece);}
  const defense=equipped*(equipped+1)/2;
  const expectedDamage=Math.max(1,Math.round(incoming*ARMOR_DAMAGE_REDUCTION_SCALE/(ARMOR_DAMAGE_REDUCTION_SCALE+defense)));
  const before=p.health;silent(()=>p.takeDamage(incoming));
  const actualDamage=before-p.health;extraCoverage.armourCases++;
  if((p.defensePower!==defense||actualDamage!==Math.min(before,expectedDamage))&&!mismatch)
   mismatch={equipped,incoming,expectedDefense:defense,actualDefense:p.defensePower,expectedDamage,actualDamage};
 }
 check('Independent five-slot armour sum and mitigation',!mismatch&&extraCoverage.armourCases===42,{cases:extraCoverage.armourCases,firstMismatch:mismatch});
}
// Equipment upgrade oracle: weak/strong weapons, same-slot armour replacement,
// independent armour slots and inventory handback of replaced equipment.
{
 let mismatch=null;const p=new Player(1,1);
 const w1=new Item('Weak sword',ItemType.Weapon,{damage:{count:1,sides:4,bonus:0}});
 const w2=new Item('Strong sword',ItemType.Weapon,{damage:{count:2,sides:6,bonus:0}});
 const w3=new Item('Weaker sword',ItemType.Weapon,{damage:{count:1,sides:3,bonus:0}});
 for(const w of [w1,w2,w3]){p.addItem(w);p.equipIfBetter(w);extraCoverage.equipmentCases++;}
 if(p.equippedWeapon!==w2||!p.inventory.includes(w1)||!p.inventory.includes(w3)||p.inventory.includes(w2))mismatch={stage:'weapons',equipped:p.equippedWeapon?.name,inventory:p.inventory.map(i=>i.name)};
 for(let i=0;i<ARMOR_SLOTS.length;i++){
  const slot=ARMOR_SLOTS[i];const weak=new Item('Weak '+slot,ItemType.Armor,{equipmentSlot:slot,defense:1});
  const strong=new Item('Strong '+slot,ItemType.Armor,{equipmentSlot:slot,defense:3});
  const lesser=new Item('Lesser '+slot,ItemType.Armor,{equipmentSlot:slot,defense:2});
  for(const item of [weak,strong,lesser]){p.addItem(item);p.equipIfBetter(item);extraCoverage.equipmentCases++;}
  if((p.getEquippedArmor(slot)!==strong||!p.inventory.includes(weak)||!p.inventory.includes(lesser))&&!mismatch)mismatch={stage:slot,equipped:p.getEquippedArmor(slot)?.name};
 }
 if(p.defensePower!==15&&!mismatch)mismatch={stage:'defense',expected:15,actual:p.defensePower};
 check('Independent equipment upgrades and all five armour slots',!mismatch&&extraCoverage.equipmentCases===18,{cases:extraCoverage.equipmentCases,firstMismatch:mismatch});
}
// Loot oracle with deterministic random stream. Gold and item roll independent;
// force no-item cases so that only the two probability draws are consumed.
{
 const originalRandom=Math.random;let mismatch=null;
 try{
  const configs=[{type:MonsterType.Rat,chance:.2,min:1,max:3},{type:MonsterType.Goblin,chance:.4,min:3,max:12},{type:MonsterType.Orc,chance:.6,min:10,max:25}];
  for(const config of configs)for(let i=0;i<60;i++){
   const goldRoll=(i+.5)/60,amountRoll=((i*19)%60+.5)/60,itemRoll=.5;
   const sequence=[goldRoll,amountRoll,itemRoll];let at=0;
   // gold amount is only consumed when gold chance succeeds
   Math.random=()=>{if(at===0)return sequence[at++];if(at===1&&goldRoll>=config.chance){at++;return itemRoll;}return sequence[at++];};
   const actual=new LootSystem().generateLoot(1,config.type);
   const expectedGold=goldRoll<config.chance?config.min+Math.floor(amountRoll*(config.max-config.min+1)):0;
   extraCoverage.lootCases++;
   if((actual.gold!==expectedGold||actual.items.length!==0)&&!mismatch)mismatch={type:config.type,i,expectedGold,actualGold:actual.gold,items:actual.items.length};
  }
 }catch(e){mismatch??={error:String(e.stack||e)};}finally{Math.random=originalRandom;}
 check('Independent seeded loot gold probabilities and amounts',!mismatch&&extraCoverage.lootCases===180,{cases:extraCoverage.lootCases,firstMismatch:mismatch});
}
// Verify generated equipment is eligible for the requested depth and that
// every generated item has a valid slot/dice specification.
{
 const originalRandom=Math.random;let mismatch=null,cases=0;
 try{
  Math.random=rand(seed^0xD00D1234);
  const loot=new LootSystem();
  for(const depth of [1,3,6,10,20])for(let i=0;i<100;i++){
   const item=loot.generateItem(depth);cases++;
   if(item.type===ItemType.Weapon){
    const allowed=WEAPON_DEFINITIONS.find(d=>d.name===item.name&&depth>=d.minDepth&&depth<=d.maxDepth);
    if((!allowed||!allowed.damageOptions.some(d=>JSON.stringify(d)===JSON.stringify(item.damage)))&&!mismatch)mismatch={depth,item:item.name,damage:item.damage};
   }else{
    const allowed=WEARABLE_ARMOR_DEFINITIONS.find(d=>d.name===item.name&&depth>=d.minDepth&&depth<=d.maxDepth&&d.slot===item.equipmentSlot&&d.defense===item.defense);
    if(!allowed&&!mismatch)mismatch={depth,item:item.name,slot:item.equipmentSlot,defense:item.defense};
   }
  }
 }catch(e){mismatch??={error:String(e.stack||e)};}finally{Math.random=originalRandom;}
 check('Generated equipment respects depth and item definitions',!mismatch&&cases===500,{cases,firstMismatch:mismatch});
}

const report={milestone:'M2.16',status:checks.every(c=>c.status==='PASS')?'PARTIAL PASS — NOT FULL GAME PARITY':'FAIL',seed,runs,depth,passed:checks.filter(c=>c.status==='PASS').length,failed:checks.filter(c=>c.status==='FAIL').length,checks,observations:{moves:moveCount,kills:killCount,equipmentChanges:gearCount,expandedCases:extraCoverage},coverage:{independentMovementOracle:'TESTED',simulatorMoveCheckpointReconciliation:'TESTED',independentCombatState:'CONTROLLED FIXTURE',independentMonsterState:'ADJACENT FIXTURE',independentLootAndEquipmentState:'DROP/PICKUP FIXTURE; EQUIPMENT NOT INDEPENDENTLY VERIFIED',randomizedWeaponDamage:'CONTROLLED FIXTURE',fiveSlotArmor:'CONTROLLED FIXTURE',equipmentUpgrades:'CONTROLLED FIXTURE',lootGeneration:'CONTROLLED FIXTURE',fullGameLoadLevel:'NOT TESTED'}};
fs.writeFileSync(path.join(out,'report.json'),JSON.stringify(report,null,2)+'\n');
fs.writeFileSync(path.join(out,'README.txt'),'M2.16 independent controlled checks for movement, combat, monster AI, loot generation, randomized weapon damage, five-slot armour, and equipment upgrades. Full bot-to-Game parity remains unverified.\n');
const archive=out+'.zip';let z;
if(process.platform==='win32'){const q=s=>s.replace(/'/g,"''");z=cp.spawnSync('powershell.exe',['-NoProfile','-Command',`Compress-Archive -Path '${q(path.join(out,'*'))}' -DestinationPath '${q(archive)}' -Force`],{encoding:'utf8'});}
else z=cp.spawnSync('python3',['-c','import os,sys,zipfile; d,z=sys.argv[1:]; a=zipfile.ZipFile(z,"w",zipfile.ZIP_DEFLATED); [(a.write(os.path.join(r,f),os.path.relpath(os.path.join(r,f),d))) for r,_,files in os.walk(d) for f in files]; a.close()',out,archive],{encoding:'utf8'});
if(z.status!==0||!fs.existsSync(archive))throw Error('Could not create ZIP: '+(z.stderr||''));
console.log(JSON.stringify({status:report.status,passed:report.passed,failed:report.failed,coverage:report.coverage},null,2));console.log('UPLOAD THIS FILE: '+archive);if(report.failed)process.exitCode=1;
