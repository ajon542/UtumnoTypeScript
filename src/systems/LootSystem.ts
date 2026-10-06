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
        const depthBonus = Math.min((depth - 1) * 0.01, 0.20);
        const roll = Math.random();

        const epicChance = 0.02 + depthBonus * 0.15;
        const rareChance = 0.08 + depthBonus * 0.35;
        const uncommonChance = 0.20 + depthBonus * 0.50;

        if (roll < epicChance) {
            return ItemRarity.Epic;
        }

        if (roll < epicChance + rareChance) {
            return ItemRarity.Rare;
        }

        if (roll < epicChance + rareChance + uncommonChance) {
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