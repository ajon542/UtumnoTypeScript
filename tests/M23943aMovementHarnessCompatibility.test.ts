/** M2.39.43a: regression for prototype-only movement test harnesses.
 * Real Game/MonsterRendererManager instances have renderer state, but older
 * isolated movement tests deliberately bypass constructors and field setup.
 */
jest.mock("pixi.js", () => ({
    Application: class {}, Container: class {}, Graphics: class {}, Sprite: class {},
    Text: class {}, Texture: class {}, Assets: {}, Rectangle: class {},
    AnimatedSprite: class {}, Ticker: class {}
}));

import { Game } from "../src/core/Game";
import { MonsterRendererManager } from "../src/rendering/MonsterRendererManager";
import { MonsterType } from "../src/entities/Monster";
import { PlayerActionClock } from "../src/systems/PlayerActionClock";
import { setOriginalMonsterMode } from "../src/data/OriginalMonsterMode";

describe("M2.39.43a prototype-only movement harness compatibility", () => {
    afterEach(() => setOriginalMonsterMode(false));

    test("player's paid movement needs no renderer manager in an isolated Game harness", () => {
        setOriginalMonsterMode(true);
        const game = Object.create(Game.prototype) as any;
        game.player = {x: 4, y: 4, isParalyzed: false};
        game.playerActionClock = new PlayerActionClock();
        game.monsters = [];
        game.depth = 1;
        game.playerRenderer = {setDirection: jest.fn(), tweenToEntity: jest.fn()};
        game.treasureChestSystem = {getChestAt: () => null};
        game.movementSystem = {move: (player:any, dx:number, dy:number) => {
            player.x += dx;
            player.y += dy;
            return true;
        }};
        // The older tests omit game.monsterRenderers entirely.
        game.movePlayer(1, 0);
        expect([game.player.x, game.player.y]).toEqual([5, 4]);
        expect(game.playerRenderer.tweenToEntity).toHaveBeenCalledTimes(1);
    });

    test("a partial renderer manager records and clears in-flight monster occupancy", () => {
        const manager = Object.create(MonsterRendererManager.prototype) as any;
        const monster: any = {
            x: 2, y: 1, isDead: false, originalMode: true, type: MonsterType.Kobold
        };
        const renderer: any = {
            setDirection: jest.fn(), tweenToEntity: jest.fn(),
            updatePosition: jest.fn(), updateTween: jest.fn(),
            isMovementTweenActive: true, zIndex: 0
        };
        manager.renderers = new Map([[monster, renderer]]);
        manager.updateVisibility = jest.fn();
        manager.update([monster], new Map([[monster, {x: 1, y: 1}]]), {} as any);
        expect(manager.getMonsterLeaving(1, 1)).toBe(monster);
        expect(manager.getMonsterLeaving(2, 1)).toBeUndefined();
        // A head-on sprite swap now counts as a swept-path overlap, even
        // though the old midpoint-only diagonal test missed it.
        expect(manager.crossesMovingMonster({x: 2, y: 1}, {x: 1, y: 1})).toBe(true);
        renderer.isMovementTweenActive = false;
        manager.updateTweens(300);
        expect(manager.getMonsterLeaving(1, 1)).toBeUndefined();
    });
});
