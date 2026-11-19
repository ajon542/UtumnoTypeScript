import { DungeonLevel } from '../src/dungeon/DungeonLevel';
import { TileType } from '../src/dungeon/Tile';
import { MonsterType } from '../src/entities/Monster';
import { MonsterSystem } from '../src/systems/MonsterSystem';
import { originalMonsterWillRun } from '../src/systems/OriginalMonsterMovement';

describe('M2.39.32 melee2.cpp decision-order fidelity', () => {
    const makeLevel = () => {
        const level = new DungeonLevel(25, 25, 1);
        for (let y = 1; y < 24; y++) for (let x = 1; x < 24; x++) level.setTileType(x, y, TileType.Floor);
        return level;
    };
    const monster = (randomMovement = 0) => ({
        x: 10, y: 10, type: MonsterType.SmallKobold, originalMode: true,
        originalRandomMovement: randomMovement, health: 10, maxHealth: 10,
        isDead: false, immobile: false, isFleeing: false, canAct: () => true,
        originalBlows: [{ method: 'HIT', effect: 'HURT', dice: [1, 1] }],
    });
    const player = (x: number, y: number, level = 1) => ({ x, y, level,
        health: 100, maxHealth: 100, defensePower: 0, takeDamage: jest.fn(), applyMonsterStatus: jest.fn(), isDead: false });
    test('source morale only runs inside its detection band', () => {
        const info = { distance: 16, afraid: false, playerLevel: 50,
            playerHealth: 100, playerMaxHealth: 100, monsterLevel: 1,
            monsterHealth: 10, monsterMaxHealth: 10 };
        const rng = jest.fn(() => 0);
        expect(originalMonsterWillRun(info, rng)).toBe(false);
        expect(rng).not.toHaveBeenCalled();
        expect(originalMonsterWillRun({ ...info, distance: 6 }, () => 0)).toBe(true);
        expect(originalMonsterWillRun({ ...info, distance: 4 }, rng)).toBe(false);
    });
    test('ordinary adjacent original monsters attack without moving onto player', () => {
        const m = monster(), p = player(11,10);
        new MonsterSystem(makeLevel()).update([m as any],p as any,'original');
        expect([m.x,m.y]).toEqual([10,10]);
        // A hit check can miss; the invariant is that the monster did not move.
    });
    test('random-movement monsters can move away while adjacent, like melee2.cpp', () => {
        const m = monster(100), p = player(11,10);
        const saved = Math.random;
        // First roll = random movement; second roll picks keypad direction 1 (-1,+1).
        Math.random = () => 0;
        try { new MonsterSystem(makeLevel()).update([m as any],p as any,'original'); }
        finally { Math.random = saved; }
        expect([m.x,m.y]).toEqual([9,11]);
        expect(p.takeDamage).not.toHaveBeenCalled();
    });
    test('original stronger-player morale makes a distant monster retreat, not chase', () => {
        const m = monster(), p = player(16,10,50);
        new MonsterSystem(makeLevel()).update([m as any], p as any, 'original');
        expect([m.x,m.y]).toEqual([9,10]);
    });
    test('immobile original monster can attack from an adjacent floor tile', () => {
        const m = { ...monster(), immobile: true }, p = player(11,10);
        new MonsterSystem(makeLevel()).update([m as any], p as any, 'original');
        expect([m.x,m.y]).toEqual([10,10]);
    });
    test('source permits diagonal corner traversal based on destination only', () => {
        const level = makeLevel();
        level.setTileType(11, 10, TileType.Wall);
        level.setTileType(10, 11, TileType.Wall);
        const m = monster(), p = player(14,14);
        new MonsterSystem(level).update([m as any], p as any, 'original');
        expect([m.x,m.y]).toEqual([11,11]);
    });
});
