
import { Item, ItemType } from "../items/Item";
import { MonsterType } from "../entities/Monster";
import { LootDrop } from "../items/LootDrop";
import { WEAPON_DEFINITIONS } from "../data/WeaponConfig";
import { WEARABLE_ARMOR_DEFINITIONS } from "../data/ArmorConfig";

export class LootSystem {
    public generateItem(depth: number): Item {
        const type = Math.random() < 0.5 ? ItemType.Weapon : ItemType.Armor;

        if (type === ItemType.Weapon) {
            return this.generateWeapon(depth);
        }

        return this.generateArmor(depth);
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

    private generateWeapon(depth: number): Item {
        const eligibleWeapons = WEAPON_DEFINITIONS.filter(
            weapon => depth >= weapon.minDepth && depth <= weapon.maxDepth
        );

        if (eligibleWeapons.length === 0) {
            throw new Error(`No weapons available at depth ${depth}`);
        }

        const definition = eligibleWeapons[
            Math.floor(Math.random() * eligibleWeapons.length)
        ];

        const damage = definition.damageOptions[
            Math.floor(Math.random() * definition.damageOptions.length)
        ];

        return new Item(definition.name, ItemType.Weapon, {
            damage: { ...damage }
        });
    }

    private generateArmor(depth: number): Item {
        const eligible = WEARABLE_ARMOR_DEFINITIONS.filter(
            armor => depth >= armor.minDepth && depth <= armor.maxDepth
        );
        if (!eligible.length) throw new Error(`No wearable armor available at depth ${depth}`);
        const definition = eligible[Math.floor(Math.random() * eligible.length)];
        return new Item(definition.name, ItemType.Armor, {
            equipmentSlot: definition.slot,
            defense: definition.defense,
            baseValue: definition.basePrice
        });
    }
}
