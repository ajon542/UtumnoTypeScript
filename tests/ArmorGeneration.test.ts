import { WEARABLE_ARMOR_DEFINITIONS } from "../src/data/ArmorConfig";
import { ItemType } from "../src/items/Item";
import { ARMOR_SLOTS } from "../src/items/EquipmentSlot";
import { LootSystem } from "../src/systems/LootSystem";

describe("Wearable armour generation", () => {
    const lootSystem = new LootSystem();
    afterEach(() => jest.restoreAllMocks());

    test("generates armour with the correct slot, defence and value", () => {
        for (let i = 0; i < 100; i++) {
            const armor = (lootSystem as any).generateArmor(10);
            const definition = WEARABLE_ARMOR_DEFINITIONS.find(entry => entry.name === armor.name);
            expect(armor.type).toBe(ItemType.Armor);
            expect(definition).toBeDefined();
            expect(armor.equipmentSlot).toBe(definition!.slot);
            expect(armor.defense).toBe(definition!.defense);
            expect(armor.value).toBe(definition!.basePrice);
        }
    });

    test("only generates armour eligible for dungeon depth", () => {
        for (const depth of [1, 5, 10, 20, 40, 100]) {
            for (let i = 0; i < 50; i++) {
                const armor = (lootSystem as any).generateArmor(depth);
                const definition = WEARABLE_ARMOR_DEFINITIONS.find(entry => entry.name === armor.name);
                expect(definition).toBeDefined();
                expect(depth).toBeGreaterThanOrEqual(definition!.minDepth);
                expect(depth).toBeLessThanOrEqual(definition!.maxDepth);
            }
        }
    });

    test("every armour definition is selectable at an eligible depth", () => {
        for (const definition of WEARABLE_ARMOR_DEFINITIONS) {
            const eligible = WEARABLE_ARMOR_DEFINITIONS.filter(
                entry => definition.minDepth >= entry.minDepth && definition.minDepth <= entry.maxDepth
            );
            const index = eligible.findIndex(entry => entry.name === definition.name);
            expect(index).toBeGreaterThanOrEqual(0);
            jest.spyOn(Math, "random").mockReturnValueOnce((index + 0.5) / eligible.length);
            const item = (lootSystem as any).generateArmor(definition.minDepth);
            expect(item.name).toBe(definition.name);
            expect(item.equipmentSlot).toBe(definition.slot);
            expect(item.defense).toBe(definition.defense);
            jest.restoreAllMocks();
        }
        expect(new Set(WEARABLE_ARMOR_DEFINITIONS.map(d => d.name)).size).toBe(25);
        for (const slot of ARMOR_SLOTS) {
            expect(WEARABLE_ARMOR_DEFINITIONS.filter(d => d.slot === slot)).toHaveLength(5);
        }
    });
});
