import { Player } from "../entities/Player";
import { ConsumableEffect, Item, ItemType } from "../items/Item";
import { ORIGINAL_ENERGY_STEP_MS } from "./OriginalEnergy";

import type { ExplorationScrollAction } from "./ExplorationScrolls";

export type ConsumableWorldAction = "phase" | "teleport" | "light" | "darkness" | "identify" | "recharge" | ExplorationScrollAction | "summonMonster" | "aggravateMonster" | "createTraps" | "destroyTraps";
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
                if (player.effectiveStatusDefenses.blindnessResistance) return outcome("Nothing happens.", false);
                player.blindnessRemainingMs += turnsMs(100 + randint0(100,rng));
                return outcome("Darkness surrounds you!");
            }
            case ConsumableEffect.Confusion: {
                if (player.effectiveStatusDefenses.confusionResistance) return outcome("Nothing happens.", false);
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
            case ConsumableEffect.SlowPoison: {
                // Source mod_poisoned only notices a transition to/from zero.
                const before = player.poisonRemainingMs;
                const unit = turnsMs(1);
                player.poisonRemainingMs = Math.floor(Math.ceil(before / unit) / 2) * unit;
                const observed = before > 0 && player.poisonRemainingMs === 0;
                return outcome(observed ? "You are no longer poisoned." : "You feel no different.", observed);
            }
            case ConsumableEffect.Boldness: {
                const observed = player.fearRemainingMs > 0;
                player.fearRemainingMs = 0;
                return outcome(observed ? "You feel bolder now." : "You feel no different.", observed);
            }
            case ConsumableEffect.ResistHeat:
            case ConsumableEffect.ResistCold: {
                const fire = item.effect === ConsumableEffect.ResistHeat;
                const key = fire ? "fireOppositionRemainingMs" : "coldOppositionRemainingMs";
                const observed = player[key] === 0;
                player[key] = Math.min(turnsMs(10000), player[key] + turnsMs(11 + randint0(10, rng)));
                return outcome(observed ? `You feel resistant to ${fire ? "fire" : "cold"}!` : "You feel no different.", observed);
            }
            case ConsumableEffect.Heroism:
            case ConsumableEffect.BerserkStrength: {
                const berserk = item.effect === ConsumableEffect.BerserkStrength;
                // cmd6.cpp: heal existing HP first, remove fear, then raise maximum HP.
                const healed = player.heal(berserk ? 30 : 10) > 0;
                const wasAfraid = player.isAfraid;
                player.fearRemainingMs = 0;
                const started = player.extendCombatBuff(berserk ? "berserk" : "heroism", 26 + randint0(25, rng));
                return outcome(started ? (berserk ? "You feel like a killing machine!" : "You feel like a hero!") :
                    healed ? "You feel better." : wasAfraid ? "You feel bolder now." : "You feel no different.",
                    healed || wasAfraid || started);
            }
            case ConsumableEffect.Blessing:
            case ConsumableEffect.HolyChant: {
                const chant = item.effect === ConsumableEffect.HolyChant;
                const started = player.extendCombatBuff("blessing", chant ? 13 + randint0(24, rng) : 7 + randint0(12, rng));
                return outcome(started ? "You feel righteous!" : "You feel no different.", started);
            }
            case ConsumableEffect.Weakness:
            case ConsumableEffect.Clumsiness: {
                const strength = item.effect === ConsumableEffect.Weakness;
                const adjective = strength ? "weak" : "clumsy";
                const sustained = strength ? player.effectiveStatusDefenses.strengthSustain : player.effectiveStatusDefenses.dexteritySustain;
                if (sustained) return outcome(`You feel ${adjective} for a moment, but the feeling passes.`);
                const observed = player.applyOriginalStatDrain(strength ? "STR" : "DEX", rng);
                return outcome(observed ? `You feel very ${adjective}.` : "You feel no different.", observed);
            }
            case ConsumableEffect.RestoreStrength:
            case ConsumableEffect.RestoreDexterity: {
                const strength = item.effect === ConsumableEffect.RestoreStrength;
                const observed = player.restoreOriginalStat(strength ? "STR" : "DEX");
                return outcome(observed ? `You feel less ${strength ? "weak" : "clumsy"}.` : "You feel no different.", observed);
            }
            case ConsumableEffect.Water:
            case ConsumableEffect.AppleJuice:
            case ConsumableEffect.SlimeMoldJuice:
                // Source always identifies these on use. Nutrition awaits a food system.
                return outcome("You feel less thirsty.");
            case ConsumableEffect.WordOfRecall: {
                const cancelling = player.recallRemainingMs > 0;
                player.recallRemainingMs = cancelling ? 0 : turnsMs(16 + randint0(20, rng));
                return outcome(cancelling ? "A tension leaves the air around you..." : "The air about you becomes charged...");
            }
            case ConsumableEffect.SummonMonster: return { consumed: true, observed: false, message: "", worldAction: "summonMonster" };
            case ConsumableEffect.AggravateMonster: return { consumed: true, observed: true, message: "There is a high pitched humming noise.", worldAction: "aggravateMonster" };
            case ConsumableEffect.TrapCreation: return { consumed: true, observed: false, message: "", worldAction: "createTraps" };
            case ConsumableEffect.TrapDoorDestruction: return { consumed: true, observed: false, message: "", worldAction: "destroyTraps" };
            case ConsumableEffect.RemoveCurse: {
                const observed=player.removeEquipmentCurses();
                return {consumed:true,observed,message:observed?"You feel as if someone is watching over you.":"Nothing happens."};
            }
            case ConsumableEffect.Recharge: return { consumed: false, observed: true, message: "Choose a device to recharge.", worldAction: "recharge" };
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
