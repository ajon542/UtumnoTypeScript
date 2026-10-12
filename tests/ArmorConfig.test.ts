import { ARMOR_DEFINITIONS } from "../src/data/ArmorConfig";

describe("ArmorConfig", () => {
    test("all armor definitions have valid defense ranges", () => {
        for (const armor of ARMOR_DEFINITIONS) {
            expect(armor.minDefense).toBeGreaterThan(0);
            expect(armor.maxDefense).toBeGreaterThanOrEqual(armor.minDefense);
            expect(armor.basePrice).toBeGreaterThan(0);
        }
    });

    test("every dungeon depth from 1 to 100 has eligible armor", () => {
        for (let depth = 1; depth <= 100; depth++) {
            const eligible = ARMOR_DEFINITIONS.filter(
                armor => depth >= armor.minDepth && depth <= armor.maxDepth
            );

            expect(eligible.length).toBeGreaterThan(0);
        }
    });

    test("steel armor supports different defense values", () => {
        const steel = ARMOR_DEFINITIONS.find(
            armor => armor.name === "Steel Armor"
        );

        expect(steel).toBeDefined();
        expect(steel!.maxDefense).toBeGreaterThan(steel!.minDefense);
    });

    test("higher-tier armor has greater defensive potential", () => {
        const iron = ARMOR_DEFINITIONS.find(
            armor => armor.name === "Iron Armor"
        );
        const steel = ARMOR_DEFINITIONS.find(
            armor => armor.name === "Steel Armor"
        );
        const mithril = ARMOR_DEFINITIONS.find(
            armor => armor.name === "Mithril Armor"
        );

        expect(steel!.maxDefense).toBeGreaterThan(iron!.maxDefense);
        expect(mithril!.maxDefense).toBeGreaterThan(steel!.maxDefense);
    });
});