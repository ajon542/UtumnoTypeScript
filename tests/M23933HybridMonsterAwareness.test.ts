import { DungeonLevel } from '../src/dungeon/DungeonLevel';
import { TileType } from '../src/dungeon/Tile';
import { MonsterType } from '../src/entities/Monster';
import { MonsterSystem } from '../src/systems/MonsterSystem';
import { PathfindingSystem } from '../src/systems/PathfindingSystem';

const level = () => {
    const map = new DungeonLevel(17, 17, 1);
    for (let y = 1; y < 16; y++) for (let x = 1; x < 16; x++) map.setTileType(x, y, TileType.Floor);
    return map;
};
const monster = (x: number, y: number) => ({
    x, y, type: MonsterType.SmallKobold, originalMode: true,
    originalRandomMovement: 0, health: 10, maxHealth: 10,
    isDead: false, immobile: false, canAct: () => true,
    originalBlows: []
});
const player = (x: number, y: number) => ({x, y, level: 1, health: 19, maxHealth: 19, takeDamage: jest.fn()});

describe('M2.39.33 awareness regression and navigation compatibility', () => {
    test('awareness cannot pass through a completely impassable wall barrier', () => {
        const map = level();
        for (let y = 1; y < 16; y++) map.setTileType(7, y, TileType.Wall);
        const system = new MonsterSystem(map), m = monster(5, 8), p = player(9, 8);
        const oldRandom = Math.random;
        Math.random = () => 0.99; // deterministic random-movement branch
        try { for (let i = 0; i < 12; i++) system.update([m as any], p as any, 'original'); }
        finally { Math.random = oldRandom; }
        expect(m.x).toBeLessThan(7); // senses through the wall but cannot cross it
        expect(new PathfindingSystem(map).findPathWithin({x:5,y:8}, {x:9,y:8}, 6)).toBeUndefined();
    });
    test('alerted monsters route around a wall through an available opening', () => {
        const map = level();
        for (let y = 3; y <= 8; y++) map.setTileType(7, y, TileType.Wall);
        const system = new MonsterSystem(map), m = monster(6, 5), p = player(9, 5);
        for (let i = 0; i < 8; i++) system.update([m as any], p as any, 'original');
        expect(m.x).toBeGreaterThan(7);
    });
    test('routing respects occupied monster cells', () => {
        const map = level(), path = new PathfindingSystem(map);
        const result = path.findPathWithin({x:4,y:4}, {x:8,y:4}, undefined, new Set(['5,4','5,3','5,5']));
        expect(result).toBeDefined();
        expect(result![0]).not.toEqual({x:5,y:4});
        expect(result!.some(point => ['5,4','5,3','5,5'].includes(`${point.x},${point.y}`))).toBe(false);
    });
    test('legacy four-way pathfinding is unchanged', () => {
        const path = new PathfindingSystem(level());
        expect(path.findNextStep({x:3,y:3},{x:6,y:6})).toEqual({x:3,y:4});
    });
});
