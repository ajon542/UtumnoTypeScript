import type { Game } from "../core/Game";
import type { DungeonLevel } from "../dungeon/DungeonLevel";
import type { Player } from "../entities/Player";
import type { ItemIdentification } from "../systems/ItemIdentification";
import { createOriginalConsumable, originalConsumableKind, ORIGINAL_CONSUMABLE_KINDS } from "../data/OriginalConsumables";
import type { OriginalConsumableKind } from "../data/OriginalConsumables";

// Debug-only view of existing internal state. No changes to Game or Player APIs.
type GameInternals = {
    player: Player;
    itemIdentification: ItemIdentification;
    hud: { updateInventory(...args: unknown[]): void; setItemIdentification(knowledge: ItemIdentification): void };
    level: DungeonLevel;
    input: { clear(): void };
    updateHud(): void;
    depth: number;
    levelSeed: number | null;
    shopSystem: { restockAll(): void; isOpen: boolean; close(): void };
    debugChangeDepth(change: number): void;
    debugLoadSeededLevel(depth: number, seed?: number): void;
};

export class GameAdapter {
    private readonly internals: GameInternals;
    constructor(game: Game) {
        this.internals = game as unknown as GameInternals;
    }
    getLevel(): DungeonLevel { return this.internals.level; }
    getDepth(): number { return this.internals.depth; }
    changeDepth(change: number): void {
        if (change !== 1 && change !== -1) return;
        this.internals.debugChangeDepth(change);
    }
    loadSeededLevel(depth: number, seed?: number): void {
        this.internals.debugLoadSeededLevel(depth, seed);
    }
    getLevelSeed(): number | null { return this.internals.levelSeed; }
    getPlayerPosition(): {x: number; y: number} {
        const {x, y} = this.internals.player;
        return {x, y};
    }
    getPlayerLevel(): number { return this.internals.player.level; }
    setPlayerLevel(level: number): void {
        this.internals.player.debugSetLevel(level);
        this.internals.updateHud();
    }
    restockShops(): void {
        // If a shop is open, close the stale listing so it can be reopened with fresh stock.
        if (this.internals.shopSystem.isOpen) this.internals.shopSystem.close();
        this.internals.shopSystem.restockAll();
        console.log("[UTUMNO][SHOP][DEV] All shops manually restocked");
    }
    restoreHealth(): void {
        this.internals.player.heal(this.internals.player.maxHealth);
        this.internals.updateHud();
    }
    getGold(): number { return this.internals.player.gold; }
    addGold(amount: number): void {
        this.internals.player.addGold(amount);
        this.internals.updateHud();
    }
    setGold(amount: number): void {
        this.internals.player.gold = amount;
        this.internals.updateHud();
    }
    /** Return actual kinds for selecting the exact item, never rerolling loot. */
    getTestableItems(): readonly OriginalConsumableKind[] { return ORIGINAL_CONSUMABLE_KINDS; }
    getItemTestingState(kindId: number): { displayName: string; state: "unknown" | "tried" | "identified"; quantity: number } | null {
        const kind = originalConsumableKind(kindId);
        if (!kind) return null;
        const item = createOriginalConsumable(kind);
        if (!item) return null;
        const knowledge = this.internals.itemIdentification;
        const quantity = this.internals.player.inventory
            .filter(entry => entry.originalKindId === kindId)
            .reduce((total, entry) => total + entry.quantity, 0);
        return {
            displayName: knowledge.displayName(item),
            state: knowledge.isKnown(item) ? "identified" : knowledge.wasTried(item) ? "tried" : "unknown",
            quantity
        };
    }
    giveTestItem(kindId: number): boolean {
        const kind = originalConsumableKind(kindId);
        if (!kind) return false;
        const item = createOriginalConsumable(kind);
        if (!item) return false;
        // This is the same item factory and inventory stacking path used by real loot.
        this.internals.player.addItem(item);
        this.refreshItemInventory();
        console.log(`[UTUMNO][ITEM][DEV][GIVE] ${kind.name} | Shown as ${this.internals.itemIdentification.displayName(item)}`);
        return true;
    }
    resetItemKnowledge(): void {
        this.internals.itemIdentification.resetKnowledge();
        this.refreshItemInventory();
        console.log("[UTUMNO][ITEM][DEV] Identification knowledge reset for this run");
    }
    private refreshItemInventory(): void {
        const player = this.internals.player;
        this.internals.hud.updateInventory(player.inventory, player.equippedWeapon, player.equippedArmor, player.equippedArmorSlots);
        this.internals.updateHud();
    }
    clearInput(): void { this.internals.input.clear(); }
}
