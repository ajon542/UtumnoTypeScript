import { ORIGINAL_ENERGY_STEP_MS } from "../systems/OriginalEnergy";
import type { TestStatusEffect } from "./StatusTesting";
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
    visibilitySystem: { update(player: Player): void };
    dungeonRenderer?: { updateVisibility(): void };
    refreshLightVisibility?(): void;
    updateMonsterVisibility(): void;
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
    getStatusTestingState(): string {
        const p = this.internals.player;
        const timers: readonly (readonly [string, number])[] = [
            ["Poison", p.poisonRemainingMs], ["Fear", p.fearRemainingMs],
            ["Blindness", p.blindnessRemainingMs], ["Confusion", p.confusionRemainingMs],
            ["Slowness", p.slowRemainingMs], ["Paralysis", p.paralysisRemainingMs],
            ["Haste", p.hasteRemainingMs], ["Resist heat", p.fireOppositionRemainingMs],
            ["Resist cold", p.coldOppositionRemainingMs], ["Heroism", p.heroismRemainingMs],
            ["Berserk", p.berserkRemainingMs], ["Blessed", p.blessingRemainingMs], ["Recall pending", p.recallRemainingMs]
        ];
        const active = timers.filter(([, ms]) => ms > 0).map(([name, ms]) => `${name}: ${Math.ceil(ms / 1000)}s`);
        if (p.cutSeverity > 0) active.push(`Bleeding: ${p.cutSeverity}`);
        return active.join(" | ") || "No active status effects.";
    }
    applyTestStatus(effect: TestStatusEffect, seconds: number): string {
        const p = this.internals.player;
        if (p.isDead) return "Cannot apply effects to a dead character.";
        if (!Number.isInteger(seconds) || seconds < 1 || seconds > 60) return "Duration must be 1–60 seconds.";
        const turns = Math.max(1, Math.floor(seconds * 1000 / (10 * ORIGINAL_ENERGY_STEP_MS)));
        const wasBlind = p.isBlind;
        let before: number, after: number;
        switch (effect) {
            case "poison":
                before = p.poisonRemainingMs; p.applyOriginalPoisonTurns(turns); after = p.poisonRemainingMs; break;
            case "fear":
                before = p.fearRemainingMs; p.applyOriginalSpellStatus("SCARE", turns); after = p.fearRemainingMs; break;
            case "blindness":
                before = p.blindnessRemainingMs; p.applyOriginalSpellStatus("BLIND", turns); after = p.blindnessRemainingMs; break;
            case "confusion":
                before = p.confusionRemainingMs; p.applyOriginalSpellStatus("CONF", turns); after = p.confusionRemainingMs; break;
            case "slowness":
                before = p.slowRemainingMs; p.applyOriginalSlowTurns(turns); after = p.slowRemainingMs; break;
            case "paralysis":
                before = p.paralysisRemainingMs; p.applyOriginalSleepTurns(turns); after = p.paralysisRemainingMs; break;
            default: return "Unsupported status effect.";
        }
        this.refreshStatusTesting(wasBlind);
        return after > before
            ? `Applied ${effect}. Remaining: ${Math.ceil(after / 1000)}s. Close F9 to resume.`
            : `No ${effect} applied (resisted).`;
    }
    clearTestStatuses(): void {
        const wasBlind = this.internals.player.isBlind;
        this.internals.player.clearTimedStatusEffects();
        this.refreshStatusTesting(wasBlind);
    }
    private refreshStatusTesting(wasBlind: boolean): void {
        // A debug action happens outside the game tick, so refresh visibility on a blindness transition here.
        if (wasBlind !== this.internals.player.isBlind) {
            if (this.internals.refreshLightVisibility) this.internals.refreshLightVisibility();
            else {
                this.internals.visibilitySystem.update(this.internals.player);
                this.internals.dungeonRenderer?.updateVisibility();
                this.internals.updateMonsterVisibility();
            }
        }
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
        if (!this.internals.player.addItem(item)) return false;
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
