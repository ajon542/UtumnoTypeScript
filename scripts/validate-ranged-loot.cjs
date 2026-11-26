'use strict';
if(require.main===module)require('./validation/console-status.cjs').installValidationConsole(__filename);
const assert=require('node:assert/strict');
const {createRuntime,modules}=require('./survival/headless-runtime.cjs');
const {Player}=require('../src/entities/Player.ts');
const {ItemType}=require('../src/items/Item.ts');
const {ORIGINAL_RANGED_KINDS,createMysteryOriginalRanged,createOriginalRangedItem,originalMissilePile}=require('../src/data/OriginalRangedKinds.ts');
const {originalEgoTickets,ORIGINAL_EGO_BY_ID,rollOriginalEgo}=require('../src/data/OriginalEgos.ts');
const {ORIGINAL_ARTIFACT_BY_ID}=require('../src/data/OriginalArtifactCatalog.ts');
const {createOriginalArtifact,isOriginalArtifactSupported,OriginalArtifactRegistry}=require('../src/data/OriginalArtifacts.ts');
const {OriginalRangedCombat,originalShotsPerRound,originalLauncherMultiplier}=require('../src/systems/OriginalRangedCombat.ts');
const {PlayerActionClock}=require('../src/systems/PlayerActionClock.ts');
const {LootSystem}=require('../src/systems/LootSystem.ts');
const {createShopKind,pileSize,generateShopInventory,SHOP_DEFINITIONS}=require('../src/shops/ShopConfig.ts');
const {Shop}=require('../src/shops/Shop.ts');
const {TownShopType}=require('../src/dungeon/TownGenerator.ts');
const {originalKnownTradeValue}=require('../src/shops/ShopTradePricing.ts');
const {shopListings}=require('../src/shops/ShopListings.ts');
const {canStack}=require('../src/items/BackpackRules.ts');
const {ARENA_ITEMS}=require('../src/systems/ArenaProfile.ts');
const rngFor=seed=>()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
const zero=()=>0,high=()=>.99999;
assert.equal(originalMissilePile(zero),6);assert.equal(originalMissilePile(high),42);
for(const k of ORIGINAL_RANGED_KINDS){
 const i=createMysteryOriginalRanged(k.id,20,high,'normal',0);assert(!i.equipmentKnown);assert.equal(i.toHit,0);assert.equal(i.damage?.bonus??i.additionalDamage,0);assert.equal(i.value,k.value);
 assert.deepEqual(originalEgoTickets(k.id,2),k.multiplier?[108,109,105,105,105,105,104,104,104,104]:[124,124,124,122,123,112,112,113,113,119,121]);
 for(const id of new Set(originalEgoTickets(k.id,2))){const ego=ORIGINAL_EGO_BY_ID.get(id),item=createMysteryOriginalRanged(k.id,20,()=>.5,'great',2,ego);assert.equal(item.originalEgoId,id);assert(!item.equipmentKnown);assert(item.value>=k.value+ego.cost);assert(ego.flags.filter(f=>!f.startsWith('IGNORE_')).every(f=>item.equipmentProperties?.flags?.includes(f)));}
 if(k.dice){assert.equal(createMysteryOriginalRanged(k.id,20,zero,'great',2).damage.count,9);const cursed=createMysteryOriginalRanged(k.id,127,zero,'normal',-2);assert.equal(cursed.originalEgoId,125);assert(cursed.cursed);assert.equal(cursed.value,0);assert.equal(rollOriginalEgo(k.id,0,-2,zero),undefined);}
}
console.log('PASS exact ranged ego ticket tables, all eleven base kinds, enchantments, capped dice, cursed ammunition, 6d7 floor piles');
const loot=new LootSystem(),seeded=()=>{loot.artifacts.reset();const rng=rngFor(5839);return Array.from({length:9000},()=>loot.generateOriginalAllocatedItem(100,rng)).filter(Boolean).filter(i=>i.type===ItemType.Launcher||i.type===ItemType.Ammunition);};
const items=seeded();assert.deepEqual(seeded(),items);assert.deepEqual([...new Set(items.map(i=>i.originalKindId))].sort((a,b)=>a-b),ORIGINAL_RANGED_KINDS.map(k=>k.id).sort((a,b)=>a-b));for(const i of items)assert(i.type===ItemType.Ammunition?i.quantity>=6&&i.quantity<=42:i.quantity===1);
console.log('PASS deterministic natural allocation of all eleven kinds, missile pile quantity and launcher singleton');
const shopDef=SHOP_DEFINITIONS.find(d=>d.type===TownShopType.Weaponsmith);const a=createShopKind(78,high,true);assert(a.equipmentKnown);assert.equal(pileSize(a,zero),16);assert.equal(pileSize(a,high),76);a.toHit=2;assert.equal(originalKnownTradeValue(a),11);assert.equal(pileSize(a,zero),11);a.toHit=100;assert.equal(pileSize(a,zero),1);
const stock=[];const rng=rngFor(777);for(let i=0;i<30;i++)stock.push(...generateShopInventory(shopDef,rng));assert(stock.some(i=>i.type===ItemType.Launcher));assert(stock.some(i=>i.type===ItemType.Ammunition));
const p=new Player(10,10);p.gold=10000;const arrow=createShopKind(78,high,true);const shop=new Shop('Weaponsmith',shopDef.acceptedTypes,[arrow,createShopKind(78,high,true)]);assert(shop.accepts(arrow));const cash=p.gold;assert(shop.buy(p,arrow));assert(shop.buy(p,shop.inventory[0]));assert.equal(p.inventory.length,1);assert.equal(p.inventory[0].quantity,2);assert.equal(p.gold,cash-2);assert(shop.sell(p,p.inventory[0]));assert.equal(p.inventory[0].quantity,1);assert.equal(shopListings(shop.inventory,true)[0].quantity,1);assert(canStack(createOriginalRangedItem(78),createShopKind(78,high,true)));console.log('PASS source store missile piles, natural shop stock, per-unit value, purchase/merge/sale conservation');
const bard=ORIGINAL_ARTIFACT_BY_ID.get(125);assert(isOriginalArtifactSupported(bard));assert(!isOriginalArtifactSupported(ORIGINAL_ARTIFACT_BY_ID.get(124)));assert(!isOriginalArtifactSupported(ORIGINAL_ARTIFACT_BY_ID.get(126)));const b=createOriginalArtifact(bard,true);assert.equal(b.value,20000);assert.equal(b.additionalDamage,19);assert.equal(b.toHit,17);assert.equal(b.weight,40);const registry=new OriginalArtifactRegistry();assert.equal(registry.roll(74,30,2,false,(()=>{const vals=[.99,0];return ()=>vals.shift()??0;})()).originalArtifactId,125);assert(registry.has(125));
const player=new Player(10,10),c=new PlayerActionClock();player.strengthIndex=18;const l=createMysteryOriginalRanged(76,20,()=>.5,'great',2,ORIGINAL_EGO_BY_ID.get(109));l.equipmentKnown=true;const ammo=createOriginalRangedItem(80);ammo.quantity=4;assert(player.addItem(l));assert(player.equipItem(l));assert(player.addItem(ammo));assert(player.equipItem(ammo));assert.equal(originalShotsPerRound(player),2);assert.equal(originalLauncherMultiplier(player),4);const s=new OriginalRangedCombat();assert(s.fire(player,c,{x:20,y:10},zero));assert.equal(c.waitMs,150);assert.equal(player.equippedAmmunition.quantity,3);player.strengthIndex=0;assert.equal(originalShotsPerRound(player),1);player.strengthIndex=18;assert(player.addItem(b));assert(player.equipItem(b));assert.equal(originalLauncherMultiplier(player),4);assert.equal(originalShotsPerRound(player),1);assert(player.effectiveStatusDefenses.freeAction);assert(player.applyOriginalDisenchantment((()=>{const v=[.19,.99,.19,.19];return ()=>v.shift()??.19;})())===true);assert.equal(b.additionalDamage,17);assert.equal(b.toHit,15);
console.log('PASS Bard artifact uniqueness and stats, actual Extra Shots action cost, heavy-launcher restriction, Extra Might and launcher disenchantment');
const r=createRuntime(42),arena=new modules.ArenaSession(r.game,r.app);try{arena.enter(1,12345);const g=arena.currentGame;g.giveArenaItem('artifact:125',1,true);g.giveArenaItem('ego:78:122',20,true);assert.equal(g.player.equippedLauncher.originalArtifactId,125);assert.equal(g.player.equippedAmmunition.quantity,20);assert(g.player.equippedAmmunition.equipmentProperties.flags.includes('BRAND_FIRE'));const profile=JSON.parse(JSON.stringify(g.exportArenaPlayer()));g.importArenaPlayer(profile);assert.deepEqual(JSON.parse(JSON.stringify(g.exportArenaPlayer())),profile);for(const id of [104,105,108,109,112,113,119,121,122,123,124,125])assert(ARENA_ITEMS.some(x=>x.id.endsWith(':'+id)&&x.id.startsWith('ego:')));console.log('PASS real Arena grant and profile round trip for magical launcher and stack, all twelve ranged ego examples');}finally{arena.exit();r.dispose();}
