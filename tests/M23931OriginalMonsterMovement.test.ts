import { DungeonLevel } from '../src/dungeon/DungeonLevel';
import { TileType } from '../src/dungeon/Tile';
import { MonsterType } from '../src/entities/Monster';
import { MonsterSystem } from '../src/systems/MonsterSystem';
import { originalMoveDirections, originalRandomDirection } from '../src/systems/OriginalMonsterMovement';

describe('M2.39.31 original melee2.cpp local direction choice', () => {
    test('approaches diagonally when both axes differ', () => {
        expect(originalMoveDirections(5,5,8,8)[0]).toEqual([1,1]);
        expect(originalMoveDirections(8,8,5,5)[0]).toEqual([-1,-1]);
        expect(originalMoveDirections(5,8,8,5)[0]).toEqual([1,-1]);
        expect(originalMoveDirections(8,5,5,8)[0]).toEqual([-1,1]);
    });
    test('cardinal preference when target is nearly on same axis', () => {
        expect(originalMoveDirections(5,5,12,6)[0]).toEqual([1,0]);
        expect(originalMoveDirections(5,5,6,12)[0]).toEqual([0,1]);
        expect(originalMoveDirections(5,5,5,12)[0]).toEqual([0,1]);
    });
    test('uses original ordered alternatives around obstructions', () => {
        const options = originalMoveDirections(5,5,8,8);
        expect(options).toHaveLength(5);
        expect(options).toEqual([[1,1],[1,0],[0,1],[1,-1],[-1,1]]);
    });
    test('retreat reverses movement direction', () => {
        expect(originalMoveDirections(5,5,8,8,true)[0]).toEqual([-1,-1]);
    });
    test('random movement selects one of eight keypad directions per attempt', () => {
        expect(originalRandomDirection(() => 0)).toEqual([-1,1]);
        expect(originalRandomDirection(() => 0.999)).toEqual([1,-1]);
    });
});


describe('original MonsterSystem integration', () => {
    const makeLevel = () => {
        const level = new DungeonLevel(15, 15, 1);
        for (let y = 1; y < 14; y++) for (let x = 1; x < 14; x++) level.setTileType(x, y, TileType.Floor);
        return level;
    };
    const makeMonster = () => ({
        x: 3, y: 3, type: MonsterType.SmallKobold, originalMode: true,
        originalRandomMovement: 0, health: 10, maxHealth: 10,
        isDead: false, immobile: false, isFleeing: false,
        canAct: () => true
    });
    test('pursues diagonally rather than using legacy cardinal BFS', () => {
        const monster = makeMonster();
        new MonsterSystem(makeLevel()).update([monster as any], { x: 8, y: 8 } as any, 'original');
        expect([monster.x, monster.y]).toEqual([4,4]);
    });
    test('tries original secondary direction if preferred tile is blocked', () => {
        const level = makeLevel();
        level.setTileType(4, 4, TileType.Wall);
        const monster = makeMonster();
        new MonsterSystem(level).update([monster as any], { x: 8, y: 8 } as any, 'original');
        expect([monster.x, monster.y]).toEqual([4,3]);
    });
    test('does not move through a tile occupied by another monster', () => {
        const monster = makeMonster();
        const blocker = { ...makeMonster(), x: 4, y: 4, canAct: () => false };
        new MonsterSystem(makeLevel()).update([monster as any, blocker as any], { x: 8, y: 8 } as any, 'original');
        expect([monster.x, monster.y]).toEqual([4,3]);
    });
});
