export enum ItemType {
    Weapon,
    Armor
}

export enum ItemRarity {
    Common,
    Uncommon,
    Rare,
    Epic
}

export class Item {
    constructor(
        public readonly name: string,
        public readonly type: ItemType,
        public readonly rarity: ItemRarity,
        public readonly power: number
    ) {}
}