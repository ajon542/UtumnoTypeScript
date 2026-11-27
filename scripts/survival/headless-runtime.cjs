'use strict';

// Node-only presentation boundary. The real Game constructor, input system,
// HUD menu state, entity tweens and monster transit tracking are retained.
// One runtime per process at a time (window and Math.random are process-global).
const fs = require('node:fs');
const path = require('node:path');
const Module = require('node:module');
const root = path.resolve(__dirname, '../..');
const projectRequire = Module.createRequire(path.join(root, 'package.json'));
const ts = projectRequire('typescript');

function point(x = 0, y = x) {
    return { x, y, set(nx, ny = nx) { this.x = nx; this.y = ny; } };
}
class DisplayObject {
    constructor(options = {}) {
        this.children = [];
        this.position = point(); this.scale = point(1); this.anchor = point();
        this.visible = true; this.alpha = 1; this.width = 16; this.height = 16;
        this.text = options.text ?? ''; this.style = options.style ?? {};
    }
    get x() { return this.position.x; }
    set x(value) { this.position.x = value; }
    get y() { return this.position.y; }
    set y(value) { this.position.y = value; }
    addChild(...items) { this.children.push(...items); return items[0]; }
    addChildAt(item, index) { this.children.splice(index, 0, item); return item; }
    removeChild(...items) { for (const item of items) { const index = this.children.indexOf(item); if (index >= 0) this.children.splice(index, 1); } return items[0]; }
    removeChildAt(index) { return this.children.splice(index, 1)[0]; }
    removeChildren() { return this.children.splice(0); }
    destroy() { this.removeChildren(); }
    on() { return this; }
    clear() { return this; }
    rect() { return this; }
    roundRect() { return this; }
    circle() { return this; }
    fill() { return this; }
    stroke() { return this; }
}
const texture = { width: 16, height: 16 };
const pixi = { Container: DisplayObject, Graphics: DisplayObject, Text: DisplayObject,
    Sprite: DisplayObject, Texture: { WHITE: texture },
    Assets: { get: () => texture, load: async () => texture } };
// Terrain graphics are presentation only. EntityRenderer and
// MonsterRendererManager are intentionally NOT replaced: their movement
// interpolation determines actual collision eligibility in Game.ts.
class DungeonRenderer extends DisplayObject {
    updateVisibility() {}
    updateVisibilityTween() {}
}
class EventTargetStub {
    constructor() { this.listeners = new Map(); }
    addEventListener(name, callback) {
        const list = this.listeners.get(name) ?? [];
        list.push(callback); this.listeners.set(name, list);
    }
    removeEventListener(name, callback) { this.listeners.set(name, (this.listeners.get(name) ?? []).filter(item => item !== callback)); }
    dispatch(name, event) {
        for (const listener of this.listeners.get(name) ?? []) listener(event);
    }
}

function loadGameModules() {
    const original = Module._load;
    const oldTs = require.extensions['.ts'];
    require.extensions['.ts'] = (mod, filename) => {
        const result = ts.transpileModule(fs.readFileSync(filename, 'utf8'), {
            fileName: filename, compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 }
        });
        mod._compile(result.outputText, filename);
    };
    Module._load = function(id, parent, ...rest) {
        if (id === 'pixi.js') return pixi;
        if (id.endsWith('/DungeonRenderer')) return { DungeonRenderer };
        return original.call(this, id, parent, ...rest);
    };
    try {
        const src = name => require(path.join(root, 'src', name + '.ts'));
        return { Game: src('core/Game').Game, ...src('systems/SeededLevelGeneration'),
            ...src('dungeon/Tile'), ...src('systems/OriginalMonsterVisibility'),
            ...src('data/MonsterConfig'), ...src('data/OriginalConsumables'), ...src('items/Item'),
            ...src('debug/GameAdapter'), ...src('debug/ArenaSession'), ...src('debug/LevelExport'),
            ...src('systems/OriginalWarriorMelee'), ...src('items/EquipmentSlot'),
            ...src('systems/StairFootprint'), ...src('shops/ShopListings') };
    } finally {
        Module._load = original;
        if (oldTs) require.extensions['.ts'] = oldTs;
        else delete require.extensions['.ts'];
    }
}
const modules = loadGameModules();
const FRAME_MS = 1000 / 60;
let activeRuntime = false;

function createRuntime(seed = 12345, { dungeonSeed, depth = 1, startInTown = false } = {}) {
    if (!modules.isValidLevelSeed(seed)) throw new Error('Run seed must be a uint32');
    if (!Number.isSafeInteger(depth) || depth < 1 || depth > 1000) throw new Error('Depth must be an integer from 1 to 1000');
    if (dungeonSeed !== undefined && !modules.isValidLevelSeed(dungeonSeed)) throw new Error('Dungeon seed must be a uint32');
    if (activeRuntime) throw new Error('Dispose the previous headless runtime first');
    const random = modules.createSeededRandom(seed);
    const run = action => modules.withRandomSource(random, action);
    const window = new EventTargetStub();
    window.innerWidth = 1024; window.innerHeight = 768;
    const previousWindow = global.window;
    global.window = window;
    activeRuntime = true;
    const ticks = [];
    const app = { stage: new DisplayObject(), canvas: new EventTargetStub(),
        screen: { width: 1024, height: 768 }, ticker: { add: callback => ticks.push(callback), remove: callback => { const i=ticks.indexOf(callback); if(i>=0)ticks.splice(i,1); } } };
    app.canvas.style = {};
    let game;
    function dispose() {
        if (!activeRuntime || global.window !== window) return;
        activeRuntime = false;
        if (previousWindow === undefined) delete global.window;
        else global.window = previousWindow;
    }
    try {
        game = run(() => new modules.Game(app, undefined, undefined, startInTown ? 0 : 1));
        // Use exactly the same entry point as F9, with the ordinary starting
        // character. Only initial scenario setup may select a dungeon seed.
        if (dungeonSeed !== undefined || depth !== 1) {
            run(() => new modules.GameAdapter(game).loadSeededLevel(depth, dungeonSeed));
        }
    }
    catch (error) { dispose(); throw error; }
    let frames = 0;
    function tap(key, code = '') {
        const event = { key, code, repeat: false, preventDefault() {} };
        run(() => { window.dispatch('keydown', event); window.dispatch('keyup', event); });
    }
    function tick(count = 1) {
        if (!Number.isSafeInteger(count) || count < 0) throw new Error('Invalid frame count');
        run(() => {
            for (let i = 0; i < count && !game.isGameOver; i++) {
                for (const callback of ticks) callback({ deltaMS: FRAME_MS });
                frames++;
            }
        });
    }
    // Observations expose only the explored terrain, rendered monsters and the
    // player's own inventory. No original IDs/effects for unidentified items.
    function observe(resources = false) {
        const p = game.player, level = game.level;
        const tileRows = level.tiles.map(row => row.map(tile => {
            if (tile.visibility === modules.VisibilityState.Unexplored) return '?';
            return ['#', '.', '<', '>', '+', '/'][tile.type];
        }).join(''));
        // Resource policy gets only stats displayed by the inventory/character UI.
        const equipmentStats = item => !item.equipmentKnown ? {slot:item.equipmentSlot} : item.type === modules.ItemType.Weapon ? {
            averageDamage: item.damage ? item.damage.count * (item.damage.sides + 1) / 2 + item.damage.bonus : 0,
            blowsPerRound: modules.warriorBlowsPerRound(item,p.strengthIndex,p.dexterityIndex)
        } : { slot:item.equipmentSlot, defense:item.defense };
        const inventory = p.inventory.map((item, index) => {
            const known = game.itemIdentification.isKnown(item);
            return { index, name: game.itemIdentification.displayName(item),
                type: item.type, known, quantity: item.quantity, weightTenthsLb:item.weight,
                ...(known ? { effect: item.effect ?? null } : {}),
                ...(resources && item.type !== modules.ItemType.Consumable ? equipmentStats(item) : {}) };
        });
        return { frames, timeMs: frames * FRAME_MS, depth: game.depth, seed: game.levelSeed,
            x: p.x, y: p.y, hp: p.health, maxHp: p.maxHealth, level: p.level, xp: p.experience, gold: p.gold,
            dead: game.isGameOver, ready: game.playerActionClock.isReady && !game.activePlayerStep,
            inventoryOpen: game.hud.isInventoryOpen, shopOpen: game.shopSystem.isOpen,
            blind: p.isBlind, afraid: p.isAfraid, paralyzed: p.isParalyzed, poisonMs: p.poisonRemainingMs,
            weapon: p.equippedWeapon?.equipmentLabel ?? null, armour: p.equippedArmor?.equipmentLabel ?? null,
            inventory, tiles: tileRows,
            ...(resources ? { equipment: {
                weapon:p.equippedWeapon ? equipmentStats(p.equippedWeapon) : null,
                armour:Object.fromEntries(Object.entries(p.equippedArmorSlots).map(([slot,item])=>[slot,equipmentStats(item)]))
            }, buffs:{heroism:p.heroismRemainingMs>0,berserk:p.berserkRemainingMs>0,
                blessing:p.blessingRemainingMs>0,speed:p.isHasted}, confused:p.isConfused } : {}),
            monsters: game.monsters.filter(m => !m.isDead && modules.originalMonsterRendered(m, level.getTile(m.x, m.y)?.visibility, p))
                .map(m => ({ x: m.x, y: m.y, name: modules.MONSTER_DEFINITIONS[m.type].name, hp: m.health, maxHp: m.maxHealth })),
            loot: game.groundItemSystem.listItems().filter(i => i.isDetected || level.getTile(i.x,i.y)?.visibility === modules.VisibilityState.Visible).map(i => ({x:i.x,y:i.y})),
            chests: game.treasureChestSystem.listChests().filter(i => i.detected || level.getTile(i.x,i.y)?.visibility === modules.VisibilityState.Visible).map(i => ({x:i.x,y:i.y}))
        };
    }
    // Execute the same numbered inventory shortcut as a human, including
    // pagination. Do not bypass the action clock or consumable system.
    function useInventoryItem(index, targetIndex) {
        if (!Number.isInteger(index) || index < 0 || index >= game.player.inventory.length) throw new Error('Invalid inventory index');
        if (game.hud.isInventoryOpen || game.shopSystem.isOpen) throw new Error('Unexpected open menu');
        tap('i');
        if (!game.hud.isInventoryOpen) return;
        for(let page=0;page<Math.floor(index/9);page++) tap(']');
        tap(String(index%9+1));
        // The identify-target prompt is visible to the player. Never inspect the
        // hidden effect of a mystery scroll to decide whether to choose a target.
        if(game.hud.isInventoryOpen && game.hud.identifyingTarget && Number.isInteger(targetIndex)) {
            if(targetIndex>=0 && targetIndex<game.player.inventory.length && targetIndex!==index) {
                for(let page=game.hud.inventoryPage;page<Math.floor(targetIndex/9);page++) tap(']');
                for(let page=game.hud.inventoryPage;page>Math.floor(targetIndex/9);page--) tap('[');
                tap(String(targetIndex%9+1));
            }
        }
        if(game.hud.isInventoryOpen) tap('Escape');
        if(game.hud.isInventoryOpen) tap('Escape');
    }
    // Only explored stair art/facing, visible town storefronts and menu listings.
    // The policy cannot access Game, private item effects, or the full map.
    function dropInventoryItem(index, quantity) {
        const item=game.player.inventory[index];
        if(!item||!Number.isSafeInteger(quantity)||quantity<1||quantity>item.quantity)throw Error('Invalid drop');
        if(game.hud.isInventoryOpen||game.shopSystem.isOpen)throw Error('Unexpected open menu');
        const before=game.player.carriedWeight, oldQuantity=item.quantity;
        tap('i');
        if(!game.hud.isInventoryOpen)return {success:false,weightRemoved:0};
        for(let page=0;page<Math.floor(index/9);page++)tap(']');
        tap('d');tap(String(index%9+1));
        if(oldQuantity>1){
            if(quantity===oldQuantity)tap('a');else for(let n=1;n<quantity;n++)tap('+');
            tap('Enter');
        }
        if(game.hud.isInventoryOpen)tap('Escape');
        const success=oldQuantity-(game.player.inventory.includes(item)?item.quantity:0)===quantity;
        return {success,weightRemoved:before-game.player.carriedWeight};
    }
    function progressionObservation() {
        const o = observe(true), p = game.player, level = game.level;
        const stairs = [];
        for (const row of level.tiles) for (const tile of row) {
            if (tile.visibility === modules.VisibilityState.Unexplored ||
                ![modules.TileType.StairsUp, modules.TileType.StairsDown].includes(tile.type)) continue;
            const direction = tile.type === modules.TileType.StairsUp ? 'up' : 'down';
            const offsets = o.depth === 0 ? [[0,0], ...Object.values(modules.STAIR_DIRECTIONS)] :
                tile.stairFacing ? [modules.STAIR_DIRECTIONS[tile.stairFacing]] : [];
            for (const [dx,dy] of offsets) {
                const x=tile.x+dx, y=tile.y+dy;
                if (o.tiles[y]?.[x] !== '?' && modules.stairAtEntrance(level,x,y,o.depth) === direction)
                    stairs.push({x,y,direction});
            }
        }
        const light=p.equippedArmorSlots[modules.EquipmentSlot.Light];
        return {...o, inventory:o.inventory.map(i=>({...i,...(i.known&&i.slot===modules.EquipmentSlot.Light?{fuel:p.inventory[i.index].fuel??null}:{})})),
            stairs, recallPending:p.recallRemainingMs>0, carriedWeightTenthsLb:p.carriedWeight, backpackSlots:p.inventory.length, encumbrance:p.encumbrance, defense:p.defensePower, light:light?{name:light.equipmentLabel,fuel:light.fuel??null}:null,
            townShops:o.depth===0?game.townGenerator.shops.map(s=>({name:s.name,x:s.doorX,y:s.doorY+1})):[]};
    }
    function refuelInventoryItem(index) {
        if (!Number.isInteger(index)||index<0||index>=game.player.inventory.length) throw Error('Invalid fuel index');
        if (game.hud.isInventoryOpen||game.shopSystem.isOpen) throw Error('Unexpected open menu');
        tap('i');
        if (game.hud.isInventoryOpen) run(()=>game.hud.onRefuelItem?.(game.player.inventory[index]));
        if (game.hud.isInventoryOpen) tap('Escape');
    }
    function shopOffers(mode) {
        if (!game.shopSystem.isOpen || !['buy','sell'].includes(mode)) throw new Error('Shop menu required');
        tap(mode==='buy'?'b':'s');
        const shop=game.hud.currentShop, p=game.player;
        const stock=mode==='buy'?shop.inventory:p.inventory.filter(i=>shop.accepts(i));
        return modules.shopListings(stock,shop.usesOriginalPricing).map(({item,quantity},index)=>{
            const known=mode==='buy'||game.itemIdentification.isKnown(item);
            return {index,quantity,known,type:item.type,slot:item.equipmentSlot,weightTenthsLb:item.weight,
                name:mode==='buy'?item.equipmentLabel:game.itemIdentification.displayName(item),
                price:mode==='buy'?shop.buyPrice(item):shop.sellPrice(item,game.itemIdentification),
                ...(known?{effect:item.effect??null,defense:item.defense,
                    averageDamage:item.damage?item.damage.count*(item.damage.sides+1)/2+item.damage.bonus:0,
                    blowsPerRound:item.type===modules.ItemType.Weapon?modules.warriorBlowsPerRound(item,p.strengthIndex,p.dexterityIndex):0,
                    fuel:item.fuel??null}:{})};
        });
    }
    function trade(mode,index) {
        const offers=shopOffers(mode);
        if (!Number.isInteger(index)||index<0||index>=offers.length) throw new Error('Invalid offer index');
        const before=game.player.gold;
        for(let page=0;page<Math.floor(index/5);page++)tap(']');
        tap(String(index%5+1));
        return {offer:offers[index],goldDelta:game.player.gold-before};
    }
    // Full initial snapshot for benchmark verification only, not an observation.
    // Use the existing export format to check the actual runtime's generated
    // contents against simulate:levels, rather than hashing the input seed.
    function snapshotLevel() {
        const level = game.level;
        const position = ({x,y}) => ({x,y});
        const glyph = { [modules.TileType.Wall]:'#', [modules.TileType.Floor]:'.',
            [modules.TileType.StairsUp]:'<', [modules.TileType.StairsDown]:'>', [modules.TileType.DoorClosed]:'+', [modules.TileType.DoorOpen]:'/' };
        const stairs = type => level.tiles.flat().filter(t => t.type === type).map(position);
        return { seed: game.levelSeed, depth: level.depth, mode: 'original', width:level.width, height:level.height,
            tiles: level.tiles.map(row => row.map(t => glyph[t.type]).join('')),
            rooms: level.rooms.map(room => ({ ...position(room), width:room.width, height:room.height,
                centerX:room.centerX, centerY:room.centerY, type:room.type })),
            playerSpawn: position(game.player),
            stairs: { up:stairs(modules.TileType.StairsUp), down:stairs(modules.TileType.StairsDown) },
            monsters: game.monsters.map(m => {
                const def = modules.MONSTER_DEFINITIONS[m.type];
                return { ...position(m), type:m.type, name:def.name ?? modules.MonsterType[m.type],
                    originalId:def.originalId ?? null, nativeDepth:def.originalDepth ?? null,
                    hp:m.health, maxHp:m.maxHealth, sleep:m.originalSleep,
                    isUnique:def.originalFlags?.includes('UNIQUE') ?? false };
            }),
            chests: game.treasureChestSystem.listPositions(),
            groundItems: game.groundItemSystem.listItems().map(i => ({ ...position(i), gold:i.loot.gold,
                items:i.loot.items.map(modules.exportItem) })),
            traps: game.originalPressure ? [...game.originalPressure.traps.values()].map(t => ({ ...position(t), known:t.known })) : []
        };
    }
    // Test-only access for parity checks; never pass game or snapshotLevel to a bot policy.
    return { tap, tick, observe, observeFrame: () => frames, useInventoryItem, progressionObservation, dropInventoryItem, refuelInventoryItem, shopOffers, trade, snapshotLevel, dispose, game, run, app, window };
}
module.exports = { createRuntime, FRAME_MS, modules };
