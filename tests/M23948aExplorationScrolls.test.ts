import { DungeonLevel } from "../src/dungeon/DungeonLevel";
import { TileType, VisibilityState } from "../src/dungeon/Tile";
import { GroundItem } from "../src/entities/GroundItem";
import { TreasureChest } from "../src/entities/TreasureChest";
import { Player } from "../src/entities/Player";
import { createOriginalConsumable, originalConsumableKind } from "../src/data/OriginalConsumables";
import { ConsumableSystem } from "../src/systems/ConsumableSystem";
import { OriginalDungeonPressure } from "../src/systems/OriginalDungeonPressure";
import { MonsterSpawner } from "../src/systems/MonsterSpawner";
import { applyExplorationScroll, ExplorationScrollAction } from "../src/systems/ExplorationScrolls";
import { VisibilitySystem } from "../src/systems/VisibilitySystem";

const item = (id: number) => createOriginalConsumable(originalConsumableKind(id)!)!;
const setup = () => {
    const level = new DungeonLevel(65, 65, 5);
    const player = new Player(25, 25);
    // Wall-filled fixture deliberately has no line of sight to distant targets.
    level.setTileType(25, 25, TileType.Floor);
    const tile = (x: number, y: number) => level.getTile(x, y)!;
    tile(25, 25).visibility = VisibilityState.Visible;
    const ground: GroundItem[] = [];
    const chests: TreasureChest[] = [];
    const pressure = new OriginalDungeonPressure(level, new MonsterSpawner(), [], player, () => 0.1);
    const apply = (action: ExplorationScrollAction) => applyExplorationScroll(action, level, player, ground, chests, pressure);
    return { level, player, tile, ground, chests, pressure, apply };
};

describe("M2.39.48a original exploration and detection scrolls", () => {
    test.each([
        [189, 40, "mapping"], [192, 15, "detectTreasure"], [193, 15, "detectObjects"],
        [194, 35, "detectTraps"], [197, 35, "locateStairs"]
    ] as const)("source kind %i has value %i and invokes %s", (id, value, action) => {
        const scroll = item(id);
        expect(scroll.baseValue).toBe(value);
        expect(scroll.originalKindId).toBe(id);
        const request = new ConsumableSystem().useOriginal(scroll, new Player(1, 1));
        expect(request.consumed).toBe(true);
        expect(request.worldAction).toBe(action);
    });

    test("mapping reveals terrain within original distance 20 without revealing contents or live vision", () => {
        const { player, tile, ground, chests, pressure, apply } = setup();
        ground.push(new GroundItem(30, 30, { gold: 5, items: [item(237)] }));
        chests.push(new TreasureChest(31, 30));
        pressure.traps.set("32,30", { x: 32, y: 30, known: false });
        expect(apply("mapping").observed).toBe(true);
        expect(tile(45, 25).visibility).toBe(VisibilityState.Explored);
        expect(tile(39, 39).visibility).toBe(VisibilityState.Unexplored);
        expect(tile(38, 38).visibility).toBe(VisibilityState.Explored);
        expect(tile(25, 25).visibility).toBe(VisibilityState.Visible);
        expect(ground[0].isDetected).toBe(false);
        expect(chests[0].detected).toBe(false);
        expect(pressure.traps.get("32,30")!.known).toBe(false);
        expect([player.x, player.y]).toEqual([25, 25]);
        expect(apply("mapping").observed).toBe(true);
    });

    test("treasure detects gold only, at original distance 15, and repeated detection is unobserved", () => {
        const { ground, chests, tile, apply } = setup();
        ground.push(new GroundItem(40, 25, { gold: 5, items: [] }),
            new GroundItem(36, 36, { gold: 5, items: [] }),
            new GroundItem(30, 25, { gold: 0, items: [item(237)] }),
            new GroundItem(26, 25, { gold: 5, items: [] }));
        tile(26, 25).visibility = VisibilityState.Visible;
        chests.push(new TreasureChest(31, 25));
        expect(apply("detectTreasure").observed).toBe(true);
        expect(ground.map(p => p.isDetected)).toEqual([true, false, false, false]);
        expect(chests[0].detected).toBe(false);
        expect(tile(40, 25).visibility).toBe(VisibilityState.Unexplored);
        expect(apply("detectTreasure").observed).toBe(false);
    });

    test("object detection discovers hidden non-gold piles and chests, not pure gold", () => {
        const { ground, chests, apply } = setup();
        ground.push(new GroundItem(30, 25, { gold: 5, items: [] }),
            new GroundItem(30, 26, { gold: 5, items: [item(237)] }),
            new GroundItem(30, 27, { gold: 0, items: [item(237)] }));
        chests.push(new TreasureChest(35, 25), new TreasureChest(41, 25));
        expect(apply("detectObjects").observed).toBe(true);
        expect(ground.map(p => p.detectedObjects)).toEqual([false, true, true]);
        expect(ground.every(p => !p.detectedGold)).toBe(true);
        expect(chests.map(c => c.detected)).toEqual([true, false]);
        expect(apply("detectObjects").observed).toBe(false);
    });

    test("trap detection assigns type once, does not trigger traps, and ignores removed/far traps", () => {
        const { player, tile, pressure, apply } = setup();
        const health = player.health;
        pressure.traps.set("40,25", { x: 40, y: 25, known: false });
        pressure.traps.set("41,25", { x: 41, y: 25, known: false });
        pressure.traps.set("30,25", { x: 30, y: 25, known: false, removed: true });
        expect(apply("detectTraps").observed).toBe(true);
        const trap = pressure.traps.get("40,25")!;
        expect(trap.known).toBe(true);
        expect(trap.kind).toBe("OPEN_PIT");
        expect(trap.removed).toBeUndefined();
        expect(pressure.traps.get("41,25")!.known).toBe(false);
        expect(pressure.traps.get("30,25")!.known).toBe(false);
        expect(tile(40, 25).visibility).toBe(VisibilityState.Explored);
        expect(player.health).toBe(health);
        expect(apply("detectTraps").observed).toBe(false);
        expect(pressure.triggerAt(40, 25)?.kind).toBe("OPEN_PIT");
    });

    test("stair detection reveals nearby anchors without mapping other terrain", () => {
        const { level, player, tile, apply } = setup();
        level.setTileType(35, 25, TileType.StairsUp);
        level.setTileType(25, 40, TileType.StairsDown);
        level.setTileType(41, 25, TileType.StairsDown);
        expect(apply("locateStairs").observed).toBe(true);
        expect(tile(35, 25).visibility).toBe(VisibilityState.Explored);
        expect(tile(25, 40).visibility).toBe(VisibilityState.Explored);
        expect(tile(41, 25).visibility).toBe(VisibilityState.Unexplored);
        expect(tile(35, 26).visibility).toBe(VisibilityState.Unexplored);
        new VisibilitySystem(level).update(player);
        expect(tile(35, 25).visibility).toBe(VisibilityState.Explored);
        expect(apply("locateStairs").observed).toBe(false);
    });

    test("empty detections do not identify a scroll, including without a trap system", () => {
        const { level, player, apply } = setup();
        for (const action of ["detectTreasure", "detectObjects", "detectTraps", "locateStairs"] as const) {
            expect(apply(action)).toEqual({ observed: false, message: "You notice nothing new." });
        }
        expect(applyExplorationScroll("detectTraps", level, player, [], [], null).observed).toBe(false);
    });
});
