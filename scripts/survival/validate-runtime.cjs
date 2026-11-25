'use strict';
const assert = require('node:assert/strict');
const { createRuntime, modules } = require('./headless-runtime.cjs');
const { createCautiousPolicy } = require('./cautious-policy.cjs');
// Fixtures may inspect internal state; the bot itself never receives it.
function scenario() {
    const r = createRuntime(42);
    try {
        const initial = r.observe();
        assert.equal(initial.depth, 1);
        assert.equal(initial.gold, 100);
        assert.equal(initial.hp, 19);
        assert.equal(initial.weapon, null);
        assert.equal(initial.inventory.length, 5);
        assert(initial.tiles.some(row => row.includes('?')));
        const player = r.game.player;
        r.tap('i');
        assert(r.observe().inventoryOpen);
        r.tap('1'); r.tap('1'); r.tap('1');
        assert.equal(r.observe().weapon, 'Broadsword');
        assert.equal(r.observe().armour, 'Chain Mail');
        assert.equal(Object.values(player.equippedArmorSlots).length, 2);
        r.tick(60);
        assert.equal(r.observe().hp, initial.hp);
        r.tap('i');
        r.tap('e');
        assert.equal(r.observe().depth, 0);
        r.tick(30);
        r.tap('e');
        assert.equal(r.observe().depth, 1);
        assert.strictEqual(r.game.player, player);
        assert.equal(r.observe().gold, 100);
        r.tick(30);
        // Test fixture: give one mystery potion using the real item factory.
        const kind = modules.ORIGINAL_CONSUMABLE_KINDS.find(k => k.name === 'Potion of Heroism');
        const potion = modules.createOriginalConsumable(kind);
        player.addItem(potion);
        const unknown = r.observe().inventory[0];
        assert(!unknown.known && !('effect' in unknown));
        assert(!unknown.name.includes('Heroism'));
        r.tap('i'); r.tap('1');
        assert.equal(r.observe().maxHp, 29);
        assert(!r.observe().inventoryOpen);
        assert(!player.inventory.includes(potion));
        assert(r.game.itemIdentification.isKnown(potion));
        const remaining = player.heroismRemainingMs;
        r.tap('i'); r.tick(120);
        assert.equal(player.heroismRemainingMs, remaining, 'Open inventory must pause effect timers');
        r.tap('i'); r.tick(30);
        assert(player.heroismRemainingMs < remaining);
        // Use actual diagonal keypad input and the production tick callback.
        const from = r.observe();
        const directions = [[-1,-1,'Numpad7'],[1,-1,'Numpad9'],[-1,1,'Numpad1'],[1,1,'Numpad3']];
        const d = directions.find(([dx,dy]) => from.tiles[from.y+dy]?.[from.x+dx] === '.' &&
            r.game.movementSystem.canMoveFrom(from.x,from.y,dx,dy) &&
            !r.game.monsters.some(m => !m.isDead && m.x===from.x+dx && m.y===from.y+dy) &&
            !r.game.treasureChestSystem.getChestAt(from.x+dx,from.y+dy) &&
            !r.game.playerPathTouchesMonster({x:from.x,y:from.y},{x:from.x+dx,y:from.y+dy}) &&
            !r.game.monsterRenderers.crossesMovingMonster({x:from.x,y:from.y},{x:from.x+dx,y:from.y+dy}));
        assert(d, 'Fixture must offer a safe diagonal');
        r.tap(d[2].slice(-1),d[2]); r.tick();
        assert.equal(r.observe().x,from.x+d[0]);
        assert.equal(r.observe().y,from.y+d[1]);
        assert(r.game.playerRenderer.isMovementTweenActive);
        r.tick(30);
        assert(!r.game.playerRenderer.isMovementTweenActive);
        r.tick(1000);
        assert.equal(r.observe().maxHp,19);
        return r.observe();
    } finally { r.dispose(); }
}
// A fixed dungeon must match the real export, independent of the gameplay seed.
function seededScenario(depth,dungeonSeed,gameplaySeed) {
    const r=createRuntime(gameplaySeed,{depth,dungeonSeed});
    try {
        const initial=r.observe();
        assert.equal(initial.depth,depth);
        assert.equal(initial.seed,dungeonSeed);
        assert.equal(initial.gold,100);
        assert.equal(initial.level,1);
        const snapshot=r.snapshotLevel();
        const expected=r.run(()=>modules.generateLevelExport(depth,dungeonSeed));
        assert.deepEqual(snapshot,expected,'Runtime contents must match the seeded export');
        return snapshot;
    } finally { r.dispose(); }
}
// Controlled fixtures test decisions independently of the benchmark (where
// consumables may remain unidentified throughout a short run).
function cautiousScenario() {
    const E=modules.ConsumableEffect;
    const state={depth:1,seed:42,frames:0,x:3,y:3,hp:5,maxHp:20,
        tiles:['#######','#.....#','#.....#','#.....#','#.....#','#.....#','#######'],
        monsters:[],chests:[],loot:[],inventory:[],poisonMs:0};
    const healing={index:0,known:true,effect:E.CureLight};
    assert.deepEqual(createCautiousPolicy()({...state,inventory:[healing]}),{kind:'use',index:0,reason:'heal'});
    assert.equal(createCautiousPolicy()({...state,inventory:[{index:0,known:false,name:'Pink Potion'}]}).reason,'recover');
    assert.equal(createCautiousPolicy()({...state,poisonMs:1000,inventory:[{index:0,known:true,effect:E.NeutralizePoison}]}).reason,'treat poison');
    assert.equal(createCautiousPolicy()({...state,afraid:true,inventory:[{index:0,known:true,effect:E.Boldness}]}).reason,'treat fear');
    const threat={x:4,y:3,hp:20};
    assert.equal(createCautiousPolicy()({...state,monsters:[threat],inventory:[{index:0,known:true,effect:E.PhaseDoor}]}).reason,'emergency escape');
    assert.equal(createCautiousPolicy()({...state,monsters:[threat],blind:true,inventory:[{index:0,known:true,effect:E.PhaseDoor}]}).reason,'retreat');
    assert.equal(createCautiousPolicy()({...state,monsters:[threat]}).reason,'retreat');
    const policy=createCautiousPolicy();
    assert.equal(policy(state).reason,'recover');
    assert.notEqual(policy({...state,frames:480}).reason,'recover');
    const r=createRuntime(42);
    try {
        const p=r.game.player;
        const kind=modules.ORIGINAL_CONSUMABLE_KINDS.find(k=>k.name==='Potion of Cure Light Wounds');
        const potion=modules.createOriginalConsumable(kind);
        p.addItem(potion);
        r.game.itemIdentification.identify(potion);
        // Force a second page in this fixture, without changing actual menu code.
        for(const k of modules.ORIGINAL_CONSUMABLE_KINDS.filter(k=>k!==kind).slice(0,10))p.addItem(modules.createOriginalConsumable(k));
        p.health=5;
        const before=r.observe();
        const action=createCautiousPolicy()(before);
        assert.equal(action.kind,'use');
        assert(action.index>=9,'Fixture must exercise inventory pagination');
        r.useInventoryItem(action.index);
        assert(r.observe().hp>before.hp);
        assert(!p.inventory.includes(potion));
        assert(!r.observe().inventoryOpen);
        assert(!r.observe().ready,'Real potion use spends action energy');
    } finally {r.dispose();}
}
const log=console.log, info=console.info, debug=console.debug;
let result;
try {
    console.log=console.info=console.debug=()=>{};
    const first=scenario(), second=scenario();
    assert.deepEqual(second,first,'Same seed and inputs must replay identically');
    const fixed=seededScenario(1,12345,42);
    assert.deepEqual(seededScenario(1,12345,43),fixed,'Gameplay seed must not change the fixed dungeon');
    assert.notDeepEqual(seededScenario(1,99999,42).tiles,fixed.tiles);
    assert.notDeepEqual(seededScenario(3,12345,42).tiles,fixed.tiles);
    seededScenario(3,99999,42);
    seededScenario(5,12345,42);
    seededScenario(1,42,42);
    seededScenario(1,0,42);
    seededScenario(1,4294967295,42);
    assert.throws(()=>createRuntime(42,{dungeonSeed:-1}),/uint32/);
    assert.throws(()=>createRuntime(42,{depth:0}),/Depth/);
    cautiousScenario();
    result={depth:first.depth, frames:first.frames, hp:first.hp, gold:first.gold, weapon:first.weapon};
} finally { console.log=log; console.info=info; console.debug=debug; }
console.log('PASS real Game constructor, starting equipment and gold');
console.log('PASS normal stairs, same character across town transition');
console.log('PASS mystery item masking, real consumable use, inventory pause and expiry');
console.log('PASS diagonal keyboard movement and actual movement tween');
console.log('PASS deterministic replay of the complete scenario');
console.log('PASS fixed dungeon seeds and depths match full JSON export, independent of gameplay seed');
console.log('PASS boundary dungeon seeds and invalid scenario rejection');
console.log('PASS cautious policy, unknown item masking and real paginated healing action');
console.log(JSON.stringify(result));
