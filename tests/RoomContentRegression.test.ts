import { RoomType } from "../src/dungeon/Room";
import { chestSpawnChance } from "../src/data/RoomContentConfig";

describe("chest spawning in the current dungeon", () => {
    test("room types preserve their chest chances", () => {
        expect(chestSpawnChance(RoomType.Ordinary)).toBe(0.20);
        expect(chestSpawnChance(RoomType.MonsterDen)).toBe(0.05);
        expect(chestSpawnChance(RoomType.Guardroom)).toBe(0.15);
        expect(chestSpawnChance(RoomType.TreasureChamber)).toBe(1);
    });
});
