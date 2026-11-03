import {
    weaponsAtDepth, wearableArmorAtDepth, wearableArmorOverlappingDepthRange
} from "../src/data/EquipmentEligibility";
import { WEAPON_DEFINITIONS } from "../src/data/WeaponConfig";
import { WEARABLE_ARMOR_DEFINITIONS } from "../src/data/ArmorConfig";
import { LootSystem } from "../src/systems/LootSystem";
import { SHOP_DEFINITIONS } from "../src/shops/ShopConfig";
import { TownShopType } from "../src/dungeon/TownGenerator";

const depths = [0, 1, 5, 6, 8, 10, 15, 16, 30, 31, 50, 51, 100];

describe("M2.30 ordered equipment eligibility", () => {
    test.each(depths)("depth %i matches original inclusive weapon and armour filters", depth => {
        expect(weaponsAtDepth(depth)).toEqual(WEAPON_DEFINITIONS.filter(
            item => depth >= item.minDepth && depth <= item.maxDepth
        ));
        expect(wearableArmorAtDepth(depth)).toEqual(WEARABLE_ARMOR_DEFINITIONS.filter(
            item => depth >= item.minDepth && depth <= item.maxDepth
        ));
    });

    test("shop range overlap is not a single-depth filter", () => {
        const expected = WEARABLE_ARMOR_DEFINITIONS.filter(
            item => item.minDepth <= 10 && item.maxDepth >= 1
        );
        expect(wearableArmorOverlappingDepthRange(1, 10)).toEqual(expected);
        const armoury = SHOP_DEFINITIONS.find(s => s.type === TownShopType.Armoury)!;
        expect(armoury.inventory.map(item => item.name)).toEqual(expected.map(item => item.name));
    });

    test("selection retains reference identity and original definition order", () => {
        const selected = weaponsAtDepth(10);
        expect(selected.every(item => WEAPON_DEFINITIONS.includes(item))).toBe(true);
        expect(selected.map(item => WEAPON_DEFINITIONS.indexOf(item))).toEqual(
            [...selected.map(item => WEAPON_DEFINITIONS.indexOf(item))].sort((a, b) => a - b)
        );
    });

    test("loot still consumes exactly three weapon RNG calls and two armour calls", () => {
        const random = jest.spyOn(Math, "random");
        try {
            random.mockReturnValue(0);
            expect(new LootSystem().generateItem(1).name).toBe("Rusty Sword");
            expect(random).toHaveBeenCalledTimes(3);
            random.mockClear();
            random.mockReturnValue(0.75);
            expect(wearableArmorAtDepth(1)).toContainEqual(expect.objectContaining({ name: "Cloth Trousers" }));
            expect(new LootSystem().generateItem(1).type).toBe(1);
            expect(random).toHaveBeenCalledTimes(2);
        } finally {
            random.mockRestore();
        }
    });
});
