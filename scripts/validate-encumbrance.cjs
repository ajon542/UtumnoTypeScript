'use strict';
if(require.main===module)require('./validation/console-status.cjs').installValidationConsole(__filename);
const assert=require('node:assert/strict');
const {createRuntime}=require('./survival/headless-runtime.cjs');
const {originalEncumbrance,ORIGINAL_STR_WEIGHT}=require('../src/systems/OriginalEncumbrance.ts');
const {PlayerActionClock}=require('../src/systems/PlayerActionClock.ts');
const {warriorAttackIntervalMs}=require('../src/systems/OriginalWarriorMelee.ts');
const {characterSummary}=require('../src/rendering/CharacterSummary.ts');
const {ARENA_ITEMS,exportArenaProfile,applyArenaProfile}=require('../src/systems/ArenaProfile.ts');
assert.deepEqual(ORIGINAL_STR_WEIGHT,Array.from({length:38},(_,i)=>Math.min(30,i+5)));
for(let s=0;s<38;s++){
 const ref=ORIGINAL_STR_WEIGHT[s]*100;
 for(let n=1;n<=10;n++){
  const threshold=ref/2+n*ref/10;
  assert.equal(originalEncumbrance(threshold-1,s).penalty,n-1);
  assert.equal(originalEncumbrance(threshold,s).penalty,n);
 }
}
for(const [w,penalty,speed] of [[635,0,110],[1150,0,110],[1379,0,110],[1380,1,109],[1610,2,108],[2300,5,105]]){
 const e=originalEncumbrance(w,18);assert.equal(e.reference,2300);assert.equal(e.penalty,penalty);assert.equal(e.speed,speed);
}
assert.equal(originalEncumbrance(1610,18,true).speed,118);
assert.equal(originalEncumbrance(1610,18,false,true).speed,98);
assert.equal(originalEncumbrance(1610,18,true,true).speed,108);
console.log('PASS all 38 STR entries, 380 exact speed-penalty boundaries, haste and slow composition');
const r=createRuntime(42,{startInTown:true});
try{
 const g=r.game,p=g.player,clock=g.playerActionClock;
 for(const item of [...p.inventory].filter(i=>i.type!==2&&i.equipmentSlot!=='light'))p.equipItem(item);
 assert.equal(p.carriedWeight,635);r.tick();assert.equal(clock.moveActionMs,300);
 const food=p.inventory.find(i=>i.originalKindId===21);const extra=require('../src/items/ItemFactory.ts').cloneStockItem(food);extra.quantity=94;assert(p.addItem(extra));assert.equal(food.quantity,99);
 assert.equal(p.carriedWeight,1575);r.tick();assert.equal(p.encumbrance.penalty,1);assert.equal(clock.moveActionMs,3000/9);
 const heavy=ARENA_ITEMS.find(i=>i.id==='original:116').create();assert(p.addItem(heavy));r.tick();
 const state=p.encumbrance;assert(state.penalty>=2);const moveMs=clock.moveActionMs;assert(moveMs>300);
 assert(Math.abs(characterSummary(p).movementRate-1000/moveMs)<1e-8);assert.equal(r.progressionObservation().encumbrance.speed,state.speed);
 // Real runtime movement through the keyboard, with actual shared debt and tween.
 const o=r.progressionObservation();const moves=[[1,0,'Numpad6'],[-1,0,'Numpad4'],[0,1,'Numpad2'],[0,-1,'Numpad8']];
 const walk=moves.find(([dx,dy])=>o.tiles[o.y+dy]?.[o.x+dx]==='.');assert(walk);
 r.tap(walk[2].slice(-1).toLowerCase(),walk[2]);r.tick();assert.equal(p.x,o.x+walk[0]);assert.equal(p.y,o.y+walk[1]);assert(Math.abs(clock.waitMs-moveMs)<1e-8);
 assert(!clock.tryAttack(p.equippedWeapon,p.strengthIndex,p.dexterityIndex));
 r.tick(180);assert(clock.isReady);
 // Same shared clock for melee and stairs; no changes to source energy cost.
 assert(clock.tryAttack(p.equippedWeapon,p.strengthIndex,p.dexterityIndex));assert.equal(clock.waitMs,warriorAttackIntervalMs(p.equippedWeapon,state.speed,p.strengthIndex,p.dexterityIndex));assert(!clock.tryMove());r.tick(180);
 assert(clock.tryStairs());assert.equal(clock.waitMs,moveMs);r.tick(180);
 // Actual ground drop and weight update while inventory menu is paused.
 r.tap('i');assert(g.hud.isInventoryOpen);assert(g.groundItemSystem.dropItem(p,heavy));r.tick();assert.equal(p.encumbrance.penalty,1);assert.equal(clock.moveActionMs,3000/9);r.tap('Escape');
 const initialIndex=p.strengthIndex;p.strengthIndex=15;r.tick();assert(p.encumbrance.penalty>1);p.strengthIndex=initialIndex;r.tick();assert.equal(p.encumbrance.penalty,1);
 // Reduce weight via the same inventory removal path; active action debt is not reset.
 assert(clock.tryMove());const debt=clock.waitMs;assert(p.removeItem(food));r.tick();assert(clock.waitMs>0&&clock.waitMs<debt);
 for(let i=0;i<30;i++)assert(p.removeItem(food));r.tick(60);assert.equal(p.encumbrance.penalty,0);assert.equal(clock.moveActionMs,300);
 assert(g.groundItemSystem.listItems().some(i=>i.loot.items.includes(heavy)));
 console.log('PASS real runtime carry/drop, keyboard movement debt, melee/stairs, STR changes, HUD/observation and restored speed');
}finally{r.dispose();}
