import { Monster, MonsterType } from '../src/entities/Monster';
import { Player } from '../src/entities/Player';
import { setOriginalMonsterMode } from '../src/data/OriginalMonsterMode';
import { originalXpThreshold } from '../src/data/OriginalExperience';

describe('M2.39.21 original experience progression', () => {
    beforeEach(() => setOriginalMonsterMode(true));
    afterEach(() => setOriginalMonsterMode(false));
    test.each([
        [MonsterType.GreyMold,3], [MonsterType.GiantWhiteMouse,1],
        [MonsterType.GiantYellowCentipede,2], [MonsterType.SmallKobold,5],
        [MonsterType.Kobold,5], [MonsterType.LargeBrownSnake,3],
        [MonsterType.FloatingEye,1], [MonsterType.RockLizard,2]
    ])('original race %s awards %s XP at player level 1', (type, expected) => {
        const monster = new Monster(0,0,type,1);
        expect(monster.originalExperienceNumerator).toBe(expected);
        const player = new Player(0,0);
        player.gainMonsterExperience(monster.originalExperienceNumerator!);
        expect(player.experience).toBe(expected);
    });
    test('uses absolute AngbandPlus XP thresholds, not incremental thresholds', () => {
        expect([1,2,3,4,5].map(originalXpThreshold)).toEqual([10,25,45,70,100]);
        const player = new Player(0,0);
        player.gainExperience(45);
        expect(player.level).toBe(4);
        expect(player.experience).toBe(45);
        expect(player.experienceToNextLevel).toBe(70);
    });
    test('fractional monster XP accumulates at level 2', () => {
        const player = new Player(0,0);
        player.gainExperience(10);
        expect(player.level).toBe(2);
        player.gainMonsterExperience(3);
        expect(player.experience).toBe(11);
        expect(player.experienceFraction).toBe(32768);
        player.gainMonsterExperience(3);
        expect(player.experience).toBe(13);
        expect(player.experienceFraction).toBe(0);
    });
    test('level up does not restore current health', () => {
        const player = new Player(0,0);
        player.takeDamage(5);
        const hp = player.health;
        player.gainExperience(10);
        expect(player.health).toBe(hp);
    });
});
