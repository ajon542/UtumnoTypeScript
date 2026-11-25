import { cloneSoldConsumable } from "../items/ItemFactory";
import { ItemIdentification } from "../systems/ItemIdentification";
import { shopSellOffer } from "./ShopTradePricing";

import { Player } from "../entities/Player";
import { Item, ItemType } from "../items/Item";

export class Shop {
    constructor(
        public readonly name: string,
        public readonly acceptedTypes: ItemType[],
        public readonly inventory: Item[] = []
    ) {}

    public restock(items: Item[]): void {
        this.inventory.splice(0, this.inventory.length, ...items);
    }

    public buy(player: Player, item: Item): boolean {
        const index = this.inventory.indexOf(item);

        if (index === -1) {
            return false;
        }

        if (!Number.isSafeInteger(item.value) || item.value <= 0 || !player.spendGold(item.value)) {
            return false;
        }

        this.inventory.splice(index, 1);
        player.addItem(item);

        return true;
    }

    public sell(player: Player, item: Item, knowledge?: ItemIdentification): boolean {
        if (player.isEquipped(item)) {
            return false;
        }

        if (!this.acceptedTypes.includes(item.type)) {
            return false;
        }

        // Price BEFORE identification. The shopkeeper pays the assumed
        // unknown-kind price, even when the item is later revealed as poison.
        const offer = shopSellOffer(item, knowledge);
        if (!Number.isSafeInteger(offer) || offer <= 0 || !player.removeItem(item)) {
            return false;
        }

        player.addGold(offer);

        // As in AngbandPlus store_sell, a completed sale makes the kind known
        // to the player, including any copies remaining in their inventory.
        knowledge?.identify(item);
        if(item.type!==ItemType.Consumable) item.equipmentKnown=true;

        // The shop identifies what it has just purchased. Worthless items are
        // discarded rather than offered back to the player as normal stock.
        if (item.value > 0) {
            // Sold items join the END of shop stock, never the front.
            if (item.type === ItemType.Consumable) {
                this.inventory.push(cloneSoldConsumable(item));
            } else {
                this.inventory.push(item);
            }
        }

        return true;
    }
}
