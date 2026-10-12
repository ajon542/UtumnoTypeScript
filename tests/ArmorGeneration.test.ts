import { ARMOR_DEFINITIONS } from "../src/data/ArmorConfig";
import { ItemType } from "../src/items/Item";
import { LootSystem } from "../src/systems/LootSystem";

describe("Armor generation", () => {
    const lootSystem = new LootSystem();

    test("generates armor with valid defense", () => {
        for (let i = 0; i < 100; i++) {
            const armor = (lootSystem as any).generateArmor(10);
            const definition = ARMOR_DEFINITIONS.find(
                entry => entry.name === armor.name
            );

            expect(armor.type).toBe(ItemType.Armor);
            expect(definition).toBeDefined();
            expect(armor.defense).toBeGreaterThanOrEqual(definition!.minDefense);
            expect(armor.defense).toBeLessThanOrEqual(definition!.maxDefense);
        }
    });

    test("only generates armor eligible for dungeon depth", () => {
        for (const depth of [1, 5, 10, 20, 40, 100]) {
            for (let i = 0; i < 50; i++) {
                const armor = (lootSystem as any).generateArmor(depth);
                const definition = ARMOR_DEFINITIONS.find(
                    entry => entry.name === armor.name
                );

                expect(definition).toBeDefined();
                expect(depth).toBeGreaterThanOrEqual(definition!.minDepth);
                expect(depth).toBeLessThanOrEqual(definition!.maxDepth);
            }
        }
    });

    test("can generate different defense values for the same material", () => {
        const defenses = new Set<number>();

        for (let i = 0; i < 200; i++) {
            const armor = (lootSystem as any).generateArmor(10);

            if (armor.name === "Steel Armor") {
                defenses.add(armor.defense);
            }
        }

        expect(defenses.size).toBeGreaterThan(1);
    });
});