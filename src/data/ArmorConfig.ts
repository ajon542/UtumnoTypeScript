export interface ArmorDefinition {
    name: string;
    minDepth: number;
    maxDepth: number;
    minDefense: number;
    maxDefense: number;
    basePrice: number;
}

export const ARMOR_DEFINITIONS: ArmorDefinition[] = [
    {
        name: "Rusty Armor",
        minDepth: 1,
        maxDepth: 5,
        minDefense: 1,
        maxDefense: 2,
        basePrice: 5
    },
    {
        name: "Iron Armor",
        minDepth: 1,
        maxDepth: 15,
        minDefense: 2,
        maxDefense: 4,
        basePrice: 20
    },
    {
        name: "Steel Armor",
        minDepth: 6,
        maxDepth: 30,
        minDefense: 4,
        maxDefense: 7,
        basePrice: 50
    },
    {
        name: "Mithril Armor",
        minDepth: 16,
        maxDepth: 50,
        minDefense: 7,
        maxDefense: 11,
        basePrice: 150
    },
    {
        name: "Adamantine Armor",
        minDepth: 31,
        maxDepth: Number.POSITIVE_INFINITY,
        minDefense: 11,
        maxDefense: 16,
        basePrice: 400
    }
];