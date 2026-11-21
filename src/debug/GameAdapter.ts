import type { Game } from "../core/Game";
import type { DungeonLevel } from "../dungeon/DungeonLevel";
import type { Player } from "../entities/Player";

// Debug-only view of existing internal state. No changes to Game or Player APIs.
type GameInternals = {
    player: Player;
    level: DungeonLevel;
    input: { clear(): void };
    updateHud(): void;
    depth: number;
    shopSystem: { restockAll(): void; isOpen: boolean; close(): void };
    debugChangeDepth(change: number): void;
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
    clearInput(): void { this.internals.input.clear(); }
}
