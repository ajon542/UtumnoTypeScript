import { DungeonLevel } from "../src/dungeon/DungeonLevel";
import { VisibilityState } from "../src/dungeon/Tile";
import { GroundItem } from "../src/entities/GroundItem";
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
});
