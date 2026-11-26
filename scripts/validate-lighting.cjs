'use strict';
if (require.main === module) require('./validation/console-status.cjs').installValidationConsole(__filename);
const assert=require('node:assert/strict');
const {createRuntime,modules}=require('./survival/headless-runtime.cjs');
const {EquipmentSlot,TileType,VisibilityState,GameAdapter,ArenaSession}=modules;
const {Player}=require('../src/entities/Player.ts');
const {DungeonLevel}=require('../src/dungeon/DungeonLevel.ts');
const {VisibilitySystem}=require('../src/systems/VisibilitySystem.ts');
const {createOriginalLight,ORIGINAL_LIGHT_KINDS}=require('../src/data/OriginalLight.ts');
const {burnLightFuel,refuelLight,playerLightRadius}=require('../src/systems/LightSystem.ts');
const {LootSystem}=require('../src/systems/LootSystem.ts');
const {generateShopInventory,SHOP_DEFINITIONS}=require('../src/shops/ShopConfig.ts');
const {cloneStockItem}=require('../src/items/ItemFactory.ts');
const {baseKinds}=require('../docs/reference/Utumno-full-item-audit-index.json');
const {darkenOriginalTerrain}=require('../src/systems/OriginalUtilitySpells.ts');
const {selectOriginalObjectKind}=require('../src/data/OriginalObjectAllocation.ts');
const rng=seed=>()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
const loot=new LootSystem(),seen=new Set();
for(let n=0;n<4000;n++){
 const seed=(Math.imul(n,2654435761)+73)>>>0;
 const selection=rng(seed);if(Math.floor(selection()*1000)===0)continue;
 const k=selectOriginalObjectKind(5,selection);
 if(![346,347,348].includes(k?.id))continue;
 const i=loot.generateOriginalAllocatedItem(5,rng(seed));assert.equal(i.originalKindId,k.id);seen.add(k.id);
}
assert.deepEqual([...seen].sort(),[346,347,348]);
for(const id of [346,347,348]){
 const item=createOriginalLight(id),source=baseKinds.find(k=>k.id===id);assert.equal(item.baseValue,source.cost);assert.equal(item.originalKindId,id);
 assert.deepEqual(item,cloneStockItem(item));
 assert(generateShopInventory(SHOP_DEFINITIONS.find(s=>s.name==='General Store')).some(i=>i.originalKindId===id));
}
console.log('PASS source kinds, original allocation, store stock and independent fuel cloning');
const p=new Player(10,10), l=new DungeonLevel(25,25,1);
for(let y=0;y<25;y++)for(let x=0;x<25;x++)l.setTileType(x,y,TileType.Floor);
const sight=new VisibilitySystem(l),visible=(x,y)=>l.getTile(x,y).visibility===VisibilityState.Visible;
const torch=createOriginalLight(346),lantern=createOriginalLight(347),oil=createOriginalLight(348),spare=createOriginalLight(346);
p.addItem(torch);p.equipItem(torch);sight.update(p);assert.equal(playerLightRadius(p),4);assert(visible(14,10));assert(!visible(15,10));
p.addItem(lantern);p.equipItem(lantern);sight.update(p);assert(visible(16,10));assert(!visible(17,10));
l.setTileType(11,10,TileType.Wall);sight.update(p);assert(visible(11,10));assert(!visible(12,10));l.setTileType(11,10,TileType.Floor);
p.blindnessRemainingMs=500;const before=lantern.fuel;burnLightFuel(p);assert.equal(lantern.fuel,before);sight.update(p);assert(visible(11,11));assert(!visible(12,10));assert.equal(l.getTile(12,10).visibility,VisibilityState.Explored);
p.blindnessRemainingMs=0;lantern.fuel=1;assert.match(burnLightFuel(p),/gone out/);sight.update(p);assert(!visible(12,10));
l.getTile(13,10).permanentlyLit=true;sight.update(p);assert(visible(13,10));darkenOriginalTerrain(l,p);assert(!l.getTile(13,10).permanentlyLit);assert(!visible(13,10));
p.addItem(oil);oil.quantity=2;assert(refuelLight(p,oil).ok);assert.equal(lantern.fuel,7500);assert.equal(oil.quantity,1);assert(refuelLight(p,oil).ok);assert.equal(lantern.fuel,15000);assert(!p.inventory.includes(oil));
const torchStack=p.addItem(spare);assert.equal(torchStack,torch);assert.equal(torch.quantity,2);assert(!refuelLight(p,torchStack).ok);p.equipItem(torchStack);const wornTorch=p.getEquippedArmor(EquipmentSlot.Light);wornTorch.fuel=10;assert(refuelLight(p,torchStack).ok);assert.equal(wornTorch.fuel,2515);assert(!p.inventory.includes(torchStack));
console.log('PASS torch/lantern radius, wall occlusion, blindness, explored memory, depletion, permanent light, incompatible fuel and bounded refuelling');
const rt=createRuntime(12345,{startInTown:true});let arena;
try{
 const g=rt.game,player=g.player,light=player.getEquippedArmor(EquipmentSlot.Light);assert.equal(light.fuel,2500);rt.tick(60);assert.equal(light.fuel,2500);
 rt.tap('e');assert.equal(g.depth,1);g.monsters.splice(0);g.monsterRenderers.clear();
 // Controlled floor with known geometry; refresh via production method.
 for(let y=20;y<=32;y++)for(let x=20;x<=32;x++){g.level.setTileType(x,y,TileType.Floor);g.level.getTile(x,y).permanentlyLit=false;}
 player.x=26;player.y=26;g.refreshLightVisibility();
 const tile=g.level.getTile(29,26);assert.equal(tile.visibility,VisibilityState.Visible);
 let updates=0;const original=g.dungeonRenderer.updateVisibility.bind(g.dungeonRenderer);g.dungeonRenderer.updateVisibility=(...args)=>{updates++;return original(...args);};
 const adapter=new GameAdapter(g);adapter.applyTestStatus('blindness',2);assert.equal(tile.visibility,VisibilityState.Explored);assert(updates>0);
 const fuelBefore=light.fuel;rt.tick(30);assert.equal(light.fuel,fuelBefore);adapter.clearTestStatuses();assert.equal(tile.visibility,VisibilityState.Visible);
 rt.tap('i');rt.tick(60);assert.equal(light.fuel,fuelBefore);rt.tap('Escape');
 light.fuel=1;rt.tick(30);assert.equal(light.fuel,0);assert.equal(tile.visibility,VisibilityState.Explored);
 const mapping=modules.createOriginalConsumable(modules.originalConsumableKind(189));player.addItem(mapping);rt.tap('i');rt.tap('1');assert(player.inventory.includes(mapping));assert(g.hud.isInventoryOpen);rt.tap('Escape');
 const reserve=player.inventory.find(i=>i.originalKindId===346);const reserveQty=reserve.quantity;g.refuelFromInventory(reserve);assert(light.fuel>0);assert.equal(reserve.quantity,reserveQty-1);assert.equal(tile.visibility,VisibilityState.Visible);
 assert(g.lightNearbyTiles());assert(tile.permanentlyLit);light.fuel=0;g.refreshLightVisibility();assert.equal(tile.visibility,VisibilityState.Visible);
 const saved=JSON.stringify(g.exportArenaPlayer());arena=new ArenaSession(g,rt.app);arena.enter(10,42);const ag=arena.currentGame;ag.giveArenaItem('original:347',1,true);const lamp=ag.player.getEquippedArmor(EquipmentSlot.Light);lamp.fuel=1337;
 const profile=JSON.parse(JSON.stringify(ag.exportArenaPlayer()));ag.importArenaPlayer(profile);assert.equal(ag.player.getEquippedArmor(EquipmentSlot.Light).fuel,1337);
 const invalid=JSON.parse(JSON.stringify(profile));invalid.armour.find(i=>i.equipmentSlot==='light').fuel=15001;assert.throws(()=>ag.importArenaPlayer(invalid));assert.equal(ag.player.getEquippedArmor(EquipmentSlot.Light).fuel,1337);
 arena.exit();arena=undefined;assert.equal(JSON.stringify(g.exportArenaPlayer()),saved);
 console.log('PASS actual Game town exemption, blindness render refresh, paused inventory fuel, burn-out, scroll restriction, refuelling, lit terrain and isolated arena round-trip');
}finally{if(arena?.active)arena.exit();rt.dispose();}
