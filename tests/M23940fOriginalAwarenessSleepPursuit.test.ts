import { MONSTER_DEFINITIONS, MonsterType } from '../src/data/MonsterConfig';
import { setOriginalMonsterMode } from '../src/data/OriginalMonsterMode';
import { DungeonLevel } from '../src/dungeon/DungeonLevel';
import { TileType } from '../src/dungeon/Tile';
import { Monster } from '../src/entities/Monster';
import { MonsterSystem } from '../src/systems/MonsterSystem';
import {
    ORIGINAL_HUMAN_WARRIOR_STEALTH,
    originalMonsterDistance,
    originalMonsterSensesPlayer,
    originalSleepAfterAction,
    originalStartingSleep
} from '../src/systems/OriginalMonsterAwareness';

describe('M2.39.40f AngbandPlus awareness, sleep and pursuit fidelity', () => {
    beforeEach(() => setOriginalMonsterMode(true));
    afterEach(() => setOriginalMonsterMode(false));

    test('r_info I fields distinguish awareness, AC and sleep (not interchanged)', () => {
        const snake = MONSTER_DEFINITIONS[MonsterType.LargeBrownSnake];
        expect([snake.originalAwareness, snake.originalArmorClass, snake.originalSleep]).toEqual([4, 35, 99]);
        const ant = MONSTER_DEFINITIONS[MonsterType.GiantBlackAnt];
        expect([ant.originalAwareness, ant.originalArmorClass, ant.originalSleep]).toEqual([8, 20, 80]);
        const kobold = MONSTER_DEFINITIONS[MonsterType.SmallKobold];
        expect([kobold.originalAwareness, kobold.originalArmorClass, kobold.originalSleep]).toEqual([20, 16, 10]);
        expect([MONSTER_DEFINITIONS[MonsterType.GreyMold].originalAwareness,
            MONSTER_DEFINITIONS[MonsterType.GreyMold].originalArmorClass,
            MONSTER_DEFINITIONS[MonsterType.GreyMold].originalSleep]).toEqual([2, 1, 0]);
    });

    test('all imported races preserve the source I line field order', () => {
        // Source: NickMcConnell AngbandPlus dat/r_info.txt and init1.cpp.
        const expected: ReadonlyArray<readonly [MonsterType, number, number, number]> = [
            [MonsterType.GreyMold, 2, 1, 0],
            [MonsterType.GiantYellowCentipede, 8, 12, 30],
            [MonsterType.GiantWhiteCentipede, 7, 10, 40],
            [MonsterType.WhiteIckyThing, 12, 7, 10],
            [MonsterType.GiantWhiteMouse, 8, 4, 20],
            [MonsterType.LargeBrownSnake, 4, 35, 99],
            [MonsterType.SmallKobold, 20, 16, 10],
            [MonsterType.Kobold, 20, 16, 10],
            [MonsterType.FloatingEye, 2, 6, 10],
            [MonsterType.RockLizard, 20, 4, 15],
            [MonsterType.GiantGreenFrog, 12, 8, 30],
            [MonsterType.GiantBlackAnt, 8, 20, 80],
            [MonsterType.GiantWhiteRat, 8, 7, 30],
        ];
        for (const [type, aaf, ac, sleep] of expected) {
            const definition = MONSTER_DEFINITIONS[type];
            expect([definition.originalAwareness, definition.originalArmorClass, definition.originalSleep])
                .toEqual([aaf, ac, sleep]);
        }
    });

    test('approximate distance follows monster.cpp, not Chebyshev adjacency', () => {
        expect(originalMonsterDistance(1, 1, 5, 5)).toBe(6);
        expect(originalMonsterDistance(1, 1, 9, 1)).toBe(8);
        expect(originalMonsterDistance(1, 1, 3, 2)).toBe(2);
    });

    test('racial aaf senses through walls; LOS provides additional ten-tile sight', () => {
        expect(originalMonsterSensesPlayer(8, 8, false)).toBe(true);
        expect(originalMonsterSensesPlayer(9, 8, false)).toBe(false);
        expect(originalMonsterSensesPlayer(9, 8, true)).toBe(true);
        expect(originalMonsterSensesPlayer(11, 8, true)).toBe(false);
        expect(originalMonsterSensesPlayer(11, 20, false)).toBe(true);
        expect(originalMonsterSensesPlayer(100, 110, true)).toBe(false);
    });

    test('source initial sleep uses 2*sleep + randint(sleep*10)', () => {
        expect(originalStartingSleep(0, () => {throw new Error('No random draw for non-sleeper');})).toBe(0);
        expect(originalStartingSleep(10, () => 0)).toBe(21);
        expect(originalStartingSleep(10, () => 0.999999)).toBe(120);
        expect(originalStartingSleep(99, () => 0)).toBe(199);
    });

    test('sleep notice uses source stealth noise and exact distance reduction', () => {
        expect(ORIGINAL_HUMAN_WARRIOR_STEALTH).toBe(2);
        expect(originalSleepAfterAction(30, 5, 2, () => 0)).toBe(10);
        expect(originalSleepAfterAction(10, 5, 2, () => 0)).toBe(0);
        expect(originalSleepAfterAction(30, 25, 2, () => 0)).toBe(26);
        expect(originalSleepAfterAction(30, 60, 2, () => 0)).toBe(29);
        expect(originalSleepAfterAction(30, 5, 2, () => 0.999)).toBe(30);
        expect(originalSleepAfterAction(30, 5, 2, () => 0.999, true)).toBe(0);
    });

    test('spawned source sleeper wakes when struck; legacy creatures do not acquire sleep', () => {
        const m = new Monster(3, 3, MonsterType.GiantBlackAnt, 2);
        m.initializeOriginalSleep(() => 0);
        expect(m.originalSleep).toBe(161); // sleep 80, minimum initial counter
        expect(m.processOriginalSleep(4, () => 0)).toBe(true);
        expect(m.originalSleep).toBe(136);
        m.takeDamage(1);
        expect(m.originalSleep).toBe(0);
        setOriginalMonsterMode(false);
        const rat = new Monster(3, 3, MonsterType.Rat, 1);
        rat.initializeOriginalSleep(() => 0);
        expect(rat.originalSleep).toBe(0);
    });

    test('awake monster senses inside aaf even through a wall and routes around it', () => {
        const map = new DungeonLevel(15, 9, 1);
        for (let y = 1; y < 8; y++) for (let x = 1; x < 14; x++) map.setTileType(x, y, TileType.Floor);
        map.setTileType(6, 4, TileType.Wall); // blocks LOS but not the nearby detour
        const monster = new Monster(4, 4, MonsterType.SmallKobold, 1);
        const player = { x: 9, y: 4, level: 1, health: 19, maxHealth: 19 };
        const system = new MonsterSystem(map);
        for (let i = 0; i < 20; i++) system.update([monster], player as any, 'original');
        expect(monster.x).toBeGreaterThan(4);
    });

    test('unaware monsters do not randomly wander or remember a player outside sensing range', () => {
        const map = new DungeonLevel(50, 5, 1);
        for (let x = 1; x < 49; x++) map.setTileType(x, 2, TileType.Floor);
        const monster = new Monster(2, 2, MonsterType.SmallKobold, 1);
        const player = { x: 45, y: 2, level: 1, health: 19, maxHealth: 19 };
        const system = new MonsterSystem(map);
        const random = jest.spyOn(Math, 'random').mockReturnValue(0);
        try {
            for (let i = 0; i < 35; i++) system.update([monster], player as any, 'original');
            expect([monster.x, monster.y]).toEqual([2, 2]);
        } finally { random.mockRestore(); }
    });
});
