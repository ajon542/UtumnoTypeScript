import { DiceRoll } from "../core/DiceRoll";

export interface WeaponDefinition {
    name: string;
    minDepth: number;
    maxDepth: number;
    basePrice: number;
    damageOptions: DiceRoll[];
}

export const WEAPON_DEFINITIONS: WeaponDefinition[] = [
    {
        name: "Rusty Sword",
        minDepth: 1,
        maxDepth: 5,
        basePrice: 5,
        damageOptions: [
            { count: 1, sides: 4, bonus: 0 },
            { count: 1, sides: 6, bonus: 0 },
            { count: 2, sides: 3, bonus: 0 }
        ]
    },
    {
        name: "Iron Sword",
        minDepth: 1,
        maxDepth: 15,
        basePrice: 20,
        damageOptions: [
            { count: 1, sides: 8, bonus: 0 },
            { count: 2, sides: 4, bonus: 0 },
            { count: 1, sides: 6, bonus: 2 }
        ]
    },
    {
        name: "Steel Sword",
        minDepth: 6,
        maxDepth: 30,
        basePrice: 50,
        damageOptions: [
            { count: 1, sides: 12, bonus: 1 },
            { count: 2, sides: 6, bonus: 0 },
            { count: 3, sides: 4, bonus: 0 },
            { count: 2, sides: 4, bonus: 3 }
        ]
    },
    {
        name: "Mithril Sword",
        minDepth: 16,
        maxDepth: 50,
        basePrice: 150,
        damageOptions: [
            { count: 2, sides: 8, bonus: 2 },
            { count: 3, sides: 6, bonus: 2 },
            { count: 4, sides: 4, bonus: 3 }
        ]
    },
    {
        name: "Adamantine Sword",
        minDepth: 31,
        maxDepth: Number.POSITIVE_INFINITY,
        basePrice: 400,
        damageOptions: [
            { count: 3, sides: 8, bonus: 3 },
            { count: 4, sides: 6, bonus: 4 },
            { count: 5, sides: 4, bonus: 5 }
        ]
    }
];