import { Player } from "../entities/Player";
import { ConsumableEffect, Item, ItemType } from "../items/Item";

export class ConsumableSystem {
    public use(item: Item, player: Player): boolean {
        if (item.type !== ItemType.Consumable) {
            return false;
        }

        switch (item.effect) {
            case ConsumableEffect.Heal:
                return player.heal(item.strength) > 0;

            case ConsumableEffect.TownPortal:
                return false; // Teleportation will be coordinated by Game.ts

            default:
                return false;
        }
    }
}