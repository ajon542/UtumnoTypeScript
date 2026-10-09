import { Item, ItemRarity, ItemType } from "../items/Item";
import {
    LOOT_BASE_EPIC_CHANCE,
    LOOT_BASE_POWER,
    LOOT_BASE_RARE_CHANCE,
    LOOT_BASE_UNCOMMON_CHANCE,
    LOOT_DEPTH_BONUS_PER_LEVEL,
    LOOT_EPIC_DEPTH_MULTIPLIER,
    LOOT_MAX_DEPTH_BONUS,
    LOOT_POWER_DEPTH_INTERVAL,
    LOOT_RARE_DEPTH_MULTIPLIER,
    LOOT_UNCOMMON_DEPTH_MULTIPLIER
} from "../core/GameConfig";
import { MonsterType } from "../entities/Monster";
import { LootDrop } from "../items/LootDrop";

export class LootSystem {
    public generateItem(depth: number): Item {
        const type = Math.random() < 0.5 ? ItemType.Weapon : ItemType.Armor;
        const rarity = this.selectRarity(depth);
        const power = this.calculatePower(depth, rarity);
        const name = this.generateName(type, rarity);

        return new Item(name, type, rarity, power);
    }

    private selectRarity(depth: number): ItemRarity {
        const depthBonus = Math.min((depth - 1) * LOOT_DEPTH_BONUS_PER_LEVEL, LOOT_MAX_DEPTH_BONUS);
        const roll = Math.random();

        const epicChance = LOOT_BASE_EPIC_CHANCE + depthBonus * LOOT_EPIC_DEPTH_MULTIPLIER;
        const rareChance = LOOT_BASE_RARE_CHANCE + depthBonus * LOOT_RARE_DEPTH_MULTIPLIER;
        const uncommonChance = LOOT_BASE_UNCOMMON_CHANCE + depthBonus * LOOT_UNCOMMON_DEPTH_MULTIPLIER;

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
        return LOOT_BASE_POWER + Math.floor((depth - 1) / LOOT_POWER_DEPTH_INTERVAL) + rarityBonus;
    }

    private generateName(type: ItemType, rarity: ItemRarity): string {
        const rarityName = ItemRarity[rarity];

        if (type === ItemType.Weapon) {
            return `${rarityName} Sword`;
        }

        return `${rarityName} Armor`;
    }

    public generateLoot(depth: number, monsterType: MonsterType): LootDrop {
        const loot: LootDrop = {
            gold: 0,
            items: []
        };

        let goldChance: number;
        let minGold: number;
        let maxGold: number;

        switch (monsterType) {
            case MonsterType.Rat:
                goldChance = 0.20;
                minGold = 1;
                maxGold = 3;
                break;

            case MonsterType.Goblin:
                goldChance = 0.40;
                minGold = 3;
                maxGold = 12;
                break;

            case MonsterType.Orc:
                goldChance = 0.60;
                minGold = 10;
                maxGold = 25;
                break;

            default:
                goldChance = 0;
                minGold = 0;
                maxGold = 0;
        }

        // Gold is rolled independently.
        if (Math.random() < goldChance) {
            loot.gold = minGold +
                Math.floor(Math.random() * (maxGold - minGold + 1));
        }

        // Equipment is rolled independently.
        if (Math.random() < 0.15) {
            loot.items.push(this.generateItem(depth));
        }

        return loot;
    }
}