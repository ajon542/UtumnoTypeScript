/** The actual Game inventory handler, exercised without creating a Pixi app. */
jest.mock("pixi.js", () => ({
    Application: class {}, Container: class {}, Graphics: class {}, Sprite: class {},
    Text: class {}, Texture: class {}, Assets: {}, Rectangle: class {},
    AnimatedSprite: class {}, Ticker: class {}
}));

import { Game } from "../src/core/Game";
import { Player } from "../src/entities/Player";
import { createOriginalConsumable, originalConsumableKind } from "../src/data/OriginalConsumables";
import { ItemIdentification } from "../src/systems/ItemIdentification";
import { ConsumableSystem } from "../src/systems/ConsumableSystem";
import { PlayerActionClock } from "../src/systems/PlayerActionClock";
import { setOriginalMonsterMode } from "../src/data/OriginalMonsterMode";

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
    game.visibilitySystem = { update: jest.fn() };
    game.dungeonRenderer = { updateVisibility: jest.fn() };
    game.updateMonsterVisibility = jest.fn();
    game.updateHud = jest.fn();
    return game;
};
const item = (id: number) => createOriginalConsumable(originalConsumableKind(id)!)!;

describe("M2.39.45 original Game item-action and Identify selection", () => {
    beforeEach(() => { setOriginalMonsterMode(true); jest.spyOn(console,"log").mockImplementation(() => {}); });
    afterEach(() => { setOriginalMonsterMode(false); jest.restoreAllMocks(); });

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
});
