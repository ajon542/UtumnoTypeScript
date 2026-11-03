import { RoomType } from "../src/dungeon/Room";
import { ROOM_CONTENT_RULES, rollRoomMonsterCount, chestSpawnChance } from "../src/data/RoomContentConfig";
import { rollMonsterType } from "../src/data/MonsterSpawnSelection";
import { MonsterType } from "../src/entities/Monster";
import { MONSTER_DEFINITIONS } from "../src/data/MonsterConfig";

describe("room content configuration and RNG", () => {
    it("covers every room type", () => {
        expect(Object.values(RoomType).sort()).toEqual(Object.keys(ROOM_CONTENT_RULES).sort());
    });
    it("preserves den and guardroom single-draw ranges", () => {
        for (const [type, min, max] of [[RoomType.MonsterDen, 3, 4], [RoomType.Guardroom, 1, 2]] as const) {
            const low = jest.fn(() => 0);
            expect(rollRoomMonsterCount(type, low)).toBe(min);
            expect(low).toHaveBeenCalledTimes(1);
            const high = jest.fn(() => 0.999);
            expect(rollRoomMonsterCount(type, high)).toBe(max);
            expect(high).toHaveBeenCalledTimes(1);
        }
    });
    it("preserves ordinary > chance skip and conditional draw", () => {
        const chance = ROOM_CONTENT_RULES[RoomType.Ordinary].monsterChance;
        const skip = jest.fn(() => Math.min(1, chance + 0.01));
        if (chance < 1) {
            expect(rollRoomMonsterCount(RoomType.Ordinary, skip)).toBeNull();
            expect(skip).toHaveBeenCalledTimes(1);
        }
        const rolls = [0, 0.999];
        const rng = jest.fn(() => rolls.shift()!);
        expect(rollRoomMonsterCount(RoomType.Ordinary, rng)).toBe(ROOM_CONTENT_RULES[RoomType.Ordinary].maxMonsters);
        expect(rng).toHaveBeenCalledTimes(2);
    });
    it("preserves treasure chamber one or two RNG draws", () => {
        const fail = jest.fn(() => 0.65);
        expect(rollRoomMonsterCount(RoomType.TreasureChamber, fail)).toBe(0);
        expect(fail).toHaveBeenCalledTimes(1);
        const rolls = [0.649, 0.999];
        const success = jest.fn(() => rolls.shift()!);
        expect(rollRoomMonsterCount(RoomType.TreasureChamber, success)).toBe(2);
        expect(success).toHaveBeenCalledTimes(2);
    });
    it("retains chest chances by room", () => {
        expect(chestSpawnChance(RoomType.TreasureChamber)).toBe(1);
        expect(chestSpawnChance(RoomType.MonsterDen)).toBe(0.05);
        expect(chestSpawnChance(RoomType.Guardroom)).toBe(0.15);
    });
    it("does not roll monster type before goblins are eligible", () => {
        const rng = jest.fn(() => 0);
        const depth = MONSTER_DEFINITIONS[MonsterType.Goblin].spawn.minDepth - 1;
        expect(rollMonsterType(depth, rng)).toBe(MonsterType.Rat);
        expect(rng).not.toHaveBeenCalled();
    });
    it("rolls once on eligible depths and keeps orc priority", () => {
        const rng = jest.fn(() => 0);
        const depth = Math.max(MONSTER_DEFINITIONS[MonsterType.Goblin].spawn.minDepth, MONSTER_DEFINITIONS[MonsterType.Orc].spawn.minDepth);
        expect(rollMonsterType(depth, rng)).toBe(MonsterType.Orc);
        expect(rng).toHaveBeenCalledTimes(1);
    });
});
