import { GameAdapter } from "../src/debug/GameAdapter";
import { Player } from "../src/entities/Player";
import { ItemIdentification } from "../src/systems/ItemIdentification";

describe("M2.39.45a actual consumables in developer toolkit", () => {
    const create = () => {
        const player = new Player(1, 1);
        const knowledge = new ItemIdentification(() => 0.35);
        const updateInventory = jest.fn();
        const game = {
            player, itemIdentification: knowledge,
            hud: { updateInventory, setItemIdentification: jest.fn() },
            updateHud: jest.fn(),
            input: { clear: jest.fn() },
            shopSystem: { isOpen: false, restockAll: jest.fn(), close: jest.fn() },
            depth: 1
        };
        const adapter = new GameAdapter(game as never);
        return {player, knowledge, adapter, updateInventory};
    };

    test("player position reports the current logical tile and is read-only", () => {
        const {player, adapter} = create();
        const position = adapter.getPlayerPosition();
        expect(position).toEqual({x: 1, y: 1});
        position.x = 99;
        expect(player.x).toBe(1);
        player.x = 27;
        player.y = 25;
        expect(adapter.getPlayerPosition()).toEqual({x: 27, y: 25});
    });

    test("all real 21 potion and scroll types are selectable", () => {
        const {adapter} = create();
        expect(adapter.getTestableItems()).toHaveLength(21);
        expect(adapter.getTestableItems().some(kind => kind.name === "Scroll of Identify")).toBe(true);
    });

    test("giving a kind uses actual inventory stacking and initially unknown player-facing names", () => {
        const {player, adapter, updateInventory} = create();
        const before = adapter.getItemTestingState(237)!;
        expect(before.state).toBe("unknown");
        expect(before.displayName).not.toContain("Cure");
        expect(adapter.giveTestItem(237)).toBe(true);
        expect(adapter.giveTestItem(237)).toBe(true);
        expect(player.inventory).toHaveLength(1);
        expect(player.inventory[0].quantity).toBe(2);
        expect(adapter.getItemTestingState(237)!.quantity).toBe(2);
        expect(updateInventory).toHaveBeenCalled();
    });

    test("tried and identified knowledge updates display without replacing the inventory item", () => {
        const {player, knowledge, adapter} = create();
        adapter.giveTestItem(237);
        knowledge.markTried(player.inventory[0]);
        expect(adapter.getItemTestingState(237)!.state).toBe("tried");
        knowledge.identify(player.inventory[0]);
        expect(adapter.getItemTestingState(237)!.state).toBe("identified");
        expect(adapter.getItemTestingState(237)!.displayName).toBe("Potion of Cure Light Wounds");
    });

    test("knowledge reset retains random appearances and inventory quantities", () => {
        const {player, knowledge, adapter} = create();
        const unknownName = adapter.getItemTestingState(237)!.displayName;
        adapter.giveTestItem(237);
        knowledge.identify(player.inventory[0]);
        adapter.resetItemKnowledge();
        expect(adapter.getItemTestingState(237)!.state).toBe("unknown");
        expect(adapter.getItemTestingState(237)!.displayName).toBe(unknownName);
        expect(adapter.getItemTestingState(237)!.quantity).toBe(1);
    });

    test("rejects unsupported IDs and supports the actual Identify scroll", () => {
        const {adapter} = create();
        expect(adapter.giveTestItem(-123)).toBe(false);
        expect(adapter.getItemTestingState(-123)).toBeNull();
        expect(adapter.giveTestItem(176)).toBe(true);
        expect(adapter.getItemTestingState(176)!.quantity).toBe(1);
    });
});
