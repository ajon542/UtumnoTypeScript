import { isOriginalMonsterMode } from "../data/OriginalMonsterMode";
import { Item } from "../items/Item";
import { calculateSellValue } from "../items/ItemValuation";
import { ItemIdentification } from "../systems/ItemIdentification";

/**
 * What a shop will offer the player for ONE item, at Utumno's existing 50%
 * sell margin. In AngbandPlus, object.cpp GetValueBase gives unaware potions
 * and scrolls an assumed value of 20; once aware, the actual kind value is
 * used. Keep the legacy economy unchanged when original mode is disabled.
 *
 * Use this same function for shop cards and committed transactions, or the
 * price displayed for an unidentified item will leak its true kind/value.
 */
export function shopSellOffer(item: Item, knowledge?: ItemIdentification): number {
    if (!isOriginalMonsterMode()) return item.sellValue;

    if (knowledge?.isMystery(item) && !knowledge.isKnown(item)) {
        return calculateSellValue(20);
    }

    // AngbandPlus store_will_buy rejects items with value <= 0.
    // Item.sellValue retains a legacy minimum of 1 and must not be used here.
    if (!Number.isSafeInteger(item.value) || item.value <= 0) return 0;
    return item.sellValue;
}
