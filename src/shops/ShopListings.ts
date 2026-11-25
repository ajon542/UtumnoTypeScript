import { WeaponEvaluationContext } from "../systems/EquipmentEvaluation";
import { expectedWeaponDamage, warriorStrengthDamageBonus } from "../systems/OriginalCombatRules";
import { Item, ItemType } from "../items/Item";

export function sameShopListingItem(a: Item, b: Item): boolean {
    return listingKey(a) === listingKey(b);
}

function listingKey(item: Item): string {
    const damage = item.damage;
    return JSON.stringify([
        item.name, item.type, item.effect ?? null, item.baseValue ?? null,
        damage ? [damage.count, damage.sides, damage.bonus] : null,
        item.defense, item.additionalDamage, item.strength, item.equipmentSlot ?? null,
        item.visualId ?? null, item.toHit, item.attackIntervalMs ?? null,
        item.originalKindId ?? null, item.originalBaseDefense, item.originalBaseToHit, item.originalBaseToDamage, item.originalArtifact, item.equipmentKnown, item.equipmentSensed, item.cursed, item.originalMagicBaseValue, item.equipmentProperties, item.value, item.sellValue
    ]);
}

export interface ShopListing {
    item: Item;
    quantity: number;
}

/** Group matching merchandise while preserving first-appearance order. */
export function shopListings(items: readonly Item[]): ShopListing[] {
    const listings: ShopListing[] = [];
    const keys = new Map<string, ShopListing>();
    for (const item of items) {
        // Do not group unknown gear using hidden rolled properties.
        if (item.type !== ItemType.Consumable && !item.equipmentKnown) { listings.push({item,quantity:item.quantity}); continue; }
        const key = listingKey(item);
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
    if (item.type === ItemType.Consumable || item === equipped || !item.equipmentKnown || equipped?.equipmentKnown === false) return null;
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
