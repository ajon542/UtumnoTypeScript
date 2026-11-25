import { ORIGINAL_ARMOR_KINDS, createOriginalArmorKind } from "../src/data/OriginalEquipment";
import { ORIGINAL_ITEM_ALLOCATIONS } from "../src/data/OriginalPopulationData";
import { ItemType } from "../src/items/Item";
import { EquipmentSlot } from "../src/items/EquipmentSlot";
import { LootSystem } from "../src/systems/LootSystem";

describe("Original wearable armour generation", () => {
    const lootSystem = new LootSystem();

    test("creates actual imported armour kinds with slot, AC and price", () => {
        for (const depth of [1, 5, 10, 20, 40, 100]) {
            for (let i = 0; i < 100; i++) {
                const armor = (lootSystem as any).generateArmor(depth);
                const kind = ORIGINAL_ARMOR_KINDS.find(k => k.sourceId === armor.originalKindId);
                expect(armor.type).toBe(ItemType.Armor);
                expect(kind).toBeDefined();
                expect(armor.name).toBe(kind!.name + (armor.defense > kind!.armor ? ` (+${armor.defense - kind!.armor})` : ""));
                expect(armor.equipmentSlot).toBe(EquipmentSlot[kind!.slot as keyof typeof EquipmentSlot]);
                expect(armor.defense).toBeGreaterThanOrEqual(kind!.armor);
                expect(armor.originalBaseDefense).toBe(kind!.baseAC);
                expect(armor.toHit).toBe(kind!.toHit);
                expect(armor.baseValue).toBeGreaterThanOrEqual(kind!.value);
            }
        }
    });

    test("only generates armour available at the current original allocation depth", () => {
        for (const depth of [1, 5, 10, 20, 40, 100]) {
            for (let i = 0; i < 50; i++) {
                const armor = (lootSystem as any).generateArmor(depth);
                const allocation = ORIGINAL_ITEM_ALLOCATIONS[armor.originalKindId!];
                expect(allocation).toBeDefined();
                expect(allocation.some(([level]) => level <= Math.max(1, depth))).toBe(true);
            }
        }
    });

    test("source armour stays source-accurate when unenchanted and allows enchantments", () => {
        for (const kind of ORIGINAL_ARMOR_KINDS) {
            const plain = createOriginalArmorKind(kind, Math.max(25, kind.depth), () => 0.999);
            expect(plain.name).toBe(kind.name);
            expect(plain.defense).toBe(kind.armor);
            expect(plain.equipmentSlot).toBe(EquipmentSlot[kind.slot as keyof typeof EquipmentSlot]);
            expect(plain.baseValue).toBe(kind.value);
        }
        const kind = ORIGINAL_ARMOR_KINDS.find(k => k.name === "Robe")!;
        const enchanted = createOriginalArmorKind(kind, 25, () => 0);
        expect(enchanted.name).toBe("Robe (+1)");
        expect(enchanted.defense).toBe(kind.armor + 1);
        expect(enchanted.baseValue).toBe(kind.value + 30);
    });
});
