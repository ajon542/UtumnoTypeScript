import { ORIGINAL_RANGED_KINDS } from "../data/OriginalRangedData";
import { WeaponEvaluationContext } from "../systems/EquipmentEvaluation";
import { expectedWeaponDamage, warriorStrengthDamageBonus } from "../systems/OriginalCombatRules";
import { Item, ItemType } from "../items/Item";
import { ORIGINAL_WEAPON_KINDS, ORIGINAL_ARMOR_KINDS } from "../data/OriginalEquipment";
import { originalKnownTradeValue } from "./ShopTradePricing";
import { EquipmentSlot, isJewellerySlot } from "../items/EquipmentSlot";

export function sameShopListingItem(a: Item, b: Item, originalPricing=false): boolean {
    return listingKey(a,originalPricing) === listingKey(b,originalPricing);
}

const sourceEquipmentNames = new Map<number,string>([...ORIGINAL_WEAPON_KINDS.map(k=>[k.sourceId,k.name] as const),...ORIGINAL_ARMOR_KINDS.map(k=>[k.sourceId,k.name] as const),...ORIGINAL_RANGED_KINDS.map(k=>[k.id,k.name] as const)]);
function listingKey(item: Item, originalPricing: boolean): string {
    const damage = item.damage;
    const sourceName = item.originalKindId===undefined ? undefined : sourceEquipmentNames.get(item.originalKindId);
    // Known original equipment trades at source valuation. Factory labels,
    // pseudo-ID history and the legacy value representation are not properties.
    // Keep the full dice, modifiers, flags, slot, ego and artifact identity.
    if(originalPricing && item.equipmentKnown && item.type!==ItemType.Consumable && sourceName && item.name.replace(/ \([+-]\d+(?:,[+-]\d+)?\)$/,'')===sourceName){
        const properties=item.equipmentProperties;
        return JSON.stringify(["source",item.originalKindId,item.type,item.effect??null,item.fuel??null,
            damage?[damage.count,damage.sides,damage.bonus]:null,item.defense,item.additionalDamage,item.strength,item.equipmentSlot??null,
            item.toHit,item.attackIntervalMs??null,item.originalBaseDefense,item.originalBaseToHit,item.originalBaseToDamage,
            item.originalArtifact,item.originalArtifactId??null,item.activationTimeout??null,item.originalEgoId??null,item.cursed,
            [...(properties?.flags??[])].sort(),Object.entries(properties?.statBonuses??{}).sort(),originalKnownTradeValue(item)]);
    }
    return JSON.stringify([
        item.name, item.type, item.effect ?? null, item.baseValue ?? null, item.fuel ?? null, item.devicePval??null,
        damage ? [damage.count, damage.sides, damage.bonus] : null,
        item.defense, item.additionalDamage, item.strength, item.equipmentSlot ?? null,
        item.visualId ?? null, item.toHit, item.attackIntervalMs ?? null,
        item.originalKindId ?? null, item.originalBaseDefense, item.originalBaseToHit, item.originalBaseToDamage, item.originalArtifact, item.originalArtifactId ?? null, item.activationTimeout ?? null, item.originalEgoId ?? null, item.equipmentKnown, item.equipmentSensed, item.cursed, item.originalMagicBaseValue, item.equipmentProperties, item.value, item.sellValue
    ]);
}

export interface ShopListing {
    item: Item;
    quantity: number;
}

/** Group matching merchandise while preserving first-appearance order. */
export function shopListings(items: readonly Item[], originalPricing=false): ShopListing[] {
    const listings: ShopListing[] = [];
    const keys = new Map<string, ShopListing>();
    for (const item of items) {
        // Do not group unknown gear using hidden rolled properties.
        if (item.type !== ItemType.Consumable && !item.equipmentKnown) { listings.push({item,quantity:item.quantity}); continue; }
        const key = listingKey(item,originalPricing);
        const existing = keys.get(key);
        if (existing) existing.quantity += item.quantity;
        else {
            const listing = { item, quantity: item.quantity };
            keys.set(key, listing);
            listings.push(listing);
        }
    }
    return listings;
}

/** A concise comparison against the item equipped in the same slot. */
export function equipmentComparison(item: Item, equipped?: Item, context?: WeaponEvaluationContext): string | null {
    if (item.type === ItemType.Device || item.type === ItemType.Consumable || item.type === ItemType.Launcher || item.type === ItemType.Ammunition || item.equipmentSlot === EquipmentSlot.Light || item === equipped || !item.equipmentKnown || equipped?.equipmentKnown === false) return null;
    if (item.type === ItemType.Weapon) {
        if (context) {
            // Compare damage PER SUCCESSFUL HIT, independently of attack speed and hit chance.
            // An empty weapon slot uses the player's existing unarmed base attack (1).
            // The actual damage dice remain visible even if no weapon is equipped.
            const strengthBonus = context.strengthIndex === undefined ? 1 : warriorStrengthDamageBonus(context.strengthIndex);
            const average = (weapon?: Item): number => weapon?.damage
                ? expectedWeaponDamage(weapon.damage.count, weapon.damage.sides, weapon.damage.bonus, strengthBonus)
                : 1 + strengthBonus;
            const difference = Number((average(item) - average(equipped)).toFixed(2));
            return `vs equipped: ${difference >= 0 ? "+" : ""}${difference} avg damage`;
        }
        // Outside the live player UI (e.g. item previews), compare raw dice
        // averages. Without this fallback, weapons incorrectly display +0 DEF.
        const average = (weapon?: Item): number => weapon?.damage
            ? weapon.damage.count * (weapon.damage.sides + 1) / 2 + weapon.damage.bonus
            : 0;
        const difference = Number((average(item) - average(equipped)).toFixed(2));
        return `vs equipped: ${difference >= 0 ? "+" : ""}${difference} avg damage`;
    }
    const difference = item.defense - (equipped?.defense ?? 0);
    return `vs equipped: ${difference >= 0 ? "+" : ""}${difference} defence`;
}

/** Inventory-only fallback: show intrinsic dice or base AC, never a rolled bonus.
 * Full shop comparisons remain unavailable when either item's magic is unknown. */
export function inventoryBaseComparison(item: Item, equipped?: Item): string | null {
    if (item.type === ItemType.Device || item.type === ItemType.Consumable || item.type === ItemType.Launcher || item.type === ItemType.Ammunition || item.equipmentSlot === EquipmentSlot.Light || isJewellerySlot(item.equipmentSlot) || item === equipped || (item.equipmentKnown && equipped?.equipmentKnown !== false)) return null;
    const averageDice = (weapon?: Item): number => weapon?.damage
        ? weapon.damage.count * (weapon.damage.sides + 1) / 2 : 1;
    const difference = item.type === ItemType.Weapon
        ? averageDice(item) - averageDice(equipped)
        : item.originalBaseDefense - (equipped?.originalBaseDefense ?? 0);
    return `Base ${difference >= 0 ? "+" : ""}${Number(difference.toFixed(2))} ${item.type === ItemType.Weapon ? "DMG" : "DEF"}`;
}
