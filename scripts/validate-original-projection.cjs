'use strict';
if (require.main === module) require('./validation/console-status.cjs').installValidationConsole(__filename);
const assert = require('node:assert/strict');
const fs = require('node:fs');
const ts = require('typescript');
const { createRuntime } = require('./survival/headless-runtime.cjs');
require.extensions['.ts'] = (mod, filename) => mod._compile(ts.transpileModule(fs.readFileSync(filename,'utf8'), {
    fileName: filename, compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 }
}).outputText, filename);
const { DungeonLevel } = require('../src/dungeon/DungeonLevel.ts');
const { TileType } = require('../src/dungeon/Tile.ts');
const { Player } = require('../src/entities/Player.ts');
const { Monster, MonsterType } = require('../src/entities/Monster.ts');
const { MONSTER_DEFINITIONS } = require('../src/data/MonsterConfig.ts');
const { getMonsterCapability } = require('../src/data/OriginalMonsterCapabilities.ts');
const { tryOriginalMonsterSpell } = require('../src/systems/OriginalMonsterSpells.ts');
const { NEW_PROJECTION_SPELLS, originalProjectionSpell: spec, traceOriginalProjection: trace,
    applyOriginalProjectionToPlayer: hitPlayer, applyOriginalProjectionToMonster: hitMonster,
    resolveOriginalMonsterProjection: resolve } = require('../src/systems/OriginalProjection.ts');
const min = () => 0, max = () => 0.99999;
const grid = () => { const l = new DungeonLevel(20,20,9); for(let y=1;y<19;y++) for(let x=1;x<19;x++) l.setTileType(x,y,TileType.Floor); return l; };
const durable = (x,y) => { const p = new Player(x,y); p.maxHealth=1000; p.health=1000; return p; };
const quiet = fn => { const log=console.log; console.log=()=>{}; try {return fn();} finally {console.log=log;} };
for(const spell of NEW_PROJECTION_SPELLS) assert.equal(getMonsterCapability('spell',spell).status,'partial');
assert.equal(spec('ARROW_1',100,6,false,min).damage,1);
assert.equal(spec('ARROW_1',100,6,false,max).damage,6);
assert.equal(spec('BO_COLD',100,10,false,min).damage,9);
assert.equal(spec('BO_COLD',100,10,false,max).damage,51);
assert.equal(spec('BA_POIS',100,10,false,min).damage,12);
assert.equal(spec('BA_POIS',100,10,false,max).damage,24);
for(const e of ['ACID','ELEC','FIRE','COLD','POIS']) {
    assert.equal(spec('BR_'+e,110,9,false,()=>{throw Error('unexpected RNG');}).damage,36);
    assert.equal(spec('BR_'+e,20,9,false,min).damage,6);
    assert.equal(spec('BR_'+e,9000,9,false,min).damage,e==='POIS'?800:1600);
}
for(const e of ['LITE','DARK']) { assert.equal(spec('BR_'+e,200,10,false,min).damage,33); assert.equal(spec('BR_'+e,9000,10,false,min).damage,400); }
assert.equal(spec('BR_FIRE',110,9,true,min).radius,3);
console.log('PASS ten spell formulas, current-HP scaling, caps, radius and RNG');
{
    const level=grid(), from={x:3,y:5}, target={x:8,y:5}, blocker={x:5,y:5};
    const bolt=spec('ARROW_1',10,6,false,max), ball=spec('BA_POIS',10,10,false,max);
    assert.deepEqual(trace(level,from,target,bolt,[blocker,target]).impact,blocker);
    const g=trace(level,from,target,ball,[blocker,target]);
    assert.deepEqual(g.impact,target); assert(g.cells.some(c=>c.x===9&&c.y===6&&c.distance===1));
    assert(!g.cells.some(c=>c.x===10&&c.y===7));
    level.setTileType(9,5,TileType.Wall);
    assert(!trace(level,from,target,ball,[]).cells.some(c=>c.x===10&&c.y===5));
    level.setTileType(6,5,TileType.Wall);
    assert.deepEqual(trace(level,from,target,ball,[]).impact,{x:5,y:5});
    assert.deepEqual(trace(level,from,target,bolt,[]).impact,{x:5,y:5});
    level.setTileType(4,5,TileType.Wall); assert.equal(trace(level,from,target,bolt,[]).impact,null);
    assert.equal(trace(grid(),from,{x:17,y:5},bolt,[]).path.length,9);
}
console.log('PASS creature interception, wall clipping, blast occlusion, distance and range');
quiet(()=>{
    const p=durable(1,1);
    assert.equal(hitPlayer(p,'FIRE',36,0,min),36);
    p.statusDefenses.fireResistance=true; assert.equal(hitPlayer(p,'FIRE',36,0,min),12);
    p.fireOppositionRemainingMs=1000; assert.equal(hitPlayer(p,'FIRE',36,0,min),4);
    p.statusDefenses.fireImmunity=true; assert.equal(hitPlayer(p,'FIRE',36,0,min),0);
    assert.equal(hitPlayer(p,'ARROW',11,2,min),3);
    assert.equal(hitPlayer(p,'POIS',24,0,min),24); assert(p.poisonRemainingMs>0);
    p.poisonRemainingMs=0; p.statusDefenses.poisonResistance=true; p.statusDefenses.poisonOpposition=true;
    assert.equal(hitPlayer(p,'POIS',24,0,min),3); assert.equal(p.poisonRemainingMs,0);
    assert.equal(hitPlayer(p,'LITE',33,0,min),33); assert(p.isBlind);
    p.blindnessRemainingMs=0; p.statusDefenses.darkResistance=true;
    assert.equal(hitPlayer(p,'DARK',33,0,min),18); assert(!p.isBlind);
    p.statusDefenses.darkResistance=false; p.statusDefenses.blindnessResistance=true;
    assert.equal(hitPlayer(p,'DARK',33,0,min),33); assert(!p.isBlind);
});
console.log('PASS shared elemental mitigation, temporary opposition, poison and blindness');
quiet(()=>{
    const level=grid(), p=durable(8,5), caster=new Monster(3,5,MonsterType.NoviceMage), victim=new Monster(5,5,MonsterType.Jackal);
    victim.health=20; victim.originalSleep=20;
    resolve(level,caster,p,[caster,victim],spec('ARROW_1',10,6,false,max),max);
    assert.equal(victim.health,14); assert.equal(victim.originalSleep,0); assert.equal(p.health,1000);
    victim.x=7; victim.health=20; const before=caster.health;
    resolve(level,caster,p,[caster,victim],spec('BR_FIRE',36,9,false,min),min);
    assert.equal(p.health,988); assert.equal(victim.health,14); assert.equal(caster.health,before);
    const uniqueType=Object.entries(MONSTER_DEFINITIONS).find(([,r])=>r.originalFlags?.includes('UNIQUE'))[0];
    const unique=new Monster(1,1,Number(uniqueType)); hitMonster(unique,'ARROW',100000,0,min); assert.equal(unique.health,1); assert(!unique.isDead);
    const immuneType=Object.entries(MONSTER_DEFINITIONS).find(([,r])=>r.originalFlags?.includes('IM_POIS'))[0];
    const immune=new Monster(1,1,Number(immuneType)); immune.health=100; assert.equal(hitMonster(immune,'POIS',90,0,min),10);
    const race=MONSTER_DEFINITIONS[caster.type], previous=race.originalSpells;
    try { race.originalSpells=['ARROW_1']; victim.x=5; victim.health=20;
        assert(tryOriginalMonsterSpell(caster,p,level,[caster,victim],min)); assert.equal(victim.health,19); assert.equal(p.health,988);
    } finally {race.originalSpells=previous;}
});
console.log('PASS collateral damage, wake-up, unique protection and real spell dispatch');
quiet(()=>{
    const r=createRuntime(42);
    try {
        const game=r.game, victim=game.monsters.find(m=>!m.isDead), before=game.player.experience;
        assert(victim); const list=game.monsters; let dropped=0;
        const drop=game.groundItemSystem.drop; game.groundItemSystem.drop=(m,depth)=>{assert.equal(m,victim); assert.equal(depth,game.depth); dropped++;};
        const update=game.monsterSystem.update; game.monsterSystem.update=()=>victim.takeDamage(victim.health);
        try {game.updateMonsters();} finally {game.monsterSystem.update=update; game.groundItemSystem.drop=drop;}
        assert.equal(dropped,1); assert.strictEqual(game.monsters,list); assert(!list.includes(victim)); assert.equal(game.player.experience,before);
    } finally {r.dispose();}
});
console.log('PASS production collateral death cleanup and no XP award');
