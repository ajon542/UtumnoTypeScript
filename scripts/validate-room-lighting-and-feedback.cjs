'use strict';
if(require.main===module)require('./validation/console-status.cjs').installValidationConsole(__filename);
const assert=require('node:assert/strict');
const {createRuntime,modules}=require('./survival/headless-runtime.cjs');
const {DungeonLevel}=require('../src/dungeon/DungeonLevel.ts');
const {Room}=require('../src/dungeon/Room.ts');
const {TileType,VisibilityState}=require('../src/dungeon/Tile.ts');
const {originalRoomIsLit,applyOriginalRoomLighting}=require('../src/dungeon/OriginalRoomLighting.ts');
const {OriginalDungeonLayout}=require('../src/dungeon/OriginalDungeonLayout.ts');
const {VisibilitySystem}=require('../src/systems/VisibilitySystem.ts');
const {createSeededRandom}=require('../src/systems/SeededLevelGeneration.ts');
const {Player}=require('../src/entities/Player.ts');
const {Monster,MonsterType}=require('../src/entities/Monster.ts');
const {tryOriginalMonsterSpell}=require('../src/systems/OriginalMonsterSpells.ts');
const {createShopKind,createTownShops}=require('../src/shops/ShopConfig.ts');
const {shopListings,sameShopListingItem}=require('../src/shops/ShopListings.ts');
const {ORIGINAL_WEAPON_KINDS,ORIGINAL_ARMOR_KINDS,createBaseOriginalWeapon,createBaseOriginalArmor,createMysteryOriginalWeapon}=require('../src/data/OriginalEquipment.ts');
const {TownShopType}=require('../src/dungeon/TownGenerator.ts');
for(let depth=1;depth<=26;depth++)assert.equal(Array.from({length:25},(_,i)=>originalRoomIsLit(depth,()=>(i+.5)/25)).filter(Boolean).length,Math.max(0,26-depth));
for(const depth of [1,5,15,25,26])for(let seed=0;seed<6;seed++){
 const make=()=>new OriginalDungeonLayout(createSeededRandom(seed)).generate(198,66,depth);
 const level=make(),other=make();
 assert.deepEqual(level.tiles.map(r=>r.map(t=>t.permanentlyLit)),other.tiles.map(r=>r.map(t=>t.permanentlyLit)));
 for(const room of level.rooms){const center=level.getTile(room.centerX,room.centerY);if(depth===1)assert(center.permanentlyLit);if(depth===26)assert(!center.permanentlyLit);}
 for(const t of level.tiles.flat().filter(t=>t.isWalkable&&t.permanentlyLit))assert(level.rooms.some(r=>t.x>=r.x&&t.x<r.x+r.width&&t.y>=r.y&&t.y<r.y+r.height));
}
const level=new DungeonLevel(48,20,1);level.rooms.push(new Room(3,3,20,9),new Room(29,3,14,9));
for(const room of level.rooms)for(let y=room.y;y<room.y+room.height;y++)for(let x=room.x;x<room.x+room.width;x++)level.setTileType(x,y,TileType.Floor);
for(let x=23;x<29;x++)level.setTileType(x,7,TileType.Floor);
applyOriginalRoomLighting(level,()=>0);
const p=new Player(3,3),sight=new VisibilitySystem(level),visible=(x,y)=>level.getTile(x,y).visibility===VisibilityState.Visible;
sight.update(p);assert(visible(22,11));assert(!visible(24,7));assert(!visible(29,7));assert(!level.getTile(23,7).permanentlyLit);
level.setTileType(10,3,TileType.Wall);sight.update(p);assert(!visible(18,3));level.setTileType(10,3,TileType.Floor);
p.blindnessRemainingMs=300;sight.update(p);assert(visible(4,4));assert(!visible(22,11));p.blindnessRemainingMs=0;
level.getTile(22,11).magicallyDarkened=true;sight.update(p);assert(!visible(22,11));
p.x=24;p.y=7;sight.update(p);assert(!visible(29,7));assert(!visible(40,7));
// No remote natural-lit patches from a corridor; entry reveals the room.
p.x=29;sight.update(p);assert(visible(42,11));assert(visible(43,12));
p.x=24;sight.update(p);assert(!visible(42,11));assert.equal(level.getTile(42,11).visibility,VisibilityState.Explored);
// Explicit magical light outside the occupied room still uses ordinary LOS.
level.getTile(29,7).naturalRoomLight=false;sight.update(p);assert(visible(29,7));
console.log('PASS exact 25-roll lighting probabilities, 30 seeded dungeon layouts, room interior/walls, corridor darkness, full room sight, LOS, blindness and magical darkness');
const dagger=ORIGINAL_WEAPON_KINDS.find(k=>k.sourceId===43),cloak=ORIGINAL_ARMOR_KINDS.find(k=>k.sourceId===123);
const plainD=createBaseOriginalWeapon(dagger),plainC=createBaseOriginalArmor(cloak),stockD=createShopKind(43,()=>.99,true),stockC=createShopKind(123,()=>.99,true);
assert(sameShopListingItem(plainD,stockD,true));assert(sameShopListingItem(plainC,stockC,true));
assert.equal(shopListings([plainD,stockD,plainC,stockC],true).length,2);
const enchanted=createMysteryOriginalWeapon(dagger,5,()=>.5,'normal',1);enchanted.equipmentKnown=true;assert(!sameShopListingItem(stockD,enchanted,true));
const unknown=createMysteryOriginalWeapon(dagger,1,()=>.99,'normal',0);assert.equal(shopListings([unknown,stockD],true).length,2);
const shops=createTownShops(createSeededRandom(42)),shop=shops.get(TownShopType.Weaponsmith);shop.restock([stockD,plainD]);p.addGold(100);const price=shop.buyPrice(stockD);assert.equal(price,shop.buyPrice(plainD));assert(shop.buy(p,plainD));assert.equal(p.gold,100-price);assert(shop.sell(p,plainD));assert.equal(shopListings(shop.inventory,true).length,1);
console.log('PASS equivalent dagger/cloak grouping, distinct enchanted and unknown items, same quote, buy and sell stack round-trip');
const rt=createRuntime(42,{startInTown:true});try{
 const g=rt.game;rt.tap('e');assert.equal(g.depth,1);g.monsters.splice(0);g.monsterRenderers.clear();
 // Controlled floor for actual spell feedback, independent of generated terrain.
 for(let y=20;y<29;y++)for(let x=20;x<29;x++)g.level.setTileType(x,y,TileType.Floor);
 g.player.x=24;g.player.y=24;g.player.statusDefenses.savingThrowPercent=0;
 const paladin=new Monster(23,24,MonsterType.NovicePaladin),seq=(...v)=>()=>v.shift()??0;
 assert(tryOriginalMonsterSpell(paladin,g.player,g.level,[paladin],seq(0,0,0),undefined,undefined,g.monsterSystem.onSpellFeedback));
 assert.match(g.hud.lootNotificationText.text,/afraid/i);rt.tick(1);assert.match(g.monsterStatusText.text,/FEARED.*Cannot attack/);
 rt.tap('i');assert(g.hud.inventoryWindow.children.some(t=>t.text==='GAME PAUSED'));const fear=g.player.fearRemainingMs;rt.tick(30);assert.equal(g.player.fearRemainingMs,fear);rt.tap('Escape');
 assert(tryOriginalMonsterSpell(paladin,g.player,g.level,[paladin],seq(0,.99,0,0,0),undefined,undefined,g.monsterSystem.onSpellFeedback));assert.match(g.hud.lootNotificationText.text,/Cause Light Wounds.*3 HP lost/);
 g.player.updateMonsterStatuses(10000);rt.tick(1);assert(!g.monsterStatusText.text.includes('FEARED'));
 console.log('PASS real Game fear and ranged spell notices, visible pause label and frozen status timer, status expiration');
}finally{rt.dispose();}
