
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
    }

    public get value(): number {
        if (this.baseValue !== undefined) {
            return this.baseValue;
        }

        if (this.type === ItemType.Weapon && this.damage) {
            const definition = WEAPON_DEFINITIONS.find(
                weapon => weapon.name === this.name
            );

            const basePrice = definition?.basePrice ?? 0;
            const averageDamage = DiceSystem.average(this.damage);

            return Math.max(1, Math.round(basePrice + averageDamage * 10));
        }

        if (this.type === ItemType.Armor) {
            const definition = [...ARMOR_DEFINITIONS, ...WEARABLE_ARMOR_DEFINITIONS].find(
                armor => armor.name === this.name
            );

            if (definition) {
                return Math.max(1, definition.basePrice + this.defense * 10);
            }
        }

        return 1;
    }

    public get sellValue(): number {
        return Math.max(1, Math.floor(this.value / 2));
    }

    public get hasDamageDice(): boolean {
        return this.type === ItemType.Weapon && this.damage !== undefined;
    }
}
