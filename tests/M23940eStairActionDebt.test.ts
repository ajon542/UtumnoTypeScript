// Verify the actual Game staircase orchestration without initializing PixiJS.
jest.mock("pixi.js", () => ({
    Application: class {}, Container: class {}, Graphics: class {}, Sprite: class {},
    Text: class {}, Texture: class {}, Assets: {}, Rectangle: class {},
    AnimatedSprite: class {}, Ticker: class {}
}));

import { Game } from "../src/core/Game";
import { TileType } from "../src/dungeon/Tile";
import { PlayerActionClock } from "../src/systems/PlayerActionClock";
import { ORIGINAL_ENERGY_STEP_MS } from "../src/systems/OriginalEnergy";
import { setOriginalMonsterMode } from "../src/data/OriginalMonsterMode";

const normalActionMs = ORIGINAL_ENERGY_STEP_MS * 10;

// The method under test is private in application code; expose it only in this test harness.
type StairHarness = {
    depth: number;
    returnPortalDepth: number | null;
    player: { x: number; y: number };
    level: { getTile: (x: number, y: number) => { type: TileType; isWalkable: boolean } };
    playerActionClock: PlayerActionClock;
    loadLevel: jest.Mock;
    checkStairs: () => boolean;
};

describe("M2.39.40e source-cost stairs through Game", () => {
    afterEach(() => setOriginalMonsterMode(false));
    test("two immediate E transitions cannot bypass action debt; rendering still happens immediately", () => {
        setOriginalMonsterMode(true);
        const game = Object.create(Game.prototype) as StairHarness;
        game.depth = 2;
        game.returnPortalDepth = null;
        game.player = { x: 10, y: 10 };
        game.level = { getTile: () => ({ type: TileType.StairsDown, isWalkable: true }) };
        game.playerActionClock = new PlayerActionClock();
        game.loadLevel = jest.fn();

        expect(game.checkStairs()).toBe(true);
        expect(game.depth).toBe(3);
        expect(game.loadLevel).toHaveBeenCalledTimes(1);
        expect(game.playerActionClock.waitMs).toBe(normalActionMs);

        expect(game.checkStairs()).toBe(false);
        expect(game.depth).toBe(3);
        expect(game.loadLevel).toHaveBeenCalledTimes(1);

        game.playerActionClock.update(normalActionMs - 1);
        expect(game.checkStairs()).toBe(false);
        game.playerActionClock.update(1);
        expect(game.checkStairs()).toBe(true);
        expect(game.depth).toBe(4);
        expect(game.loadLevel).toHaveBeenCalledTimes(2);
    });
});

describe("M2.39.40e actual Game movement spend", () => {
    afterEach(() => setOriginalMonsterMode(false));

    test("successful movement spends energy but a blocked repeat does not move", () => {
        setOriginalMonsterMode(true);
        const game = Object.create(Game.prototype) as any;
        game.player = { x: 4, y: 5, isParalyzed: false };
        game.playerActionClock = new PlayerActionClock();
        game.depth = 0;
        game.monsters = [];
        game.playerRenderer = { setDirection: jest.fn(), tweenToEntity: jest.fn() };
        game.treasureChestSystem = { getChestAt: () => null };
        game.movementSystem = { move: (player: { x: number; y: number }, dx: number, dy: number) => {
            player.x += dx;
            player.y += dy;
            return true;
        } };
        game.groundItemSystem = { pickup: () => null };
        game.dungeonRenderer = { updateVisibility: jest.fn() };
        game.updateMonsterVisibility = jest.fn();
        game.updateStairPrompt = jest.fn();
        game.checkReturnPortal = jest.fn();

        game.movePlayer(1, 0);
        expect(game.player.x).toBe(5);
        expect(game.playerActionClock.waitMs).toBe(normalActionMs);
        game.movePlayer(1, 0);
        expect(game.player.x).toBe(5);
        game.playerActionClock.update(normalActionMs);
        game.movePlayer(1, 0);
        expect(game.player.x).toBe(6);
    });
});
