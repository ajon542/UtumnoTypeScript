import { TownShopType } from "../src/dungeon/TownGenerator";
import { SHOP_DEFINITIONS, createTownShops } from "../src/shops/ShopConfig";

describe("shop type mapping", () => {
    test("every town shop type has one explicit definition", () => {
        const types = SHOP_DEFINITIONS.map(definition => definition.type);
        expect(types).toEqual([
            TownShopType.Weaponsmith,
            TownShopType.Armoury,
            TownShopType.GeneralStore,
            TownShopType.Alchemist
        ]);
        expect(new Set(types).size).toBe(types.length);
    });

    test("shop identity is independent of definition order", () => {
        const original = [...SHOP_DEFINITIONS];
        const random = jest.spyOn(Math, "random").mockReturnValue(0);
        try {
            const expected = new Map(original.map(def => [def.type, def.name]));
            SHOP_DEFINITIONS.reverse();
            const shops = createTownShops();
            expect(shops.size).toBe(original.length);
            for (const [type, name] of expected) {
                expect(shops.get(type)?.name).toBe(name);
            }
        } finally {
            SHOP_DEFINITIONS.splice(0, SHOP_DEFINITIONS.length, ...original);
            random.mockRestore();
        }
    });
});
