import { cloneSoldConsumable } from "../items/ItemFactory";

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

    public sell(player: Player, item: Item): boolean {
        if (player.isEquipped(item)) {
            return false;
        }

        if (!this.acceptedTypes.includes(item.type)) {
            return false;
        }

        if (!player.removeItem(item)) {
            return false;
        }

        player.addGold(item.sellValue);

        // Sold items always join the back of the shop inventory.
        if (item.type === ItemType.Consumable) {
            this.inventory.push(cloneSoldConsumable(item));
        } else {
            this.inventory.push(item);
        }

        return true;
    }
}
