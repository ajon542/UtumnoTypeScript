'use strict';
if (require.main === module) require('./validation/console-status.cjs').installValidationConsole(__filename);
const assert = require('node:assert/strict');
const {createRuntime, modules} = require('./survival/headless-runtime.cjs');
const {inventoryBaseComparison, equipmentComparison} = require('../src/shops/ShopListings.ts');
const {GroundItem} = require('../src/entities/GroundItem.ts');
const {Item, ItemType, EquipmentSlot, TileType} = modules;
const weapon = (name, count, sides, bonus, known) => new Item(name, ItemType.Weapon, {
    damage: {count, sides, bonus}, equipmentKnown: known
});
const a = weapon('Broadsword', 2, 5, 0, true);
const b = weapon('Tulwar', 2, 4, 15, false);
assert.equal(inventoryBaseComparison(a,b), 'Base +1 DMG');
assert.equal(inventoryBaseComparison(b,a), 'Base -1 DMG');
assert.equal(equipmentComparison(a,b), null);
b.damage.bonus = -15;
assert.equal(inventoryBaseComparison(a,b), 'Base +1 DMG');
b.equipmentKnown = true;
assert.equal(inventoryBaseComparison(a,b), null);
assert.match(equipmentComparison(a,b), /avg damage$/);
const armor = (base, defense, known) => new Item('Armour',ItemType.Armor,{originalBaseDefense:base,defense,equipmentKnown:known});
const worn = armor(8,20,false), candidate = armor(10,1,true);
assert.equal(inventoryBaseComparison(candidate,worn),'Base +2 DEF');
worn.defense = -5;
assert.equal(inventoryBaseComparison(candidate,worn),'Base +2 DEF');
const ring = new Item('Ring',ItemType.Armor,{equipmentSlot:EquipmentSlot.RingLeft,equipmentKnown:false});
assert.equal(inventoryBaseComparison(ring),null);
console.log('PASS base comparisons remain stable when hidden enchantments change, and known comparisons are restored');

const rt = createRuntime(12345,{startInTown:true});
try {
    const {game,app,window} = rt;
    assert.equal(game.depth,0);
    assert.equal(game.level.depth,0);
    assert.equal(game.monsters.length,0);
    assert.equal(game.player.level,1);
    assert(game.level.getTile(game.player.x,game.player.y).isWalkable);
    assert(game.level.tiles.flat().some(tile => tile.type===TileType.StairsDown));
    const hud = game.hud;
    // Exercise the actual native canvas pointer listener, not just a HUD helper.
    app.canvas.getBoundingClientRect = () => ({left:0,top:0,width:1024,height:768});
    const click = (x,y) => app.canvas.dispatch('pointerdown',{button:0,clientX:x,clientY:y});
    assert(hud.playerMenuAt(845,31) === 'inventory');
    game.input.mouseDestination={x:1,y:1};
    click(845,31);
    assert(hud.isInventoryOpen);
    assert.equal(game.input.mouseDestination,null);
    assert.equal(hud.playerMenuAt(845,31),undefined);
    b.equipmentKnown = false;
    hud.updateInventory([a],b,undefined,{});
    assert(hud.inventoryWindow.children.some(node=>node.text==='Base +1 DMG'));
    assert(!hud.inventoryWindow.children.some(node=>node.text==='+16 DMG'));
    hud.updateInventory([candidate],undefined,worn,{[EquipmentSlot.Chest]:worn});
    assert(hud.inventoryWindow.children.some(node=>node.text==='Base +2 DEF'));
    rt.tap('Escape');
    assert(!hud.isInventoryOpen);
    assert(hud.playerMenuAt(845,31) === 'inventory');
    rt.tap('i'); assert(hud.isInventoryOpen);
    rt.tap('i'); assert(!hud.isInventoryOpen);
    // Resize hit target along with the visible control.
    hud.resizeShop(800,600);
    assert.equal(hud.playerMenuAt(845,31),undefined);
    assert.equal(hud.playerMenuAt(500,125),'inventory');
    hud.resizeShop(1024,768);
    // Loot added after the actor must still sort behind it on the same row.
    const bag = new GroundItem(game.player.x,game.player.y,{gold:1,items:[]});
    game.groundItemSystem.renderers.add(bag);
    const renderer = game.groundItemSystem.renderers.renderers.get(bag);
    assert(renderer.zIndex < game.playerRenderer.zIndex);
    assert(renderer.zIndex > game.dungeonRenderer.zIndex);
    game.groundItemSystem.renderers.remove(bag);
    rt.tap('e');
    assert.equal(game.depth,1);
    assert.equal(game.player.level,1);
    game.gameOver();
    assert.equal(hud.playerMenuAt(845,31),undefined);
    rt.tap('Enter');
    assert.equal(game.depth,0);
    assert.equal(game.player.level,1);
    assert(hud.playerMenuAt(845,31) === 'inventory');
    console.log('PASS town start, dungeon entry, death restart, HUD click/keyboard/resize and same-row loot layering');
} finally { rt.dispose(); }
