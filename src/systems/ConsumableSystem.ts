import { Player } from "../entities/Player";
import { ConsumableEffect, Item, ItemType } from "../items/Item";
import { ORIGINAL_ENERGY_STEP_MS } from "./OriginalEnergy";

import type { ExplorationScrollAction } from "./ExplorationScrolls";

export type ConsumableWorldAction = "phase" | "teleport" | "light" | "darkness" | "identify" | ExplorationScrollAction;
export interface OriginalUseResult {
    readonly consumed: boolean;
    readonly observed: boolean;
    readonly message: string;
    readonly worldAction?: ConsumableWorldAction;
}
const randint0 = (n: number, rng: () => number): number => Math.min(n - 1, Math.max(0, Math.floor(rng() * n)));
const dice = (count: number, sides: number, rng: () => number): number => {
    let result = 0;
    for (let i = 0; i < count; i++) result += 1 + randint0(sides, rng);
    return result;
};
const turnsMs = (turns: number): number => turns * 10 * ORIGINAL_ENERGY_STEP_MS;

export class ConsumableSystem {
    /** Original cmd6.cpp: use removes a potion even if its effect wasn't
     * observable. The caller decides whether the kind becomes known or tried. */
    public useOriginal(item: Item, player: Player, rng: () => number = Math.random): OriginalUseResult {
        if (item.type !== ItemType.Consumable) return { consumed: false, observed: false, message: "Not a consumable." };
        const outcome = (message: string, observed = true): OriginalUseResult => ({consumed:true, observed, message});
        const clear = (...keys: ("blindnessRemainingMs" | "confusionRemainingMs" | "poisonRemainingMs")[]): boolean => {
            let changed = false;
            for (const key of keys) {
                if (player[key] > 0) { player[key] = 0; changed = true; }
            }
            return changed;
        };
        switch (item.effect) {
            case ConsumableEffect.Heal: return outcome("You feel better.", player.heal(item.strength) > 0);
            case ConsumableEffect.CureLight: {
                const healed = player.heal(dice(2,8,rng)) > 0;
                const cleared = clear("blindnessRemainingMs");
                const cut = player.cutSeverity > 0;
                const changed = healed || cleared || cut;
                player.cutSeverity = Math.max(0, player.cutSeverity - 10);
                return outcome(changed ? "Your wounds begin to mend." : "You feel no different.", changed);
            }
            case ConsumableEffect.CureSerious: {
                const heal = player.heal(dice(4,8,rng)) > 0;
                const status = clear("blindnessRemainingMs", "confusionRemainingMs");
                const cut = player.cutSeverity > 0;
                player.cutSeverity = Math.max(0, Math.floor(player.cutSeverity / 2) - 50);
                return outcome(heal || status || cut ? "Your wounds mend." : "You feel no different.", heal || status || cut);
            }
            case ConsumableEffect.CureCritical:
            case ConsumableEffect.Healing: {
                const heal = player.heal(item.effect === ConsumableEffect.Healing ? 300 : dice(6,8,rng)) > 0;
                const status = clear("blindnessRemainingMs", "confusionRemainingMs", "poisonRemainingMs");
                const cut = player.cutSeverity > 0;
                player.cutSeverity = 0;
                return outcome(heal || status || cut ? "You feel much better!" : "You feel no different.", heal || status || cut);
            }
            case ConsumableEffect.Poison: {
                const previous = player.poisonRemainingMs;
                player.applyOriginalPoisonTurns(10 + randint0(15,rng));
                return outcome("You feel sick!", player.poisonRemainingMs > previous);
            }
            case ConsumableEffect.Blindness: {
                if (player.statusDefenses.blindnessResistance) return outcome("Nothing happens.", false);
                player.blindnessRemainingMs += turnsMs(100 + randint0(100,rng));
                return outcome("Darkness surrounds you!");
            }
            case ConsumableEffect.Confusion: {
                if (player.statusDefenses.confusionResistance) return outcome("Nothing happens.", false);
                player.confusionRemainingMs += turnsMs(15 + randint0(20,rng));
                return outcome("You feel confused!");
            }
            case ConsumableEffect.Sleep: {
                const previous = player.paralysisRemainingMs;
                player.applyOriginalSleepTurns(4 + randint0(4,rng));
                return outcome("You fall asleep!", player.paralysisRemainingMs > previous);
            }
            case ConsumableEffect.Speed: {
                const wasFast = player.hasteRemainingMs > 0;
                player.hasteRemainingMs += turnsMs(wasFast ? 5 : 16 + randint0(25,rng));
                return outcome("You feel yourself moving faster!", !wasFast);
            }
            case ConsumableEffect.Slowness:
                player.applyOriginalSlowTurns(16 + randint0(25,rng));
                return outcome("You feel yourself moving slower!");
            case ConsumableEffect.NeutralizePoison: {
                const changed = clear("poisonRemainingMs");
                return outcome(changed ? "The poison leaves your body." : "You feel no different.", changed);
            }
            case ConsumableEffect.Identify: return { consumed: false, observed: true, message: "Choose an unidentified item.", worldAction: "identify" };
            case ConsumableEffect.PhaseDoor: return { consumed: true, observed: true, message: "Space twists around you.", worldAction: "phase" };
            case ConsumableEffect.Teleport: return { consumed: true, observed: true, message: "You are transported elsewhere!", worldAction: "teleport" };
            case ConsumableEffect.Light: return { consumed: true, observed: false, message: "The scroll sheds bright light.", worldAction: "light" };
            case ConsumableEffect.Darkness: return { consumed: true, observed: false, message: "Darkness falls around you.", worldAction: "darkness" };
            case ConsumableEffect.MagicMapping: return { consumed: true, observed: true, message: "A map forms in your mind.", worldAction: "mapping" };
            case ConsumableEffect.DetectTreasure: return { consumed: true, observed: false, message: "", worldAction: "detectTreasure" };
            case ConsumableEffect.DetectObjects: return { consumed: true, observed: false, message: "", worldAction: "detectObjects" };
            case ConsumableEffect.DetectTraps: return { consumed: true, observed: false, message: "", worldAction: "detectTraps" };
            case ConsumableEffect.LocateDoorsStairs: return { consumed: true, observed: false, message: "", worldAction: "locateStairs" };
            case ConsumableEffect.TownPortal: return { consumed: false, observed: false, message: "" };
            default: return { consumed: false, observed: false, message: "This item cannot be used yet." };
        }
    }
}
