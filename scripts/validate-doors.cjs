'use strict';
if(require.main===module)require('./validation/console-status.cjs').installValidationConsole(__filename);
const assert=require('node:assert/strict');
const {createRuntime,modules}=require('./survival/headless-runtime.cjs');
const {TileType,VisibilityState}=modules;
const {DungeonLevel}=require('../src/dungeon/DungeonLevel.ts');
const {Player}=require('../src/entities/Player.ts');
const {MovementSystem}=require('../src/systems/MovementSystem.ts');
const {VisibilitySystem}=require('../src/systems/VisibilitySystem.ts');
const {PathfindingSystem}=require('../src/systems/PathfindingSystem.ts');
const {PlayerNavigationSystem}=require('../src/systems/PlayerNavigationSystem.ts');
const {canWalkAt}=require('../src/systems/StairCollision.ts');
const {changeAdjacentDoor,canPlanPlayerStep}=require('../src/systems/DoorSystem.ts');
const {traceDeviceProjection}=require('../src/systems/OriginalDeviceProjection.ts');
const {traceOriginalProjection}=require('../src/systems/OriginalProjection.ts');
const {OriginalRangedCombat}=require('../src/systems/OriginalRangedCombat.ts');
const {PlayerActionClock}=require('../src/systems/PlayerActionClock.ts');
const {createOriginalRangedItem}=require('../src/data/OriginalRangedKinds.ts');
const level=new DungeonLevel(12,7,1),p=new Player(3,3),target={x:4,y:3},far={x:8,y:3};
for(let x=1;x<11;x++){level.setTileType(x,3,TileType.Floor);level.getTile(x,3).visibility=VisibilityState.Visible;}
level.setTileType(4,3,TileType.DoorClosed);const door=level.getTile(4,3);door.permanentlyLit=true;door.naturalRoomLight=true;
const movement=new MovementSystem(level),sight=new VisibilitySystem(level),paths=new PathfindingSystem(level),nav=new PlayerNavigationSystem(level);
const clear=()=>false;
assert(door.isDoor);assert(!canWalkAt(level,4,3));assert(canPlanPlayerStep(level,4,3));assert(!movement.move(p,1,0));
assert(sight.hasLineOfSight(3,3,4,3));assert(!sight.hasLineOfSight(3,3,8,3));
assert.deepEqual(paths.findNextStep(p,far),target);assert.equal(paths.findPath(p,far,new Set()).length,5);assert.equal(paths.findPathWithin(p,far),undefined);
const bolt={shape:'bolt',element:'FIRE',damage:10,range:9,radius:0},ball={...bolt,shape:'ball',radius:2};
assert(!traceDeviceProjection(level,p,far,bolt,[]).path.some(t=>t.x>4));assert(!traceDeviceProjection(level,p,far,ball,[]).cells.some(t=>t.x>4));assert(!traceOriginalProjection(level,p,far,bolt,[]).path.some(t=>t.x>=4));
const shooter=new Player(3,3),clock=new PlayerActionClock(),events=[],ranged=new OriginalRangedCombat(e=>events.push(e));
for(const id of [73,78]){const i=createOriginalRangedItem(id);assert(shooter.addItem(i));assert(shooter.equipItem(i));}
assert(ranged.fire(shooter,clock,far,()=>0));ranged.worldStep(level,shooter,[],()=>{},()=>{},()=>0);assert.equal(events.at(-1).reason,'wall');
assert(!changeAdjacentDoor(level,p,far,true,clear));assert(!changeAdjacentDoor(level,p,target,false,clear));assert(!changeAdjacentDoor(level,p,target,true,()=>true));
assert(!nav.followDestination(p,[],far,(dx,dy)=>assert(changeAdjacentDoor(level,p,{x:p.x+dx,y:p.y+dy},true,clear)),()=>level));
assert.equal(p.x,3);assert.equal(door.type,TileType.DoorOpen);assert(door.permanentlyLit&&door.naturalRoomLight);assert.equal(door.visibility,VisibilityState.Visible);
assert(sight.hasLineOfSight(3,3,8,3));assert(canWalkAt(level,4,3));assert(paths.findPathWithin(p,far));assert(traceDeviceProjection(level,p,far,bolt,[]).path.some(t=>t.x===8));
assert(movement.move(p,1,0));assert(!changeAdjacentDoor(level,p,target,false,clear));assert(movement.move(p,1,0));assert(!changeAdjacentDoor(level,p,target,false,()=>true));assert(changeAdjacentDoor(level,p,target,false,clear));assert(!canWalkAt(level,4,3));
const town=new DungeonLevel(8,8,0),arena=new DungeonLevel(8,8,1,'courtyard');for(const l of [town,arena]){l.setTileType(4,3,TileType.DoorClosed);assert(!changeAdjacentDoor(l,{x:3,y:3},target,true,clear));assert(!canWalkAt(l,4,3));}
town.setTileType(4,3,TileType.StairsDown);assert(canWalkAt(town,4,3));level.setTileType(4,3,TileType.StairsDown);assert(!canWalkAt(level,4,3));
console.log('PASS closed/open collision, LOS, bolt/ball/ranged obstruction, player route, monster path, occupancy, lighting and stair/town isolation');
// Exercise actual Game keyboard actions on a controlled ordinary-dungeon fixture.
const r=createRuntime(123);try{
 const g=r.game,player=g.player,l=g.level;assert(l.depth>0);g.monsterRenderers.clear();g.monsters.splice(0);g.originalPressure=null;g.treasureChestSystem.clear();g.groundItemSystem.clear();
 player.x=20;player.y=20;g.playerRenderer.updatePosition();g.playerActionClock.reset();
 for(let y=18;y<=22;y++)for(let x=18;x<=25;x++){l.setTileType(x,y,y===20?TileType.Floor:TileType.Wall);l.getTile(x,y).visibility=VisibilityState.Visible;}
 const t=l.getTile(21,20);l.setTileType(21,20,TileType.DoorClosed);g.refreshLightVisibility();
 r.tap('ArrowRight');r.tick(1);assert.equal(t.type,TileType.DoorOpen);assert.equal(player.x,20);assert(!g.playerActionClock.isReady);
 r.tap('c');assert.equal(t.type,TileType.DoorOpen);r.tick(25);assert(g.playerActionClock.isReady);
 r.tap('c');assert.equal(t.type,TileType.DoorClosed);assert(!g.playerActionClock.isReady);assert.equal(player.x,20);r.tick(25);
 // Closed door opens on the first action; entering requires a second action.
 r.tap('ArrowRight');r.tick(1);assert.equal(t.type,TileType.DoorOpen);assert.equal(player.x,20);r.tick(25);
 r.tap('ArrowRight');r.tick(1);assert.equal(player.x,21);assert(!g.playerActionClock.isReady);r.tick(25);r.tap('c');assert.equal(t.type,TileType.DoorOpen);assert(g.playerActionClock.isReady);
 r.tap('ArrowRight');r.tick(26);assert.equal(player.x,22);g.groundItemSystem.dropLoot(21,20,{gold:1,items:[]});r.tap('c');assert.equal(t.type,TileType.DoorOpen);assert(g.playerActionClock.isReady);
 g.groundItemSystem.clear();r.tap('c');assert.equal(t.type,TileType.DoorClosed);assert(!g.playerActionClock.isReady);
 console.log('PASS real keyboard opening, separate action debt, closing, cooldown, own-tile protection and floor-loot obstruction');
}finally{r.dispose();}
