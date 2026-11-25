// Prevent Jest from loading PixiJS and its ESM-only earcut dependency.
// These tests invoke Game methods through its prototype, without rendering.
jest.mock("pixi.js", () => ({
    Application: class {},
    Container: class {},
    Graphics: class {},
    Sprite: class {},
    Text: class {},
    Texture: class {},
    Assets: {},
    Rectangle: class {},
    AnimatedSprite: class {},
    Ticker: class {},
}));

import { Game } from "../src/core/Game";
import { TileType, StairFacing } from "../src/dungeon/Tile";

// Exercise Game's portal/stair orchestration without constructing PixiJS renderers.
// The real loadLevel implementation is replaced only at the rendering boundary.
type PortalHarness = {
    depth: number;
    returnPortalDepth: number | null;
    player: { x: number; y: number };
    level: { getTile: (x: number, y: number) => { type: TileType; isWalkable: boolean; stairFacing?: StairFacing } };
    hud: { hideInventory: jest.Mock };
    playerActionClock: { tryStairs: jest.Mock };
    loadLevel: jest.Mock;
    teleportToTown: () => boolean;
    checkReturnPortal: () => boolean;
    checkStairs: () => boolean;
};

function makeHarness(depth = 4): PortalHarness {
    const game = Object.create(Game.prototype) as PortalHarness;
    game.depth = depth;
    game.returnPortalDepth = null;
    game.player = { x: 10, y: 10 };
    game.level = { getTile: () => ({ type: TileType.Floor, isWalkable: true }) };
    game.hud = { hideInventory: jest.fn() };
    // The original action clock now gates stair use in the real Game.
    game.playerActionClock = { tryStairs: jest.fn(() => true) };
    game.loadLevel = jest.fn();
    return game;
}

describe("Town portal gameplay regression", () => {
    test("using a portal from a dungeon remembers the depth and enters town", () => {
        const game = makeHarness(7);

        expect(game.teleportToTown()).toBe(true);
        expect(game.depth).toBe(0);
        expect(game.returnPortalDepth).toBe(7);
        expect(game.hud.hideInventory).toHaveBeenCalledTimes(1);
        expect(game.loadLevel).toHaveBeenCalledWith(0);
    });

    test("a portal cannot be used in town and does not clear the return destination", () => {
        const game = makeHarness(0);
        game.returnPortalDepth = 7;

        expect(game.teleportToTown()).toBe(false);
        expect(game.returnPortalDepth).toBe(7);
        expect(game.loadLevel).not.toHaveBeenCalled();
    });

    test("walking onto the return portal restores the saved depth once", () => {
        const game = makeHarness(0);
        game.returnPortalDepth = 7;
        game.player.x = 21;
        game.player.y = 19;

        expect(game.checkReturnPortal()).toBe(true);
        expect(game.depth).toBe(7);
        expect(game.returnPortalDepth).toBeNull();
        expect(game.loadLevel).toHaveBeenCalledWith(7);
        expect(game.checkReturnPortal()).toBe(false);
    });

    test("standing elsewhere in town does not activate the return portal", () => {
        const game = makeHarness(0);
        game.returnPortalDepth = 7;
        game.player.x = 20;
        game.player.y = 19;

        expect(game.checkReturnPortal()).toBe(false);
        expect(game.returnPortalDepth).toBe(7);
        expect(game.loadLevel).not.toHaveBeenCalled();
    });

    test("ascending stairs preserves the portal destination; descending clears it", () => {
        const game = makeHarness(1);
        game.returnPortalDepth = 7;
        game.level.getTile = (x, y) => ({
            type: x === 11 && y === 10 ? TileType.StairsUp : TileType.Floor,
            isWalkable: x !== 11 || y !== 10,
            stairFacing: x === 11 && y === 10 ? "W" : undefined
        });

        expect(game.checkStairs()).toBe(true);
        expect(game.depth).toBe(0);
        expect(game.returnPortalDepth).toBe(7);
        expect(game.loadLevel).toHaveBeenCalledWith(0, "down");

        game.level.getTile = (x, y) => ({
            type: x === 11 && y === 10 ? TileType.StairsDown : TileType.Floor,
            isWalkable: true
        });
        expect(game.checkStairs()).toBe(true);
        expect(game.depth).toBe(1);
        expect(game.returnPortalDepth).toBeNull();
        expect(game.loadLevel).toHaveBeenLastCalledWith(1, "up");
    });
});
