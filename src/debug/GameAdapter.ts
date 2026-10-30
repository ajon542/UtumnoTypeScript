import type { Game } from "../core/Game";
import type { Player } from "../entities/Player";

// Debug-only view of existing internal state. No changes to Game or Player APIs.
type GameInternals = {
    player: Player;
    input: { clear(): void };
    updateHud(): void;
};

export class GameAdapter {
    private readonly internals: GameInternals;
    constructor(game: Game) {
        this.internals = game as unknown as GameInternals;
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
