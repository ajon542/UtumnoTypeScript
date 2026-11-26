import { originalDeviceKind } from "../data/OriginalDeviceData";
import { originalUnawareDeviceValue } from "../systems/OriginalDeviceRules";
import { ORIGINAL_WEAPON_KINDS, ORIGINAL_ARMOR_KINDS } from "../data/OriginalEquipment";
import { ORIGINAL_EGO_BY_ID } from "../data/OriginalEgos";
import { isJewellerySlot } from "../items/EquipmentSlot";
import { Item, ItemType } from "../items/Item";
import { calculateSellValue } from "../items/ItemValuation";
import { ItemIdentification } from "../systems/ItemIdentification";

/**
 * What a shop will offer the player for ONE item, at Utumno's existing 50%
 * sell margin. In AngbandPlus, object.cpp GetValueBase gives unaware potions
 * and scrolls an assumed value of 20; once aware, the actual kind value is
 * used.
 *
 * Legacy ownerless Shop fixtures retain this margin. Production town shops
 * instead quote originalApparentTradeValue via Shop.sellPrice.
 */
export function shopSellOffer(item: Item, knowledge?: ItemIdentification): number {
    if(item.type===ItemType.Device&&!item.equipmentKnown)return calculateSellValue(originalApparentTradeValue(item,knowledge));
    if (item.type !== ItemType.Consumable && !item.equipmentKnown) {
        if(item.equipmentSensed && item.cursed)return 0;
        if(isJewellerySlot(item.equipmentSlot))return calculateSellValue(45);
        // Utumno keeps its existing 50% margin; unknown gear uses the base-kind price.
        return calculateSellValue(item.originalMagicBaseValue ?? item.baseValue ?? 1);
    }
    if (knowledge?.isMystery(item) && !knowledge.isKnown(item)) {
        return calculateSellValue(20);
    }

    // AngbandPlus store_will_buy rejects items with value <= 0.
    // Item.sellValue retains a minimum of 1 and must not be used here.
    if (!Number.isSafeInteger(item.value) || item.value <= 0) return 0;
    return item.sellValue;
}

/** Source object.cpp GetValueReal, for the currently supported equipment.
 * Keep Item.value's historical non-shop display/fixture contract intact. */
export function originalKnownTradeValue(item: Item): number {
    if(item.cursed && item.type!==ItemType.Consumable)return 0;
    if(item.originalArtifactId!==undefined || isJewellerySlot(item.equipmentSlot))return Math.max(0,item.value);
    const weapon=ORIGINAL_WEAPON_KINDS.find(k=>k.sourceId===item.originalKindId);
    const armor=ORIGINAL_ARMOR_KINDS.find(k=>k.sourceId===item.originalKindId);
    if(!weapon&&!armor)return Math.max(0,item.value);
    const base=weapon?.value??armor!.value;
    const ego=item.originalEgoId===undefined?undefined:ORIGINAL_EGO_BY_ID.get(item.originalEgoId);
    const stats=Object.values(item.equipmentProperties?.statBonuses??{});
    if(!base || ego?.cost===0 || stats.some(n=>n<0))return 0;
    const toAC=item.defense-item.originalBaseDefense;
    const toDamage=item.damage?.bonus??item.additionalDamage;
    if(weapon ? item.toHit+toDamage<0 : toAC<0)return 0;
    const extraDice=weapon&&item.damage?.sides===weapon.dice[1]?Math.max(0,item.damage.count-weapon.dice[0])*item.damage.sides*100:0;
    return Math.max(0,base+(ego?.cost??0)+200*stats.reduce((a,b)=>a+b,0)+100*(item.toHit+toDamage+toAC)+extraDice);
}

/** Price before identification: unaware potion/scroll 20, jewellery 45,
 * familiar equipment base kind. Never inspect hidden enchantments. */
export function originalApparentTradeValue(item:Item,knowledge?:ItemIdentification):number {
    if(item.type===ItemType.Device&&!item.equipmentKnown){const kind=originalDeviceKind(item.originalKindId)!;return knowledge?.isDeviceAware(item)?kind.value:originalUnawareDeviceValue(kind);}
    if(item.type!==ItemType.Consumable&&!item.equipmentKnown){
        if(item.equipmentSensed&&(item.cursed||item.equipmentFeeling==="broken"))return 0;
        if(isJewellerySlot(item.equipmentSlot))return 45;
        return item.originalMagicBaseValue??item.baseValue??1;
    }
    if(knowledge?.isMystery(item)&&!knowledge.isKnown(item))return 20;
    return originalKnownTradeValue(item);
}
