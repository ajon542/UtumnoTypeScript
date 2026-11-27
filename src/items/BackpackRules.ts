import { originalDeviceKind } from "../data/OriginalDeviceData";
import { Item, ItemType } from "./Item";
import { sameShopListingItem } from "../shops/ShopListings";

export const BACKPACK_CAPACITY = 23;
export const MAX_BACKPACK_STACK = 99;

/** Unknown gear and unique artifacts never merge. Consumable identity is per kind;
 * its appearance/knowledge is managed separately by ItemIdentification. */
export function canStack(a: Item, b: Item): boolean {
    if (a.type !== b.type || a.originalArtifact || b.originalArtifact ||
        a.originalArtifactId !== undefined || b.originalArtifactId !== undefined ||
        a.activationTimeout || b.activationTimeout) return false;
    if (a.type===ItemType.Device) return a.originalKindId===b.originalKindId && a.devicePval===b.devicePval &&
        (originalDeviceKind(a.originalKindId)?.category==="rod" || (a.equipmentKnown&&b.equipmentKnown));
    if (a.type === ItemType.Consumable) return a.originalKindId === b.originalKindId &&
        a.name === b.name && a.effect === b.effect && a.strength === b.strength && a.baseValue === b.baseValue;
    if (a.type === ItemType.Ammunition) {
        // Source missiles can stack while unidentified, but actual bonuses and knowledge must match.
        const key = (i: Item) => JSON.stringify([i.originalKindId,i.toHit,i.damage,i.defense,i.additionalDamage,i.cursed,i.equipmentKnown,i.originalEgoId??null,i.originalMagicBaseValue??i.baseValue??null,[...(i.equipmentProperties?.flags??[])].sort(),Object.entries(i.equipmentProperties?.statBonuses??{}).sort()]);
        return key(a) === key(b);
    }
    return a.equipmentKnown && b.equipmentKnown && a.fuel === b.fuel && sameShopListingItem(a,b,true);
}
export function validPackStack(item: Item): boolean {
    return Number.isSafeInteger(item.quantity) && item.quantity >= 1 && item.quantity <= MAX_BACKPACK_STACK &&
        (item.quantity === 1 || item.type === ItemType.Device || canStack(item,item));
}
export function packStackTarget(items: readonly Item[], item: Item): Item | undefined {
    return items.find(i => i !== item && i.quantity + item.quantity <= MAX_BACKPACK_STACK && canStack(i,item));
}
export function canCarry(items: readonly Item[], item: Item): boolean {
    return validPackStack(item) && !items.includes(item) &&
        (packStackTarget(items,item) !== undefined || items.length < BACKPACK_CAPACITY);
}
