/**
 * M2.39.40e3 presentation-only movement improvements.
 * They may never grant free tiles or change original monster energy rates.
 */
jest.mock("pixi.js", () => ({
    Application: class {}, Container: class {}, Text: class {}, Graphics: class {},
    Sprite: class {}, Assets: { get: () => ({}) }
}));

import { InputSystem } from "../src/systems/InputSystem";
import { MonsterRendererManager } from "../src/rendering/MonsterRendererManager";
import { EntityRenderer } from "../src/rendering/EntityRenderer";
import { MonsterType } from "../src/entities/Monster";
import { TILE_SIZE } from "../src/core/GameConfig";
import { ORIGINAL_ENERGY_STEP_MS, ORIGINAL_ENERGY_PER_ACTION, energyAtSpeed } from "../src/systems/OriginalEnergy";
import { setOriginalMonsterMode } from "../src/data/OriginalMonsterMode";

const normalActionMs = ORIGINAL_ENERGY_STEP_MS * ORIGINAL_ENERGY_PER_ACTION / energyAtSpeed(110);

describe("M2.39.40e3 responsive turns and monster render continuity", () => {
    afterEach(() => setOriginalMonsterMode(false));

    test("a direction input can redirect the paid step without queuing an extra action", () => {
        setOriginalMonsterMode(true);
        const handlers = new Map<string, (event: any) => void>();
        const previousWindow = (globalThis as any).window;
        (globalThis as any).window = { addEventListener: (name: string, callback: (event: any) => void) => handlers.set(name, callback) };
        try {
            const facing = jest.fn();
            const move = jest.fn();
            const input = new InputSystem(
                { canvas: { addEventListener: jest.fn() } } as any,
                {} as any,
                () => ({} as any),
                () => true,
                jest.fn(),
                undefined,
                facing
            );
            const down = handlers.get("keydown")!;
            down({ key: "d", preventDefault: jest.fn() });
            expect(facing).toHaveBeenLastCalledWith([1, 0]);
            // Shared energy clock denies a tile move while old step is in progress.
            input.update(30, false, move, jest.fn());
            expect(move).not.toHaveBeenCalled();
            down({ key: "w", preventDefault: jest.fn() });
            expect(facing).toHaveBeenLastCalledWith([1, -1]);
            input.update(30, false, move, jest.fn());
            expect(move).not.toHaveBeenCalled();
            input.update(30, true, move, jest.fn());
            expect(move).toHaveBeenCalledTimes(1);
            expect(move).toHaveBeenLastCalledWith("numpad9");
        } finally {
            (globalThis as any).window = previousWindow;
        }
    });

    test("original normal and slow monsters interpolate across the next logical tick without changing it", () => {
        const manager = Object.create(MonsterRendererManager.prototype) as any;
        const renderer = { setDirection: jest.fn(), tweenToEntity: jest.fn(), updatePosition: jest.fn(), zIndex: 0 };
        const monster: any = { type: MonsterType.Kobold, originalMode: true, x: 2, y: 1 };
        manager.renderers = new Map([[monster, renderer]]);
        manager.updateVisibility = jest.fn();
        manager.update([monster], new Map([[monster, { x: 1, y: 1 }]]), {} as any);
        const duration = renderer.tweenToEntity.mock.calls[0][0] as number;
        expect(duration).toBeGreaterThan(normalActionMs);
        expect(duration).toBeLessThanOrEqual(normalActionMs + ORIGINAL_ENERGY_STEP_MS + 16);
        expect(renderer.updatePosition).not.toHaveBeenCalled();
        monster.type = MonsterType.LargeBrownSnake;
        monster.x = 3;
        manager.update([monster], new Map([[monster, { x: 2, y: 1 }]]), {} as any);
        expect(renderer.tweenToEntity.mock.calls[1][0]).toBeGreaterThan(duration);
    });

    test("a new monster tile smoothly retargets from its current drawn position, never snaps", () => {
        const renderer = Object.create(EntityRenderer.prototype) as any;
        renderer.entity = { x: 1, y: 0 };
        renderer.position = { x: 0, y: 0, set(x: number, y: number) { this.x = x; this.y = y; } };
        renderer.attackElapsedMs = 0;
        renderer.isPlayerSprite = false;
        renderer.moveDurationMs = 0;
        renderer.moveElapsedMs = 0;
        renderer.tweenToEntity(normalActionMs + ORIGINAL_ENERGY_STEP_MS);
        renderer.updateTween(normalActionMs);
        const atRetarget = renderer.position.x;
        expect(atRetarget).toBeGreaterThan(0);
        expect(atRetarget).toBeLessThan(TILE_SIZE);
        renderer.entity.x = 2;
        renderer.tweenToEntity(normalActionMs + ORIGINAL_ENERGY_STEP_MS);
        expect(renderer.position.x).toBe(atRetarget);
        renderer.updateTween(normalActionMs / 2);
        expect(renderer.position.x).toBeGreaterThan(atRetarget);
        expect(renderer.position.x).toBeLessThan(TILE_SIZE * 2);
    });
});
