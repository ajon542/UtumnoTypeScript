import { ItemType } from "../src/items/Item";
import { ORIGINAL_WEAPON_KINDS, createOriginalWeaponKind } from "../src/data/OriginalEquipment";
import { ORIGINAL_ITEM_ALLOCATIONS } from "../src/data/OriginalPopulationData";
import { LootSystem } from "../src/systems/LootSystem";

describe("Original weapon generation", () => {
    const lootSystem = new LootSystem();

    test("produces imported AngbandPlus weapon kinds with their actual damage dice", () => {
        for (const depth of [1, 5, 10, 20, 40, 100]) {
            for (let i = 0; i < 100; i++) {
                const item = (lootSystem as any).generateWeapon(depth);
                const kind = ORIGINAL_WEAPON_KINDS.find(k => k.sourceId === item.originalKindId);
                expect(kind).toBeDefined();
                expect(item.type).toBe(ItemType.Weapon);
                expect(item.hasDamageDice).toBe(true);
                expect(item.name).toMatch(new RegExp(`^${kind!.name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}( \\(\\+[1-3]\\))?$`));
                expect(item.damage.count).toBe(kind!.dice[0]);
                expect(item.damage.sides).toBe(kind!.dice[1]);
                expect(item.damage.bonus).toBeGreaterThanOrEqual(kind!.toDamage);
                expect(item.originalBaseToDamage).toBe(kind!.toDamage);
                expect(item.originalBaseToHit).toBe(kind!.toHit);
                expect(item.baseValue).toBeGreaterThanOrEqual(kind!.value);
            }
        }
    });

    test("only picks weapon kinds eligible through the original allocation table", () => {
        for (const depth of [1, 5, 10, 20, 40, 100]) {
            for (let i = 0; i < 100; i++) {
                const item = (lootSystem as any).generateWeapon(depth);
                const allocation = ORIGINAL_ITEM_ALLOCATIONS[item.originalKindId!];
                expect(allocation).toBeDefined();
                expect(allocation.some(([level]) => level <= Math.max(1, depth))).toBe(true);
            }
        }
    });

    test("the same source weapon can be unenchanted or enchanted", () => {
        const kind = ORIGINAL_WEAPON_KINDS.find(k => k.name === "Dagger")!;
        const plain = createOriginalWeaponKind(kind, 25, () => 0.999);
        const enchanted = createOriginalWeaponKind(kind, 25, () => 0);
        expect(plain.name).toBe("Dagger");
        expect(enchanted.name).toBe("Dagger (+1)");
        expect(plain.damage?.bonus).toBe(kind.toDamage);
        expect(enchanted.damage?.bonus).toBe(kind.toDamage + 1);
        expect(enchanted.baseValue).toBe(kind.value + 30);
    });
});
