import { Item, ItemRarity, ItemType } from "../items/Item";

export class LootSystem {
    public generateItem(depth: number): Item {
        const type = Math.random() < 0.5 ? ItemType.Weapon : ItemType.Armor;
        const rarity = this.selectRarity(depth);
        const power = this.calculatePower(depth, rarity);
        const name = this.generateName(type, rarity);

        return new Item(name, type, rarity, power);
    }

    private selectRarity(depth: number): ItemRarity {
        const roll = Math.random();

        if (roll < 0.02) {
            return ItemRarity.Epic;
        }

        if (roll < 0.10) {
            return ItemRarity.Rare;
        }

        if (roll < 0.30) {
            return ItemRarity.Uncommon;
        }

        return ItemRarity.Common;
    }

    private calculatePower(depth: number, rarity: ItemRarity): number {
        const rarityBonus = rarity;

        return 1 + Math.floor((depth - 1) / 5) + rarityBonus;
    }

    private generateName(type: ItemType, rarity: ItemRarity): string {
        const rarityName = ItemRarity[rarity];

        if (type === ItemType.Weapon) {
            return `${rarityName} Sword`;
        }

        return `${rarityName} Armor`;
    }
}