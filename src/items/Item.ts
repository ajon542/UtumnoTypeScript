import { calculateItemValue, calculateSellValue } from "./ItemValuation";

import { EquipmentSlot } from "./EquipmentSlot";
import { DiceRoll } from "../core/DiceRoll";
import { DiceSystem } from "../systems/DiceSystem";
import { WEAPON_DEFINITIONS } from "../data/WeaponConfig";
import { ARMOR_DEFINITIONS, WEARABLE_ARMOR_DEFINITIONS } from "../data/ArmorConfig";

export enum ItemType {
    Weapon,
    Armor,
    Consumable
}

export enum ConsumableEffect {
    Heal,
    TownPortal
}

export interface ItemOptions {
    effect?: ConsumableEffect;
    baseValue?: number;
    damage?: DiceRoll;
    defense?: number;
    strength?: number;
    equipmentSlot?: EquipmentSlot;
    visualId?: string;
    toHit?: number;
    attackIntervalMs?: number;
    originalKindId?: number;
}

export class Item {
    public quantity = 1;

    public readonly name: string;
    public readonly type: ItemType;
    public readonly effect?: ConsumableEffect;
    public readonly baseValue?: number;
    public readonly damage?: DiceRoll;
    public readonly defense: number;
    public readonly strength: number;
    public readonly equipmentSlot?: EquipmentSlot;
    public readonly visualId?: string;
    public readonly toHit: number;
    public readonly attackIntervalMs?: number;
    public readonly originalKindId?: number;

    constructor(
        name: string,
        type: ItemType,
        options: ItemOptions = {}
    ) {
        this.name = name;
        this.type = type;
        this.effect = options.effect;
        this.baseValue = options.baseValue;
        this.damage = options.damage;
        this.defense = options.defense ?? 0;
        this.strength = options.strength ?? 0;
        // Existing whole-outfit armour is treated as chest armour during migration.
        this.equipmentSlot = options.equipmentSlot ?? (type === ItemType.Armor ? EquipmentSlot.Chest : type === ItemType.Weapon ? EquipmentSlot.MainHand : undefined);
        this.visualId = options.visualId;
        this.toHit = options.toHit ?? 0;
        this.attackIntervalMs = options.attackIntervalMs;
        this.originalKindId = options.originalKindId;
    }

    public get value(): number {
        return calculateItemValue(
            this.type === ItemType.Weapon ? "weapon" :
            this.type === ItemType.Armor ? "armor" : "consumable",
            this.name, this.baseValue, this.damage, this.defense
        );
    }

    public get sellValue(): number {
        return calculateSellValue(this.value);
    }

    public get hasDamageDice(): boolean {
        return this.type === ItemType.Weapon && this.damage !== undefined;
    }
}
