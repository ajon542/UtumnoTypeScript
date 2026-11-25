'use strict';
const assert=require('node:assert/strict');
const {createRuntime,modules}=require('./survival/headless-runtime.cjs');
const {ArenaSession,MonsterType}=modules;
const r=createRuntime(31,{dungeonSeed:12345,depth:1});
const normal=r.game,normalPlayer=normal.player,arena=new ArenaSession(normal,r.app);
const original=JSON.stringify(r.observe(true).player),log=console.log,info=console.info,debug=console.debug;
try {
    console.log=console.info=console.debug=()=>{};
    const dungeonProfile=JSON.parse(JSON.stringify(normal.exportArenaPlayer()));
    assert.equal(dungeonProfile.level,normalPlayer.level);assert.equal(JSON.stringify(r.observe(true).player),original);
    arena.enter(10,12345);let g=arena.currentGame;
    g.configureArenaPlayer(10,null,{str:48,dex:38},{fireResistance:true,savingThrowPercent:25});
    g.giveArenaItem('original:34',1,true);g.giveArenaItem('original:116',1,true);
    const consumable=modules.ORIGINAL_CONSUMABLE_KINDS.find(k=>k.name.includes('Cure Light Wounds'));assert(consumable);
    g.giveArenaItem('original:'+consumable.id,3,false);
    g.player.equippedWeapon.toHit+=4;g.player.equippedWeapon.damage.bonus+=3;
    const p=JSON.parse(JSON.stringify(g.exportArenaPlayer()));
    assert.equal(p.weapon.name,'Broadsword');assert.equal(p.weapon.toHit,4);assert.equal(p.weapon.damage.bonus,3);
    assert(p.armour.some(a=>a.originalKindId===116));assert(p.inventory.some(i=>i.originalKindId===consumable.id&&i.quantity>=3));
    const scenario={version:1,depth:10,seed:12345,player:p,encounter:{type:MonsterType.BabyRedDragon,quantity:1,distance:4,sleeping:false,companions:false,startingHP:95}};
    const malformed=JSON.parse(JSON.stringify(scenario));malformed.player.armour.push(malformed.player.armour[0]);
    assert.throws(()=>arena.loadScenario(malformed),/armour slots/);assert.equal(arena.currentGame,g);assert.equal(g.suspended,false);
    assert.equal(arena.loadScenario(scenario),1);g=arena.currentGame;assert.deepEqual(JSON.parse(JSON.stringify(g.exportArenaPlayer())),p);
    assert.equal(g.monsters[0].health,95);assert.equal(g.player.statusDefenses.fireResistance,true);
    log('PASS equipment grant, exact enchanted loadout and stack round-trip, invalid import leaves original arena intact');
    const play=()=>{r.tick(300);r.tap('d');r.tick(300);r.tick(1200);return JSON.stringify({state:arena.currentGame.arenaState(),log:arena.currentGame.arenaTelemetry.export()});};
    const a=play();let stats=g.arenaTelemetry.summary();assert(stats.events>1);assert(stats.damageReceived>0);assert(stats.counts['monster-energy-action']>0);assert(g.arenaTelemetry.export().events.some(e=>e.kind==='spell'||e.kind==='monster-hit'));
    assert.equal(arena.loadScenario(scenario),1);g=arena.currentGame;const b=play();assert.equal(a,b);
    log('PASS deterministic scenario replay with structured combat and damage events');
    const hp=g.player.health;g.arenaTelemetry.reset();assert.equal(g.arenaTelemetry.summary().events,0);assert.equal(g.player.health,hp);
    arena.exit();assert.equal(normal.player,normalPlayer);assert.equal(JSON.stringify(r.observe(true).player),original);assert(!normal.arenaTelemetry);
    // Import a normal-character export without changing or transferring any actual item objects.
    arena.loadScenario({...scenario,player:dungeonProfile});
    assert.deepEqual(JSON.parse(JSON.stringify(arena.currentGame.exportArenaPlayer())),dungeonProfile);
    assert(arena.currentGame.player.inventory.every(i=>!normalPlayer.inventory.includes(i)));
    arena.exit();assert.equal(JSON.stringify(r.observe(true).player),original);
    log('PASS telemetry reset, normal-character loadout copy and runtime isolation');
}finally{arena.exit();console.log=log;console.info=info;console.debug=debug;r.dispose();}
