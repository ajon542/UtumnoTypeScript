import { DungeonLevel } from "../src/dungeon/DungeonLevel";
import { Room } from "../src/dungeon/Room";
import { TileType } from "../src/dungeon/Tile";
import { findMonsterSpawnPosition, listChestSpawnPositions } from "../src/systems/DungeonContentPlacement";
import { MONSTER_PLACEMENT_RULES } from "../src/data/MonsterPlacementConfig";

function floorRoom(): { level: DungeonLevel; room: Room } {
    const level = new DungeonLevel(20, 20, 1);
    const room = new Room(5, 5, 3, 3);
    for (let y = 5; y < 8; y++) for (let x = 5; x < 8; x++) level.setTileType(x, y, TileType.Floor);
    return { level, room };
}

describe("Dungeon content placement parity", () => {
    test("monster attempt uses x then y, skips player and occupied positions", () => {
        const { level, room } = floorRoom();
        const draws = [0, 0, 0, 0, 0.5, 0.5, 0.99, 0.99];
        const random = jest.fn(() => draws.shift() ?? 0);
        const result = findMonsterSpawnPosition(level, room, [{ x: 6, y: 6 }], 5, 5, random);
        expect(result).toEqual({ x: 7, y: 7 });
        expect(random).toHaveBeenCalledTimes(8);
    });

    test("exhausts attempts with exactly two random calls per attempt", () => {
        const { level, room } = floorRoom();
        const random = jest.fn(() => 0);
        expect(findMonsterSpawnPosition(level, room, [], 5, 5, random)).toBeUndefined();
        expect(random).toHaveBeenCalledTimes(MONSTER_PLACEMENT_RULES.maxAttempts * 2);
    });

    test("chest candidates remain row-major and exclude player, monsters and chests", () => {
        const { level, room } = floorRoom();
        const result = listChestSpawnPositions(level, room, { x: 5, y: 5 }, [{ x: 6, y: 5 }], [{ x: 7, y: 5 }]);
        expect(result).toEqual([
            { x: 5, y: 6 }, { x: 6, y: 6 }, { x: 7, y: 6 },
            { x: 5, y: 7 }, { x: 6, y: 7 }, { x: 7, y: 7 }
        ]);
    });

    test("chest enumeration never uses random numbers", () => {
        const { level, room } = floorRoom();
        const spy = jest.spyOn(Math, "random");
        try {
            listChestSpawnPositions(level, room, { x: -1, y: -1 }, [], []);
            expect(spy).not.toHaveBeenCalled();
        } finally { spy.mockRestore(); }
    });
});
