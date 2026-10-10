
export enum ItemType {
    Weapon,
    Armor,
    Consumable
}

export enum ConsumableEffect {
    Heal,
    TownPortal
}

export enum ItemRarity {
    Common,
    Uncommon,
    Rare,
    Epic
}

export class Item {
    public quantity = 1;

    constructor(
        public readonly name: string,
        public readonly type: ItemType,
        public readonly rarity: ItemRarity,
        public readonly power: number,
        public readonly effect?: ConsumableEffect,
        public readonly baseValue?: number
    ) {}

    public get value(): number {
        if (this.baseValue !== undefined) {
            return this.baseValue;
        }

        const rarityMultiplier = this.rarity + 1;
        return Math.max(1, this.power * 10 * rarityMultiplier);
    }

    public get sellValue(): number {
        return Math.max(1, Math.floor(this.value / 2));
    }
}
