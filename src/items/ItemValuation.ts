import { DiceRoll } from "../core/DiceRoll";
import { DiceSystem } from "../systems/DiceSystem";
import { WEAPON_DEFINITIONS } from "../data/WeaponConfig";
import { ARMOR_DEFINITIONS, WEARABLE_ARMOR_DEFINITIONS } from "../data/ArmorConfig";

/** Pure item valuation. Mirrors the pre-M2.29 Item.value branches exactly. */
export function calculateItemValue(
    type: "weapon" | "armor" | "consumable",
    name: string,
    baseValue: number | undefined,
    damage: DiceRoll | undefined,
    defense: number
): number {
    if (baseValue !== undefined) return baseValue;

    if (type === "weapon" && damage) {
        const definition = WEAPON_DEFINITIONS.find(weapon => weapon.name === name);
        const basePrice = definition?.basePrice ?? 0;
        const averageDamage = DiceSystem.average(damage);
        return Math.max(1, Math.round(basePrice + averageDamage * 10));
    }

    if (type === "armor") {
        const definition = [...ARMOR_DEFINITIONS, ...WEARABLE_ARMOR_DEFINITIONS]
            .find(armor => armor.name === name);
        if (definition) return Math.max(1, definition.basePrice + defense * 10);
    }

    return 1;
}

export function calculateSellValue(value: number): number {
    return Math.max(1, Math.floor(value / 2));
}
