import { DungeonLevel } from "../src/dungeon/DungeonLevel";
import { Room } from "../src/dungeon/Room";
import { TileType } from "../src/dungeon/Tile";
import { listChestSpawnPositions } from "../src/systems/DungeonContentPlacement";

function floorRoom(): { level: DungeonLevel; room: Room } {
    const level = new DungeonLevel(20, 20, 1);
    const room = new Room(5, 5, 3, 3);
    for (let y = 5; y < 8; y++) for (let x = 5; x < 8; x++) level.setTileType(x, y, TileType.Floor);
    return { level, room };
}

describe("Chest placement", () => {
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
