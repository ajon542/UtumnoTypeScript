import { ConsumableEffect, Item, ItemType } from "../items/Item";
import { OriginalObjectKind } from "./OriginalObjectAllocation";

/** Small, playable source-backed slice of k_info.txt. IDs, category and value
 * are the actual source object kind; the full source allocation table chooses
 * kinds before this adapter runs (unsupported kinds are NOT rerolled). */
export interface OriginalConsumableKind {
    readonly id: number;
    readonly name: string;
    readonly category: "potion" | "scroll";
    readonly effect: ConsumableEffect;
    readonly value: number;
}

export const ORIGINAL_CONSUMABLE_KINDS: readonly OriginalConsumableKind[] = [
    { id: 237, name: "Potion of Cure Light Wounds", category: "potion", effect: ConsumableEffect.CureLight, value: 15 },
    { id: 240, name: "Potion of Cure Serious Wounds", category: "potion", effect: ConsumableEffect.CureSerious, value: 40 },
    { id: 241, name: "Potion of Cure Critical Wounds", category: "potion", effect: ConsumableEffect.CureCritical, value: 100 },
    { id: 242, name: "Potion of Healing", category: "potion", effect: ConsumableEffect.Healing, value: 300 },
    { id: 245, name: "Potion of Sleep", category: "potion", effect: ConsumableEffect.Sleep, value: 0 },
    { id: 246, name: "Potion of Blindness", category: "potion", effect: ConsumableEffect.Blindness, value: 0 },
    { id: 247, name: "Potion of Confusion", category: "potion", effect: ConsumableEffect.Confusion, value: 0 },
    { id: 248, name: "Potion of Poison", category: "potion", effect: ConsumableEffect.Poison, value: 0 },
    { id: 249, name: "Potion of Speed", category: "potion", effect: ConsumableEffect.Speed, value: 75 },
    { id: 250, name: "Potion of Slowness", category: "potion", effect: ConsumableEffect.Slowness, value: 0 },
    { id: 265, name: "Potion of Neutralize Poison", category: "potion", effect: ConsumableEffect.NeutralizePoison, value: 75 },
    { id: 264, name: "Potion of Slow Poison", category: "potion", effect: ConsumableEffect.SlowPoison, value: 25 },
    { id: 259, name: "Potion of Boldness", category: "potion", effect: ConsumableEffect.Boldness, value: 10 },
    { id: 261, name: "Potion of Resist Heat", category: "potion", effect: ConsumableEffect.ResistHeat, value: 30 },
    { id: 262, name: "Potion of Resist Cold", category: "potion", effect: ConsumableEffect.ResistCold, value: 30 },
    { id: 226, name: "Potion of Weakness", category: "potion", effect: ConsumableEffect.Weakness, value: 0 },
    { id: 238, name: "Potion of Clumsiness", category: "potion", effect: ConsumableEffect.Clumsiness, value: 0 },
    { id: 227, name: "Potion of Restore Strength", category: "potion", effect: ConsumableEffect.RestoreStrength, value: 300 },
    { id: 222, name: "Potion of Slime Mold Juice", category: "potion", effect: ConsumableEffect.SlimeMoldJuice, value: 2 },
    { id: 223, name: "Potion of Apple Juice", category: "potion", effect: ConsumableEffect.AppleJuice, value: 1 },
    { id: 224, name: "Potion of Water", category: "potion", effect: ConsumableEffect.Water, value: 1 },
    { id: 252, name: "Potion of Restore Dexterity", category: "potion", effect: ConsumableEffect.RestoreDexterity, value: 300 },
    { id: 257, name: "Potion of Heroism", category: "potion", effect: ConsumableEffect.Heroism, value: 35 },
    { id: 258, name: "Potion of Berserk Strength", category: "potion", effect: ConsumableEffect.BerserkStrength, value: 100 },
    { id: 217, name: "Scroll of Blessing", category: "scroll", effect: ConsumableEffect.Blessing, value: 15 },
    { id: 218, name: "Scroll of Holy Chant", category: "scroll", effect: ConsumableEffect.HolyChant, value: 40 },
    { id: 180, name: "Scroll of Remove Curse", category: "scroll", effect: ConsumableEffect.RemoveCurse, value: 100 },
    { id: 206, name: "Scroll of Recharging", category: "scroll", effect: ConsumableEffect.Recharge, value: 200 },
    { id: 176, name: "Scroll of Identify", category: "scroll", effect: ConsumableEffect.Identify, value: 50 },
    { id: 181, name: "Scroll of Light", category: "scroll", effect: ConsumableEffect.Light, value: 15 },
    { id: 185, name: "Scroll of Phase Door", category: "scroll", effect: ConsumableEffect.PhaseDoor, value: 15 },
    { id: 186, name: "Scroll of Teleportation", category: "scroll", effect: ConsumableEffect.Teleport, value: 40 },
    { id: 208, name: "Scroll of Darkness", category: "scroll", effect: ConsumableEffect.Darkness, value: 0 },
    { id: 189, name: "Scroll of Magic Mapping", category: "scroll", effect: ConsumableEffect.MagicMapping, value: 40 },
    { id: 192, name: "Scroll of Treasure Detection", category: "scroll", effect: ConsumableEffect.DetectTreasure, value: 15 },
    { id: 193, name: "Scroll of Object Detection", category: "scroll", effect: ConsumableEffect.DetectObjects, value: 15 },
    { id: 194, name: "Scroll of Trap Detection", category: "scroll", effect: ConsumableEffect.DetectTraps, value: 35 },
    { id: 220, name: "Scroll of Word of Recall", category: "scroll", effect: ConsumableEffect.WordOfRecall, value: 150 },
    { id: 184, name: "Scroll of Summon Monster", category: "scroll", effect: ConsumableEffect.SummonMonster, value: 0 },
    { id: 202, name: "Scroll of Aggravate Monster", category: "scroll", effect: ConsumableEffect.AggravateMonster, value: 0 },
    { id: 203, name: "Scroll of Trap Creation", category: "scroll", effect: ConsumableEffect.TrapCreation, value: 0 },
    { id: 204, name: "Scroll of Trap/Door Destruction", category: "scroll", effect: ConsumableEffect.TrapDoorDestruction, value: 50 },
    { id: 197, name: "Scroll of Door/Stair Location", category: "scroll", effect: ConsumableEffect.LocateDoorsStairs, value: 35 }
];

const KIND_MAP = new Map(ORIGINAL_CONSUMABLE_KINDS.map(kind => [kind.id, kind]));
export function originalConsumableKind(id: number | undefined): OriginalConsumableKind | undefined {
    return id === undefined ? undefined : KIND_MAP.get(id);
}
export function createOriginalConsumable(kind: OriginalObjectKind | OriginalConsumableKind): Item | null {
    const source = originalConsumableKind(kind.id);
    if (!source) return null;
    return new Item(source.name, ItemType.Consumable, {
        effect: source.effect, baseValue: source.value, originalKindId: source.id
    });
}
