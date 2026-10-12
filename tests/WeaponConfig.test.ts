import { WEAPON_DEFINITIONS } from "../src/data/WeaponConfig";
import { DiceSystem } from "../src/systems/DiceSystem";

describe("WeaponConfig", () => {
    test("all weapons have valid damage configurations", () => {
        for (const weapon of WEAPON_DEFINITIONS) {
            expect(weapon.damageOptions.length).toBeGreaterThan(0);

            for (const damage of weapon.damageOptions) {
                expect(damage.count).toBeGreaterThan(0);
                expect(damage.sides).toBeGreaterThan(0);
                expect(DiceSystem.maximum(damage)).toBeGreaterThanOrEqual(
                    DiceSystem.minimum(damage)
                );
            }
        }
    });

    test("every dungeon depth from 1 to 100 has eligible weapons", () => {
        for (let depth = 1; depth <= 100; depth++) {
            const eligible = WEAPON_DEFINITIONS.filter(
                weapon => depth >= weapon.minDepth && depth <= weapon.maxDepth
            );

            expect(eligible.length).toBeGreaterThan(0);
        }
    });

    test("steel swords have multiple possible damage configurations", () => {
        const steel = WEAPON_DEFINITIONS.find(
            weapon => weapon.name === "Steel Sword"
        );

        expect(steel).toBeDefined();
        expect(steel!.damageOptions.length).toBeGreaterThan(1);
    });
});