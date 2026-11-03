import { DungeonContentOrchestrator } from "../src/systems/DungeonContentOrchestrator";
import { DungeonLevel } from "../src/dungeon/DungeonLevel";
import { Monster } from "../src/entities/Monster";
import { Player } from "../src/entities/Player";

describe("DungeonContentOrchestrator", () => {
    const level = (depth: number) => ({ depth } as DungeonLevel);
    const player = { x: 4, y: 7 } as Player;
    const monsters = [{ x: 8, y: 9 }] as Monster[];

    it("skips monster source in town but still delegates chest phase", () => {
        const monsterSource = { spawn: jest.fn(() => monsters) };
        const chestSource = { spawn: jest.fn() };
        const coordinator = new DungeonContentOrchestrator(monsterSource, chestSource);
        const result = coordinator.createMonsters(level(0), player);
        expect(result).toEqual([]);
        expect(monsterSource.spawn).not.toHaveBeenCalled();
        coordinator.createChests(level(0), player, result);
        expect(chestSource.spawn).toHaveBeenCalledWith(expect.objectContaining({ depth: 0 }), player, result);
    });

    it("preserves monster array identity and phase ordering", () => {
        const calls: string[] = [];
        const monsterSource = { spawn: jest.fn(() => { calls.push("monsters"); return monsters; }) };
        const chestSource = { spawn: jest.fn(() => { calls.push("chests"); }) };
        const coordinator = new DungeonContentOrchestrator(monsterSource, chestSource);
        const dungeon = level(5);
        const result = coordinator.createMonsters(dungeon, player);
        expect(result).toBe(monsters);
        expect(monsterSource.spawn).toHaveBeenCalledWith(dungeon, 4, 7);
        expect(calls).toEqual(["monsters"]);
        calls.push("renderer initialization");
        coordinator.createChests(dungeon, player, result);
        expect(chestSource.spawn).toHaveBeenCalledWith(dungeon, player, monsters);
        expect(calls).toEqual(["monsters", "renderer initialization", "chests"]);
    });
});
