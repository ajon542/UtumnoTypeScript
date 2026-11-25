import { DungeonLevel } from "../src/dungeon/DungeonLevel";
import { VisibilityState } from "../src/dungeon/Tile";
import { GroundItem } from "../src/entities/GroundItem";
import { TreasureChest } from "../src/entities/TreasureChest";
import { TreasureChestRendererManager } from "../src/rendering/TreasureChestRendererManager";
import { GroundItemRendererManager } from "../src/rendering/GroundItemRendererManager";

// No WebGL environment needed: verify the world sprite's visibility contract.
jest.mock("../src/rendering/EntityRenderer", () => ({
    EntityRenderer: class {
        public visible = true;
        public zIndex = 0;
        public destroy = jest.fn();
        constructor(..._args: unknown[]) {}
    }
}));

describe("M2.39.29 floor loot respects fog of war", () => {
    test("unexplored and merely explored loot stays hidden", () => {
        const children: unknown[] = [];
        const world = {
            addChild: (renderer: unknown) => { children.push(renderer); },
            removeChild: (renderer: unknown) => {
                const index = children.indexOf(renderer);
                if (index >= 0) children.splice(index, 1);
            }
        };
        const manager = new GroundItemRendererManager(world as unknown as ConstructorParameters<typeof GroundItemRendererManager>[0]);
        const level = new DungeonLevel(5, 5, 1);
        const item = new GroundItem(2, 2, { gold: 10, items: [] });
        manager.setLevel(level);
        manager.add(item);
        expect(children).toHaveLength(1);
        expect((children[0] as { visible: boolean }).visible).toBe(false);
        level.getTile(2, 2)!.visibility = VisibilityState.Visible;
        manager.updateVisibility(level);
        expect((children[0] as { visible: boolean }).visible).toBe(true);
        level.getTile(2, 2)!.visibility = VisibilityState.Explored;
        manager.updateVisibility(level);
        expect((children[0] as { visible: boolean }).visible).toBe(false);
        manager.clear();
        expect(children).toHaveLength(0);
    });

    test("magic detection exposes only the marked pile or chest, then removal clears its sprite", () => {
        const children: unknown[] = [];
        const world = {
            addChild: (renderer: unknown) => { children.push(renderer); },
            removeChild: (renderer: unknown) => { children.splice(children.indexOf(renderer), 1); }
        };
        const level = new DungeonLevel(8, 8, 1);
        const loot = new GroundItemRendererManager(world as never);
        const chests = new TreasureChestRendererManager(world as never);
        loot.setLevel(level);
        const detected = new GroundItem(2, 2, { gold: 10, items: [] });
        const other = new GroundItem(2, 2, { gold: 20, items: [] });
        const chest = new TreasureChest(3, 3);
        loot.add(detected); loot.add(other); chests.add(chest, level);
        const vis = () => children.map(renderer => (renderer as {visible: boolean}).visible);
        expect(vis()).toEqual([false, false, false]);
        detected.detectedGold = true; chest.detected = true;
        loot.updateVisibility(level); chests.updateVisibility(level);
        expect(vis()).toEqual([true, false, true]);
        loot.remove(detected); chests.remove(chest);
        expect(vis()).toEqual([false]);
        loot.clear();
        expect(children).toHaveLength(0);
    });
});
