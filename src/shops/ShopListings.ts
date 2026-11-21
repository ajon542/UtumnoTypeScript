import { Item, ItemType } from "../items/Item";

export function sameShopListingItem(a: Item, b: Item): boolean {
    return listingKey(a) === listingKey(b);
}

function listingKey(item: Item): string {
    const damage = item.damage;
    return JSON.stringify([
        item.name, item.type, item.effect ?? null, item.baseValue ?? null,
        damage ? [damage.count, damage.sides, damage.bonus] : null,
        item.defense, item.strength, item.equipmentSlot ?? null,
        item.visualId ?? null, item.toHit, item.attackIntervalMs ?? null,
        item.originalKindId ?? null, item.value, item.sellValue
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
export function equipmentComparison(item: Item, equipped?: Item): string | null {
    if (item.type === ItemType.Consumable) return null;
    if (item.type === ItemType.Weapon) {
        const average = (weapon?: Item): number => weapon?.damage
            ? weapon.damage.count * (weapon.damage.sides + 1) / 2 + weapon.damage.bonus
            : 0;
        const difference = average(item) - average(equipped);
        return `vs equipped: ${difference >= 0 ? "+" : ""}${Number(difference.toFixed(2))} avg damage`;
    }
    const difference = item.defense - (equipped?.defense ?? 0);
    return `vs equipped: ${difference >= 0 ? "+" : ""}${difference} defence`;
}
