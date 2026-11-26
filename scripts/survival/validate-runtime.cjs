'use strict';
if (require.main === module) require('../validation/console-status.cjs').installValidationConsole(__filename);
const assert = require('node:assert/strict');
const { createRuntime, modules } = require('./headless-runtime.cjs');
const { createCautiousPolicy } = require('./cautious-policy.cjs');
const { createResourcePolicy } = require('./resource-policy.cjs');
const { createTacticalPolicy, createTacticalMovement } = require('./tactical-policy.cjs');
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
        assert.equal(initial.inventory.find(i=>i.name==='Torch').quantity,4);
        assert(initial.tiles.some(row => row.includes('?')));
        const player = r.game.player;
        r.tap('i');
        assert(r.observe().inventoryOpen);
        r.tap('1'); r.tap('1'); r.tap('1');
        assert.equal(r.observe().weapon, 'Broadsword');
        assert.equal(r.observe().armour, 'Chain Mail');
        assert.equal(Object.values(player.equippedArmorSlots).length, 3);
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
        // Arrival may now be in a narrow corridor with no diagonal exit.
        // Select a quiet open room for this movement-specific test; town/stair
        // transitions were already exercised above with the real arrival.
        const game = r.game;
        const room = game.level.rooms.find(room => {
            const x=room.centerX, y=room.centerY;
            for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++) {
                if(game.level.getTile(x+dx,y+dy)?.type!==modules.TileType.Floor ||
                    game.treasureChestSystem.getChestAt(x+dx,y+dy)) return false;
            }
            return game.monsters.every(m=>m.isDead||Math.max(Math.abs(m.x-x),Math.abs(m.y-y))>10);
        });
        assert(room,'Fixture must have a quiet open room');
        player.x=room.centerX; player.y=room.centerY;
        game.playerRenderer.updatePosition();game.refreshLightVisibility();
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
// Real equipment actions and identification, including an initially unknown
// Identify scroll, through the same paginated menu as the browser.
function resourceScenario() {
    const E=modules.ConsumableEffect,T=modules.ItemType;
    const state={depth:1,seed:42,frames:0,x:3,y:3,hp:20,maxHp:20,
        tiles:['#######','#.....#','#.....#','#.....#','#.....#','#.....#','#######'],
        monsters:[],chests:[],loot:[],inventory:[],poisonMs:0,
        equipment:{weapon:{averageDamage:5,blowsPerRound:2},armour:{chest:{defense:5}}},buffs:{}};
    const decide=extra=>createResourcePolicy()({...state,...extra});
    assert.equal(decide({inventory:[{index:0,type:T.Weapon,averageDamage:6,blowsPerRound:1}]}).kind,'move');
    assert.equal(decide({inventory:[{index:0,type:T.Weapon,averageDamage:4,blowsPerRound:3}]}).reason,'equip upgrade');
    assert.equal(decide({inventory:[{index:0,type:T.Armor,slot:'chest',defense:4}]}).kind,'move');
    assert.equal(decide({inventory:[{index:0,type:T.Armor,slot:'head',defense:2}]}).reason,'equip upgrade');
    const mystery={index:1,type:T.Consumable,name:'Pink Potion',quantity:2,known:false};
    const identify={index:0,type:T.Consumable,name:'Scroll of Identify',quantity:1,known:true,effect:E.Identify};
    assert.deepEqual(decide({inventory:[identify,mystery]}),{kind:'use',index:0,reason:'identify consumable',targetIndex:1});
    assert.equal(decide({inventory:[mystery],hp:15}).kind,'move');
    const policy=createResourcePolicy();
    assert.equal(policy({...state,inventory:[mystery]}).reason,'experiment');
    assert.equal(policy({...state,inventory:[mystery],frames:100}).kind,'move');
    const hero={index:0,type:T.Consumable,known:true,effect:E.Heroism};
    assert.equal(decide({inventory:[hero],monsters:[{x:4,y:3,hp:10}]}).reason,'combat buff');
    assert.equal(decide({inventory:[hero],monsters:[{x:4,y:3,hp:10}],buffs:{heroism:true}}).reason,'attack');
    for(const knownScroll of [false,true]){
        const r=createRuntime(42);
        try {
            const p=r.game.player;
            r.tap('i'); r.tap('1'); r.tap('1'); r.tap('1'); r.tap('i');
            const make=name=>modules.createOriginalConsumable(modules.ORIGINAL_CONSUMABLE_KINDS.find(k=>k.name===name));
            const target=make('Potion of Heroism');target.quantity=3;p.addItem(target);
            for(const k of modules.ORIGINAL_CONSUMABLE_KINDS.filter(k=>!['Potion of Heroism','Scroll of Identify'].includes(k.name)).slice(0,10))p.addItem(modules.createOriginalConsumable(k));
            const scroll=make('Scroll of Identify');p.addItem(scroll);
            if(knownScroll)r.game.itemIdentification.identify(scroll);
            const o=r.observe(true), scrollIndex=p.inventory.indexOf(scroll), targetIndex=p.inventory.indexOf(target);
            assert(targetIndex>=9);
            assert(!('effect' in o.inventory[targetIndex]));
            if(!knownScroll)assert(!('effect' in o.inventory[scrollIndex]));
            const action=createResourcePolicy()({...o,monsters:[],inventory:o.inventory.filter(i=>i.index===scrollIndex||i.index===targetIndex)});
            assert.equal(action.index,scrollIndex);assert.equal(action.targetIndex,targetIndex);
            r.useInventoryItem(action.index,action.targetIndex);
            assert(r.game.itemIdentification.isKnown(target));
            assert(r.game.itemIdentification.isKnown(scroll));
            assert(!p.inventory.includes(scroll));assert(!r.observe().inventoryOpen);assert(!r.observe().ready);
            r.tick(60);
            const helm=new modules.Item('Fixture Helm',T.Armor,{equipmentSlot:modules.EquipmentSlot.Head,defense:10});p.addItem(helm);
            const equip=createResourcePolicy()({...r.observe(true),monsters:[]});
            assert.equal(equip.reason,'equip upgrade');
            r.useInventoryItem(equip.index);assert.equal(p.getEquippedArmor(modules.EquipmentSlot.Head),helm);
            assert(!r.observe().inventoryOpen);
        }finally{r.dispose();}
    }
}
// A deterministic decision fixture: a wounded opponent can be finished;
// failed retreat is recognised from damage and distance, without race stats.
function tacticalScenario(){
    const T=modules.ItemType,E=modules.ConsumableEffect;
    const state={depth:1,seed:42,frames:0,x:3,y:3,hp:20,maxHp:20,
        tiles:['#######','#.....#','#.....#','#.....#','#.....#','#.....#','#######'],
        monsters:[],chests:[],loot:[],inventory:[],poisonMs:0,
        equipment:{weapon:{averageDamage:5,blowsPerRound:2},armour:{}},buffs:{}};
    const mystery={index:0,type:T.Consumable,name:'Pink Potion',quantity:1,known:false};
    assert.notEqual(createTacticalPolicy()({...state,inventory:[mystery]}).reason,'experiment');
    const resource=createTacticalPolicy();
    assert.equal(resource({...state,hp:15,inventory:[mystery]}).reason,'experiment');
    assert.notEqual(resource({...state,hp:15,frames:100,inventory:[{...mystery,name:'Blue Potion'}]}).reason,'experiment');
    const enemy={x:4,y:3,name:'Fixture',hp:5,maxHp:24};
    assert.equal(createTacticalMovement()({...state,hp:9,monsters:[enemy]}).reason,'tactical finish or stand ground');
    const movement=createTacticalMovement();
    assert.equal(movement({...state,hp:10,monsters:[{...enemy,hp:24}]}).reason,'retreat');
    assert.equal(movement({...state,hp:8,frames:20,monsters:[{...enemy,hp:24}]}).reason,'retreat');
    assert.equal(movement({...state,hp:6,frames:40,monsters:[{...enemy,hp:24}]}).reason,'tactical finish or stand ground');
    const emergency=createTacticalMovement();
    emergency({...state,monsters:[enemy]});
    assert.equal(emergency({...state,hp:12,frames:20,monsters:[enemy],inventory:[{index:0,known:true,effect:E.Teleport}]}).reason,'tactical emergency escape');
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
    resourceScenario();
    tacticalScenario();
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
console.log('PASS resource policy, equipment comparisons, mystery masking and paginated Identify selection');
console.log('PASS tactical policy, observed retreat failure, wounded target, emergency escape and experiment cooldown');
console.log(JSON.stringify(result));
