/**
 * M2.39.40e1: movement must animate over the action-cost interval instead of
 * jumping 140ms into an original-mode movement cooldown.
 * No changes to movement eligibility, tile collisions or monster energy.
 */
jest.mock("pixi.js", () => ({
    Application: class {}, Container: class {}, Graphics: class {}, Sprite: class {},
    Text: class {}, Texture: class {}, Assets: {}, Rectangle: class {},
    AnimatedSprite: class {}, Ticker: class {}
}));

import { Game } from "../src/core/Game";
import { TILE_SIZE } from "../src/core/GameConfig";
import { EntityRenderer } from "../src/rendering/EntityRenderer";
import { PlayerActionClock } from "../src/systems/PlayerActionClock";
import { ORIGINAL_ENERGY_STEP_MS } from "../src/systems/OriginalEnergy";
import { setOriginalMonsterMode } from "../src/data/OriginalMonsterMode";

function gameHarness(): any {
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
    return game;
}

const normalActionMs = ORIGINAL_ENERGY_STEP_MS * 10;

describe("M2.39.40e1 continuous movement interpolation", () => {
    afterEach(() => setOriginalMonsterMode(false));

    test("original movement tween fills its entire shared action cooldown", () => {
        setOriginalMonsterMode(true);
        const game = gameHarness();
        game.movePlayer(1, 0);
        expect(game.player.x).toBe(5);
        expect(game.playerActionClock.waitMs).toBe(normalActionMs);
        expect(game.playerRenderer.tweenToEntity).toHaveBeenCalledWith(normalActionMs);
        game.playerActionClock.update(normalActionMs - 1);
        game.movePlayer(1, 0);
        expect(game.player.x).toBe(5);
        game.playerActionClock.update(1);
        game.movePlayer(1, 0);
        expect(game.player.x).toBe(6);
        expect(game.playerRenderer.tweenToEntity).toHaveBeenLastCalledWith(normalActionMs);
    });

    test("legacy movement keeps its responsive 140ms animation", () => {
        setOriginalMonsterMode(false);
        const game = gameHarness();
        // Object.create(Game.prototype) bypasses Game's field initializers.
        // Reproduce its legacy 140 ms duration in this prototype-only harness.
        game.playerMoveDurationMs = 140;
        game.movePlayer(1, 0);
        expect(game.playerRenderer.tweenToEntity).toHaveBeenCalledWith(140);
    });

    test("EntityRenderer interpolation moves smoothly at intermediate frames", () => {
        // Prototype-only harness exercises the production tween calculation
        // without opening a Pixi canvas in Node/Jest.
        const renderer = Object.create(EntityRenderer.prototype) as any;
        renderer.entity = { x: 1, y: 0 };
        renderer.position = {
            x: 0, y: 0,
            set(x: number, y: number) { this.x = x; this.y = y; }
        };
        renderer.attackElapsedMs = 0;
        renderer.isPlayerSprite = false;
        renderer.moveDurationMs = 0;
        renderer.moveElapsedMs = 0;
        renderer.tweenToEntity(500);

        renderer.updateTween(125);
        expect(renderer.position.x).toBeCloseTo(TILE_SIZE * 0.25);
        renderer.updateTween(125);
        expect(renderer.position.x).toBeCloseTo(TILE_SIZE * 0.5);
        renderer.updateTween(125);
        expect(renderer.position.x).toBeCloseTo(TILE_SIZE * 0.75);
        renderer.updateTween(125);
        expect(renderer.position.x).toBeCloseTo(TILE_SIZE);
        expect(renderer.moveDurationMs).toBe(0);
    });
});
