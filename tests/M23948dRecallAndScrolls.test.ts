jest.mock("pixi.js", () => ({
    Application: class {}, Container: class {}, Graphics: class {}, Sprite: class {},
    Text: class {}, Texture: class {}, Assets: {}, Rectangle: class {}, AnimatedSprite: class {}, Ticker: class {}
}));
import { createOriginalLight } from "../src/data/OriginalLight";
import { Game } from "../src/core/Game";
import { Player } from "../src/entities/Player";
import { DungeonLevel } from "../src/dungeon/DungeonLevel";
import { TileType, VisibilityState } from "../src/dungeon/Tile";
import { ConsumableSystem } from "../src/systems/ConsumableSystem";
import { MonsterSpawner } from "../src/systems/MonsterSpawner";
import { OriginalDungeonPressure } from "../src/systems/OriginalDungeonPressure";
import { createOriginalConsumable, originalConsumableKind } from "../src/data/OriginalConsumables";
import { Monster, MonsterType } from "../src/entities/Monster";
import { ItemIdentification } from "../src/systems/ItemIdentification";
import { PlayerActionClock } from "../src/systems/PlayerActionClock";
import { SHOP_DEFINITIONS, generateShopInventory } from "../src/shops/ShopConfig";
import { TownShopType } from "../src/dungeon/TownGenerator";
import { VisibilitySystem } from "../src/systems/VisibilitySystem";

const scroll = (id: number) => createOriginalConsumable(originalConsumableKind(id)!)!;
function fixture() {
    const player = new Player(10,10);
    const level = new DungeonLevel(24,24,5);
    for (let y=1; y<23; y++) for (let x=1; x<23; x++) level.setTileType(x,y,TileType.Floor);
    const monsters: Monster[] = [];
    const blocked = [{x:9,y:9}];
    const pressure = new OriginalDungeonPressure(level,new MonsterSpawner(),monsters,player,()=>0,()=>blocked);
    return {player,level,monsters,pressure,blocked};
}
function gameFixture() {
    const f = fixture();
    const torch=createOriginalLight(346)!; f.player.addItem(torch); f.player.equipItem(torch);
    const game = Object.assign(Object.create(Game.prototype), {
        player:f.player, depth:5, deepestDepthReached:8, returnPortalDepth:3,
        input:{clear:jest.fn()}, loadLevel:jest.fn(), hud:{showItemNotice:jest.fn(),hideInventory:jest.fn()},
        level:f.level, monsters:f.monsters, originalPressure:f.pressure,
        monsterRenderers:{add:jest.fn()}, updateMonsterVisibility:jest.fn(),
        visibilitySystem:new VisibilitySystem(f.level),
        consumableSystem:new ConsumableSystem(), itemIdentification:new ItemIdentification(()=>0.3),
        playerActionClock:new PlayerActionClock()
    });
    return { ...f, game };
}

describe("M2.39.48d recall and remaining scrolls", () => {
    test("recall delay follows source bounds, and another scroll cancels it", () => {
        const p = new Player(1,1), c = new ConsumableSystem();
        expect(c.useOriginal(scroll(220),p,()=>0).observed).toBe(true);
        expect(p.recallRemainingMs).toBe(4800);
        expect(p.advanceRecall(4799)).toBe(false);
        expect(p.advanceRecall(1)).toBe(true);
        expect(p.advanceRecall(300)).toBe(false);
        c.useOriginal(scroll(220),p,()=>0.9999);
        expect(p.recallRemainingMs).toBe(10500);
        expect(c.useOriginal(scroll(220),p).observed).toBe(true);
        expect(p.recallRemainingMs).toBe(0);
    });
    test("recall transitions once to town and back to deepest depth, without a return portal", () => {
        const {game,player} = gameFixture();
        player.recallRemainingMs=100;
        expect(game.advanceWordOfRecall(99)).toBe(false);
        expect(game.advanceWordOfRecall(1)).toBe(true);
        expect(game.depth).toBe(0);
        expect(game.returnPortalDepth).toBeNull();
        expect(game.loadLevel.mock.calls).toEqual([[0]]);
        expect(game.advanceWordOfRecall(500)).toBe(false);
        player.recallRemainingMs=100;
        expect(game.advanceWordOfRecall(100)).toBe(true);
        expect(game.depth).toBe(8);
        expect(game.loadLevel.mock.calls).toEqual([[0],[8]]);
        expect(game.player).toBe(player);
    });
    test("actual item use schedules or cancels recall, consumes one scroll and identifies it", () => {
        const {game,player}=gameFixture(), first=scroll(220), second=scroll(220);
        player.addItem(first); game.useOriginalConsumable(first);
        expect(player.recallRemainingMs).toBeGreaterThan(0);
        expect(player.inventory).toHaveLength(0);
        expect(game.itemIdentification.isKnown(first)).toBe(true);
        expect(game.playerActionClock.waitMs).toBeGreaterThan(0);
        game.playerActionClock.update(game.playerActionClock.waitMs);
        player.addItem(second); game.useOriginalConsumable(second);
        expect(player.recallRemainingMs).toBe(0);
        expect(player.inventory).toHaveLength(0);
    });
    test("alchemist stocks original recall scrolls for the return journey", () => {
        const alchemist=SHOP_DEFINITIONS.find(s=>s.type===TownShopType.Alchemist)!;
        expect(generateShopInventory(alchemist).filter(i=>i.originalKindId===220).length).toBeGreaterThanOrEqual(2);
    });
    test("recall cannot rescue a dead player and clearing effects cancels recall", () => {
        const p=new Player(1,1); p.recallRemainingMs=100; p.health=0;
        expect(p.advanceRecall(100)).toBe(false);
        p.clearTimedStatusEffects(); expect(p.recallRemainingMs).toBe(0);
    });
    test("summoning adds live monsters, avoids occupied cells", () => {
        const {pressure,monsters,player,blocked}=fixture();
        pressure.traps.set("8,8",{x:8,y:8,known:false});
        const spawned=pressure.summonNearby();
        expect(spawned.length).toBeGreaterThan(0);
        expect(monsters).toEqual(spawned);
        expect(spawned.every(m=> !m.isDead && Math.max(Math.abs(m.x-player.x),Math.abs(m.y-player.y))<=4 && !(m.x===player.x && m.y===player.y) && !(m.x===8 && m.y===8) && !blocked.some(b=>b.x===m.x && b.y===m.y))).toBe(true);
    });
    test("creation only places hidden traps on unoccupied adjacent floor; destruction removes them", () => {
        const {pressure,level}=fixture();
        level.setTileType(11,11,TileType.Wall);
        expect(pressure.createAdjacentTraps()).toBe(6);
        expect(pressure.createAdjacentTraps()).toBe(0);
        expect([...pressure.traps.values()].every(t=>!t.known && !t.removed)).toBe(true);
        expect(pressure.traps.has("10,10")).toBe(false);
        expect(pressure.traps.has("9,9")).toBe(false);
        pressure.traps.set("15,15",{x:15,y:15,known:false});
        level.getTile(10,9)!.visibility=VisibilityState.Visible;
        expect(pressure.destroyAdjacentTraps()).toBe(true);
        expect(pressure.traps.get("10,9")!.removed).toBe(true);
        expect(pressure.triggerAt(10,9)).toBeNull();
        expect(pressure.traps.get("15,15")!.removed).toBeUndefined();
        expect(pressure.destroyAdjacentTraps()).toBe(false);
    });
    test("actual Game item use consumes summon scroll and renders its new monsters", () => {
        const {game,player,monsters}=gameFixture(), item=scroll(184);
        player.addItem(item); game.useOriginalConsumable(item);
        expect(player.inventory).toHaveLength(0);
        expect(monsters.length).toBeGreaterThan(0);
        expect(game.monsterRenderers.add).toHaveBeenCalled();
        expect(game.itemIdentification.isKnown(item)).toBe(true);
        expect(game.playerActionClock.waitMs).toBeGreaterThan(0);
    });
    test("actual Game item use creates unknown traps and marks the scroll tried", () => {
        const {game,player,pressure}=gameFixture(), item=scroll(203);
        player.addItem(item); game.useOriginalConsumable(item);
        expect(pressure.traps.size).toBeGreaterThan(0);
        expect(game.itemIdentification.isKnown(item)).toBe(false);
        expect(game.itemIdentification.wasTried(item)).toBe(true);
    });
    test("aggravation wakes nearby sleepers and identifies the scroll", () => {
        const {game,player,monsters}=gameFixture(), item=scroll(202);
        const m=new Monster(12,10,MonsterType.SmallKobold,5); m.originalSleep=100;
        monsters.push(m); player.addItem(item); game.useOriginalConsumable(item);
        expect(m.originalSleep).toBe(0);
        expect(m.originalHasteActions).toBe(10);
        expect(game.itemIdentification.isKnown(item)).toBe(true);
    });
});
