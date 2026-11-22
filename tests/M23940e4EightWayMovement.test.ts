/** M2.39.40e4: eight-way controls and redirecting an existing paid step. */
jest.mock("pixi.js", () => ({
    Application: class {}, Container: class {}, Graphics: class {}, Sprite: class {},
    Text: class {}, Texture: class {}, Assets: {}, Rectangle: class {},
    AnimatedSprite: class {}, Ticker: class {}
}));

import {
    InputSystem, movementKey, movementVectorForKey, movementVectorForHeldKeys,
    movementKeyForVector
} from "../src/systems/InputSystem";
import { Game } from "../src/core/Game";
import { MovementSystem } from "../src/systems/MovementSystem";
import { PathfindingSystem } from "../src/systems/PathfindingSystem";
import { PlayerActionClock } from "../src/systems/PlayerActionClock";
import { DungeonLevel } from "../src/dungeon/DungeonLevel";
import { TileType } from "../src/dungeon/Tile";
import { Player } from "../src/entities/Player";
import { TILE_SIZE } from "../src/core/GameConfig";
import { setOriginalMonsterMode } from "../src/data/OriginalMonsterMode";

const EIGHT: Array<[string, number, number]> = [
    ["numpad7", -1, -1], ["numpad8", 0, -1], ["numpad9", 1, -1],
    ["numpad4", -1, 0], ["numpad6", 1, 0],
    ["numpad1", -1, 1], ["numpad2", 0, 1], ["numpad3", 1, 1]
];

function openLevel(width = 7, height = 7): DungeonLevel {
    const level = new DungeonLevel(width, height, 1);
    for (let y = 0; y < height; ++y) for (let x = 0; x < width; ++x) {
        level.setTileType(x, y, TileType.Floor);
    }
    return level;
}

function harness(): any {
    const game = Object.create(Game.prototype) as any;
    game.player = { x: 3, y: 3, isParalyzed: false };
    game.playerActionClock = new PlayerActionClock();
    game.depth = 0;
    game.monsters = [];
    const position = {
        x: 3 * TILE_SIZE, y: 3 * TILE_SIZE,
        set(x: number, y: number) { this.x = x; this.y = y; }
    };
    game.playerRenderer = {
        position, setDirection: jest.fn(), tweenToEntity: jest.fn(), isMovementTweenActive: true
    };
    game.treasureChestSystem = { getChestAt: () => null };
    game.movementSystem = {
        move: (player: { x: number; y: number }, dx: number, dy: number) => {
            player.x += dx;
            player.y += dy;
            return true;
        },
        canMoveFrom: (_x: number, _y: number, dx: number, dy: number) =>
            Math.max(Math.abs(dx), Math.abs(dy)) === 1
    };
    game.groundItemSystem = { pickup: jest.fn(() => null) };
    game.dungeonRenderer = { updateVisibility: jest.fn() };
    game.updateMonsterVisibility = jest.fn();
    game.updateStairPrompt = jest.fn();
    game.checkReturnPortal = jest.fn();
    return game;
}

describe("M2.39.40e4 original eight-direction tile movement", () => {
    afterEach(() => setOriginalMonsterMode(false));

    test.each(EIGHT)("%s moves exactly one adjacent square", (key, dx, dy) => {
        expect(movementVectorForKey(key)).toEqual([dx, dy]);
        expect(movementKeyForVector([dx, dy])).toEqual(key);
        const level = openLevel();
        const player = new Player(3, 3);
        expect(new MovementSystem(level).move(player, dx, dy)).toBe(true);
        expect([player.x, player.y]).toEqual([3 + dx, 3 + dy]);
    });

    test("numpad key code works with NumLock on or off; top-row number is not movement", () => {
        expect(movementKey({ key: "Home", code: "Numpad7" })).toBe("numpad7");
        expect(movementKey({ key: "7", code: "Numpad7" })).toBe("numpad7");
        expect(movementKey({ key: "7", code: "Digit7" })).toBe("7");
        expect(movementVectorForKey("7")).toBeUndefined();
    });

    test("simultaneous cardinal keys produce diagonals; newest opposite key wins", () => {
        expect(movementVectorForHeldKeys(new Set(["w", "d"]))).toEqual([1, -1]);
        expect(movementVectorForHeldKeys(new Set(["arrowleft", "arrowdown"]))).toEqual([-1, 1]);
        expect(movementVectorForHeldKeys(new Set(["a", "d"]))).toEqual([1, 0]);
        expect(movementVectorForHeldKeys(new Set(["d", "a"]))).toEqual([-1, 0]);
    });

    test("keydown and keyup update the actual intended movement, not just facing", () => {
        setOriginalMonsterMode(true);
        const handlers = new Map<string, (event: any) => void>();
        const oldWindow = (globalThis as any).window;
        (globalThis as any).window = { addEventListener: (name: string, cb: any) => handlers.set(name, cb) };
        try {
            const intents = jest.fn();
            const input = new InputSystem(
                { canvas: { addEventListener: jest.fn() } } as any, {} as any,
                () => ({} as any), () => true, jest.fn(), undefined, intents
            );
            const down = handlers.get("keydown")!;
            const up = handlers.get("keyup")!;
            down({ key: "w", code: "KeyW", preventDefault: jest.fn() });
            expect(intents).toHaveBeenLastCalledWith([0, -1]);
            down({ key: "d", code: "KeyD", preventDefault: jest.fn() });
            expect(intents).toHaveBeenLastCalledWith([1, -1]);
            expect((input as any).pendingMovementKey).toBe("d");
            const move = jest.fn();
            input.update(16, true, move, jest.fn());
            expect(move).toHaveBeenCalledWith("numpad9");
            up({ key: "w", code: "KeyW" });
            expect(intents).toHaveBeenLastCalledWith([1, 0]);
            input.update(16, true, move, jest.fn());
            expect(move).toHaveBeenLastCalledWith("numpad6");
        } finally {
            (globalThis as any).window = oldWindow;
        }
    });

    test("a consumed quick turn cannot replay as a ghost step after keys are released", () => {
        setOriginalMonsterMode(true);
        const handlers = new Map<string, (event: any) => void>();
        const oldWindow = (globalThis as any).window;
        (globalThis as any).window = { addEventListener: (name: string, cb: any) => handlers.set(name, cb) };
        try {
            let moving = false;
            const input = new InputSystem(
                { canvas: { addEventListener: jest.fn() } } as any, {} as any,
                () => ({} as any), () => true, jest.fn(), undefined, () => moving
            );
            const down = handlers.get("keydown")!;
            const up = handlers.get("keyup")!;
            const move = jest.fn();
            down({ key: "w", code: "KeyW", preventDefault: jest.fn() });
            input.update(16, true, move, jest.fn()); // first paid step begins
            moving = true;
            down({ key: "d", code: "KeyD", preventDefault: jest.fn() }); // redirected same step
            up({ key: "w", code: "KeyW" });
            up({ key: "d", code: "KeyD" });
            input.update(300, true, move, jest.fn()); // all keys released
            expect(move).toHaveBeenCalledTimes(1);
        } finally {
            (globalThis as any).window = oldWindow;
        }
    });

    test("diagonal target checks collision; no wall traversal or multi-tile moves", () => {
        const level = openLevel();
        level.setTileType(4, 2, TileType.Wall);
        const movement = new MovementSystem(level);
        const player = new Player(3, 3);
        expect(movement.move(player, 1, -1)).toBe(false);
        expect(movement.move(player, 2, 0)).toBe(false);
        expect(movement.move(player, 1, 1)).toBe(true);
        expect([player.x, player.y]).toEqual([4, 4]);
    });

    test("original mouse route and click-to-fight pathfinding use diagonals", () => {
        setOriginalMonsterMode(true);
        const path = new PathfindingSystem(openLevel());
        expect(path.findNextStep({ x: 1, y: 1 }, { x: 3, y: 3 })).toEqual({ x: 2, y: 2 });
    });

    test("turning halfway retains the unfinished step's other axis, with no free step", () => {
        setOriginalMonsterMode(true);
        const game = harness();
        game.movePlayer(0, -1);
        expect([game.player.x, game.player.y]).toEqual([3, 2]);
        const oneStep = game.playerActionClock.moveActionMs;
        expect(game.playerActionClock.waitMs).toBe(oneStep);
        // A frame has interpolated halfway towards the north tile.
        game.playerActionClock.update(oneStep / 2);
        game.playerRenderer.position.y = 2.5 * TILE_SIZE;
        game.redirectPlayerStep(1, 0);
        expect([game.player.x, game.player.y]).toEqual([4, 2]); // Up then Right -> northeast, not east of origin
        expect(game.playerRenderer.setDirection).toHaveBeenLastCalledWith("right");
        const remainingMs = game.playerRenderer.tweenToEntity.mock.lastCall[0];
        expect(remainingMs).toBe(oneStep);
        expect(game.playerActionClock.waitMs).toBe(oneStep); // debt extended, not reset for free
        game.movePlayer(1, 0);
        expect([game.player.x, game.player.y]).toEqual([4, 2]);
        expect(game.groundItemSystem.pickup).not.toHaveBeenCalled();
    });

    test("Down then Left halfway from (1,0) finishes at (0,1), never (0,0)", () => {
        setOriginalMonsterMode(true);
        const game = harness();
        game.player.x = 1;
        game.player.y = 0;
        game.playerRenderer.position.set(1 * TILE_SIZE, 0);
        const level = openLevel();
        game.movementSystem = new MovementSystem(level);

        game.movePlayer(0, 1); // paid action: (1,0) -> (1,1)
        expect([game.player.x, game.player.y]).toEqual([1, 1]);
        const actionMs = game.playerActionClock.moveActionMs;
        game.playerActionClock.update(actionMs / 2);
        game.playerRenderer.position.set(1 * TILE_SIZE, 0.5 * TILE_SIZE);

        expect(game.redirectPlayerStep(-1, 0)).toBe(true);
        expect([game.player.x, game.player.y]).toEqual([0, 1]);
        expect(game.activePlayerStep).toEqual({ originX: 1, originY: 0, targetX: 0, targetY: 1 });
        expect(game.playerRenderer.setDirection).toHaveBeenLastCalledWith("left");
        expect(game.playerRenderer.tweenToEntity).toHaveBeenLastCalledWith(actionMs);
        expect(game.playerActionClock.waitMs).toBe(actionMs);

        // The same action's cooldown cannot be used to take another free step.
        game.movePlayer(-1, 0);
        expect([game.player.x, game.player.y]).toEqual([0, 1]);
        expect(game.groundItemSystem.pickup).not.toHaveBeenCalled();
    });

    test("release Down, tap Left before arrival: input redirects to the next row", () => {
        setOriginalMonsterMode(true);
        const game = harness();
        game.player.x = 1;
        game.player.y = 0;
        game.playerRenderer.position.set(TILE_SIZE, 0);
        game.movementSystem = new MovementSystem(openLevel());
        const handlers = new Map<string, (event: any) => void>();
        const oldWindow = (globalThis as any).window;
        (globalThis as any).window = { addEventListener: (name: string, cb: any) => handlers.set(name, cb) };
        try {
            const input = new InputSystem(
                { canvas: { addEventListener: jest.fn() } } as any, {} as any,
                () => ({} as any), () => true, jest.fn(), undefined,
                ([dx, dy]) => game.redirectPlayerStep(dx, dy)
            );
            const moveKey = (key: string) => {
                const [dx, dy] = movementVectorForKey(key)!;
                game.movePlayer(dx, dy);
            };
            handlers.get("keydown")!({ key: "ArrowDown", code: "ArrowDown", preventDefault: jest.fn() });
            input.update(16, true, moveKey, jest.fn());
            expect([game.player.x, game.player.y]).toEqual([1, 1]);
            game.playerActionClock.update(150);
            game.playerRenderer.position.set(TILE_SIZE, TILE_SIZE / 2);
            handlers.get("keyup")!({ key: "ArrowDown", code: "ArrowDown" });
            handlers.get("keydown")!({ key: "ArrowLeft", code: "ArrowLeft", preventDefault: jest.fn() });
            expect([game.player.x, game.player.y]).toEqual([0, 1]);
            handlers.get("keyup")!({ key: "ArrowLeft", code: "ArrowLeft" });
            const blockedExtraMove = jest.fn(moveKey);
            input.update(300, true, blockedExtraMove, jest.fn());
            expect(blockedExtraMove).not.toHaveBeenCalled();
        } finally {
            (globalThis as any).window = oldWindow;
        }
    });

    test("the orthogonal redirected destination is checked for walls and monsters", () => {
        setOriginalMonsterMode(true);
        const game = harness();
        const level = openLevel();
        game.movementSystem = new MovementSystem(level);
        game.movePlayer(0, 1); // (3,3) -> (3,4)
        level.setTileType(2, 4, TileType.Wall);
        expect(game.redirectPlayerStep(-1, 0)).toBe(false);
        expect([game.player.x, game.player.y]).toEqual([3, 4]);
        level.setTileType(2, 4, TileType.Floor);
        game.monsters.push({ x: 2, y: 4, isDead: false });
        expect(game.redirectPlayerStep(-1, 0)).toBe(false);
        expect([game.player.x, game.player.y]).toEqual([3, 4]);
        game.monsters = [];
        expect(game.redirectPlayerStep(-1, 0)).toBe(true);
        expect([game.player.x, game.player.y]).toEqual([2, 4]);
    });

    test("an explicit two-key diagonal and a reversed direction stay origin-relative", () => {
        setOriginalMonsterMode(true);
        const diagonal = harness();
        diagonal.movePlayer(0, 1);
        expect(diagonal.redirectPlayerStep(-1, 1)).toBe(true);
        expect([diagonal.player.x, diagonal.player.y]).toEqual([2, 4]);
        expect(diagonal.redirectPlayerStep(-1, 0)).toBe(false); // remains on same diagonal

        const reverse = harness();
        reverse.movePlayer(0, 1);
        expect(reverse.redirectPlayerStep(0, -1)).toBe(true);
        expect([reverse.player.x, reverse.player.y]).toEqual([3, 2]);
    });

    test("retarget may not jump beyond one tile from the action's origin", () => {
        setOriginalMonsterMode(true);
        const game = harness();
        game.movePlayer(0, -1);
        game.redirectPlayerStep(2, -1);
        expect([game.player.x, game.player.y]).toEqual([3, 2]);
        game.movementSystem.canMoveFrom = () => false;
        game.redirectPlayerStep(1, 0);
        expect([game.player.x, game.player.y]).toEqual([3, 2]);
        game.movementSystem.canMoveFrom = () => true;
        game.monsters.push({ x: 4, y: 2, isDead: false });
        game.redirectPlayerStep(1, 0);
        expect([game.player.x, game.player.y]).toEqual([3, 2]);
    });

    test("diagonal and cardinal player actions cost identical energy", () => {
        setOriginalMonsterMode(true);
        const game = harness();
        game.movePlayer(1, -1);
        expect(game.playerActionClock.waitMs).toBe(game.playerActionClock.moveActionMs);
    });
});
