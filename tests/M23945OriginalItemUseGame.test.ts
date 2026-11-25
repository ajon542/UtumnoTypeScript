/** The actual Game inventory handler, exercised without creating a Pixi app. */
jest.mock("pixi.js", () => ({
    Application: class {}, Container: class {}, Graphics: class {}, Sprite: class {},
    Text: class {}, Texture: class {}, Assets: {}, Rectangle: class {},
    AnimatedSprite: class {}, Ticker: class {}
}));

import { Game } from "../src/core/Game";
import { DungeonLevel } from "../src/dungeon/DungeonLevel";
import { GroundItem } from "../src/entities/GroundItem";
import { VisibilityState } from "../src/dungeon/Tile";
import { Player } from "../src/entities/Player";
import { createOriginalConsumable, originalConsumableKind } from "../src/data/OriginalConsumables";
import { ItemIdentification } from "../src/systems/ItemIdentification";
import { ConsumableSystem } from "../src/systems/ConsumableSystem";
import { PlayerActionClock } from "../src/systems/PlayerActionClock";

const make = () => {
    const game = Object.create(Game.prototype) as any;
    game.player = new Player(2,2);
    game.isGameOver = false;
    game.shopSystem = { isOpen: false };
    game.hud = {
        isInventoryOpen: true, isDroppingItem: false, inventoryPage: 0,
        setIdentifyingTarget: jest.fn(), updateInventory: jest.fn(), showItemNotice: jest.fn(), hideInventory: jest.fn()
    };
    game.playerActionClock = new PlayerActionClock();
    game.consumableSystem = new ConsumableSystem();
    game.itemIdentification = new ItemIdentification(() => 0.3);
    game.level = new DungeonLevel(40, 40, 5);
    game.groundItemSystem = { listItems: () => [] };
    game.treasureChestSystem = { listChests: () => [] };
    game.originalPressure = null;
    game.visibilitySystem = { update: jest.fn() };
    game.dungeonRenderer = { updateVisibility: jest.fn() };
    game.updateMonsterVisibility = jest.fn();
    game.updateHud = jest.fn();
    return game;
};
const item = (id: number) => createOriginalConsumable(originalConsumableKind(id)!)!;

describe("M2.39.45 original Game item-action and Identify selection", () => {
    beforeEach(() => { jest.spyOn(console,"log").mockImplementation(() => {}); });
    afterEach(() => jest.restoreAllMocks());

    test("character tab blocks hidden inventory actions without spending an action", () => {
        const game = make(), potion = item(248);
        game.player.addItem(potion);
        game.hud.isCharacterTabActive = true;
        game.handleKeyDown({key:"1"});
        game.handleKeyDown({key:"d"});
        game.handleKeyDown({key:"]"});
        expect(game.player.inventory).toEqual([potion]);
        expect(game.playerActionClock.waitMs).toBe(0);
        game.handleKeyDown({key:"Escape"});
        expect(game.hud.hideInventory).toHaveBeenCalled();
    });

    test("an Identify scroll can be cancelled without costing time or the scroll", () => {
        const game = make(), scroll = item(176), potion = item(248);
        game.player.addItem(scroll); game.player.addItem(potion);
        game.handleKeyDown({key:"2"});
        expect(game.pendingIdentificationScroll).toBe(scroll);
        expect(game.playerActionClock.waitMs).toBe(0);
        game.handleKeyDown({key:"Escape"});
        expect(game.pendingIdentificationScroll).toBeNull();
        expect(game.player.inventory).toEqual([potion,scroll]);
        expect(game.playerActionClock.waitMs).toBe(0);
    });

    test("selecting an unknown potion learns both kinds, consumes scroll and costs an action", () => {
        const game = make(), scroll = item(176), potion = item(248);
        game.player.addItem(scroll); game.player.addItem(potion);
        game.handleKeyDown({key:"2"});
        game.handleKeyDown({key:"1"});
        expect(game.pendingIdentificationScroll).toBeNull();
        expect(game.player.inventory).toEqual([potion]);
        expect(game.itemIdentification.displayName(potion)).toBe("Potion of Poison");
        expect(game.itemIdentification.isKnown(scroll)).toBe(true);
        expect(game.playerActionClock.waitMs).toBeGreaterThan(0);
        expect(game.hud.showItemNotice).toHaveBeenCalled();
    });

    test("unobserved use consumes item and uses one action but retains unknown appearance", () => {
        const game = make(), potion = item(237);
        game.player.addItem(potion); // full HP: no healing is observable
        game.handleKeyDown({key:"1"});
        expect(game.player.inventory).toHaveLength(0);
        expect(game.itemIdentification.isKnown(potion)).toBe(false);
        expect(game.itemIdentification.wasTried(potion)).toBe(true);
        expect(game.playerActionClock.waitMs).toBeGreaterThan(0);
    });

    test("actions cannot be spammed before the shared original cooldown expires", () => {
        const game = make(), first = item(237), second = item(240);
        game.player.health = 1;
        game.player.addItem(first); game.player.addItem(second);
        game.handleKeyDown({key:"1"});
        expect(game.player.inventory).toHaveLength(1);
        game.handleKeyDown({key:"1"});
        expect(game.player.inventory).toHaveLength(1);
        game.playerActionClock.update(game.playerActionClock.waitMs);
        game.handleKeyDown({key:"1"});
        expect(game.player.inventory).toHaveLength(0);
    });

    test("reading a scroll while blind spends neither scroll nor an action", () => {
        const game = make(), scroll = item(176), potion = item(237);
        game.player.blindnessRemainingMs = 2000;
        game.player.addItem(potion); game.player.addItem(scroll);
        game.handleKeyDown({key:"1"});
        expect(game.player.inventory).toHaveLength(2);
        expect(game.playerActionClock.waitMs).toBe(0);
        expect(game.pendingIdentificationScroll).toBeUndefined();
    });

    test("mapping uses one action, identifies the kind and refreshes fog", () => {
        const game = make(), scroll = item(189);
        game.player.addItem(scroll);
        game.handleKeyDown({key:"1"});
        expect(game.player.inventory).toHaveLength(0);
        expect(game.itemIdentification.isKnown(scroll)).toBe(true);
        expect(game.playerActionClock.waitMs).toBe(game.playerActionClock.moveActionMs);
        expect(game.level.getTile(12, 2).visibility).toBe(VisibilityState.Explored);
        expect(game.dungeonRenderer.updateVisibility).toHaveBeenCalled();
        expect(game.updateMonsterVisibility).toHaveBeenCalled();
    });

    test("no-result detection consumes a scroll but leaves its kind tried", () => {
        const game = make(), scroll = item(192);
        game.player.addItem(scroll);
        game.handleKeyDown({key:"1"});
        expect(game.player.inventory).toHaveLength(0);
        expect(game.itemIdentification.wasTried(scroll)).toBe(true);
        expect(game.itemIdentification.isKnown(scroll)).toBe(false);
        expect(game.playerActionClock.waitMs).toBe(game.playerActionClock.moveActionMs);
    });

    test("successful treasure detection identifies the kind but does not collect or identify loot", () => {
        const game = make(), scroll = item(192), mystery = item(237);
        const pile = new GroundItem(12, 2, { gold: 7, items: [mystery] });
        game.groundItemSystem.listItems = () => [pile];
        game.player.addItem(scroll);
        const gold = game.player.gold;
        game.handleKeyDown({key:"1"});
        expect(game.itemIdentification.isKnown(scroll)).toBe(true);
        expect(game.itemIdentification.isKnown(mystery)).toBe(false);
        expect(pile.detectedGold).toBe(true);
        expect(pile.detectedObjects).toBe(false);
        expect(game.player.gold).toBe(gold);
        expect(game.player.inventory).toHaveLength(0);
    });

    test("blind player cannot read any new exploration scroll", () => {
        for (const id of [189, 192, 193, 194, 197]) {
            const game = make(), scroll = item(id);
            game.player.blindnessRemainingMs = 2000;
            game.player.addItem(scroll);
            game.handleKeyDown({key:"1"});
            expect(game.player.inventory).toEqual([scroll]);
            expect(game.playerActionClock.waitMs).toBe(0);
            expect(game.itemIdentification.isKnown(scroll)).toBe(false);
        }
    });
    test("boldness uses one action, consumes a potion and identifies only when fear is removed", () => {
        const game = make(), first = item(259), second = item(259);
        game.player.addItem(first);
        game.player.addItem(second);
        game.handleKeyDown({key:"1"});
        expect(game.player.inventory[0].quantity).toBe(1);
        expect(game.itemIdentification.wasTried(first)).toBe(true);
        expect(game.playerActionClock.waitMs).toBe(game.playerActionClock.moveActionMs);
        game.playerActionClock.update(game.playerActionClock.waitMs);
        game.player.fearRemainingMs = 3000;
        game.handleKeyDown({key:"1"});
        expect(game.player.inventory).toHaveLength(0);
        expect(game.player.isAfraid).toBe(false);
        expect(game.itemIdentification.isKnown(first)).toBe(true);
    });

});
