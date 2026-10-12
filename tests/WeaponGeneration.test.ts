import { ItemType } from "../src/items/Item";
import { WEAPON_DEFINITIONS } from "../src/data/WeaponConfig";
import { LootSystem } from "../src/systems/LootSystem";

describe("Weapon generation", () => {
    const lootSystem = new LootSystem();

    test("generates weapons with damage dice", () => {
        const weapon = (lootSystem as any).generateWeapon(10);

        expect(weapon.type).toBe(ItemType.Weapon);
        expect(weapon.damage).toBeDefined();
        expect(weapon.hasDamageDice).toBe(true);
    });

    test("generates only weapons eligible for the dungeon depth", () => {
        for (const depth of [1, 5, 10, 20, 40, 100]) {
            for (let i = 0; i < 100; i++) {
                const weapon = (lootSystem as any).generateWeapon(depth);
                const definition = WEAPON_DEFINITIONS.find(
                    entry => entry.name === weapon.name
                );

                expect(definition).toBeDefined();
                expect(depth).toBeGreaterThanOrEqual(definition!.minDepth);
                expect(depth).toBeLessThanOrEqual(definition!.maxDepth);
            }
        }
    });

    test("can generate different damage configurations for the same weapon", () => {
        const configurations = new Set<string>();

        for (let i = 0; i < 200; i++) {
            const weapon = (lootSystem as any).generateWeapon(10);

            if (weapon.name === "Steel Sword") {
                configurations.add(JSON.stringify(weapon.damage));
            }
        }

        expect(configurations.size).toBeGreaterThan(1);
    });
});