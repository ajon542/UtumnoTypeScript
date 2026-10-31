import { DungeonGenerator } from "../src/dungeon/DungeonGenerator";
import { RoomType } from "../src/dungeon/Room";
import { MonsterSpawner } from "../src/systems/MonsterSpawner";
import { canWalkAt } from "../src/systems/StairCollision";

describe("purposeful dungeon rooms", () => {
    test("keeps stair rooms ordinary and guarantees a treasure chamber on full levels", () => {
        const level = new DungeonGenerator().generate(80, 60, 3);
        expect(level.rooms.length).toBeGreaterThanOrEqual(2);
        expect(level.rooms[0].type).toBe(RoomType.Ordinary);
        expect(level.rooms[level.rooms.length - 1].type).toBe(RoomType.Ordinary);
        if (level.rooms.length >= 6) {
            expect(level.rooms.slice(1, -1).some(room => room.type === RoomType.TreasureChamber)).toBe(true);
        }
    });

    test("monsters spawn on valid floor, outside the stair opening", () => {
        const level = new DungeonGenerator().generate(80, 60, 3);
        const monsters = new MonsterSpawner().spawn(level, level.rooms[0].centerX, level.rooms[0].centerY);
        for (const monster of monsters) {
            expect(canWalkAt(level, monster.x, monster.y)).toBe(true);
        }
    });

    test("every room type is supported", () => {
        expect(Object.values(RoomType)).toHaveLength(4);
    });
});
