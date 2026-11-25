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
    TownPortal,
    CureLight, CureSerious, CureCritical, Healing,
    Sleep, Blindness, Confusion, Poison, Speed, Slowness, NeutralizePoison,
    Identify, PhaseDoor, Teleport, Light, Darkness,
    MagicMapping, DetectTreasure, DetectObjects, DetectTraps, LocateDoorsStairs,
    SlowPoison, Boldness, ResistHeat, ResistCold, Weakness, Clumsiness,
    RestoreStrength, RestoreDexterity, Water, AppleJuice, SlimeMoldJuice,
    Heroism, BerserkStrength, Blessing, HolyChant,
    WordOfRecall, SummonMonster, AggravateMonster, TrapCreation, TrapDoorDestruction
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
    originalBaseToHit?: number;
    originalBaseToDamage?: number;
    originalBaseDefense?: number;
    originalArtifact?: boolean;
}

export class Item {
    public quantity = 1;

    public readonly name: string;
    public readonly type: ItemType;
    public readonly effect?: ConsumableEffect;
    public readonly baseValue?: number;
    public damage?: DiceRoll;
    public defense: number;
    public readonly strength: number;
    public readonly equipmentSlot?: EquipmentSlot;
    public readonly visualId?: string;
    public toHit: number;
    public readonly attackIntervalMs?: number;
    public readonly originalKindId?: number;
    public readonly originalBaseToHit: number;
    public readonly originalBaseToDamage: number;
    public readonly originalBaseDefense: number;
    public readonly originalArtifact: boolean;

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
        this.originalBaseToHit = options.originalBaseToHit ?? 0;
        this.originalBaseToDamage = options.originalBaseToDamage ?? 0;
        this.originalBaseDefense = options.originalBaseDefense ?? this.defense;
        this.originalArtifact = options.originalArtifact ?? false;
    }

    /** AngbandPlus spells1.cpp apply_disenchant: enchantment to_h, to_d,
     * to_a decrease, but base weapon dice and armour AC never do. */
    public disenchantOriginalBonuses(random: () => number = Math.random): boolean {
        const toDam = this.damage?.bonus ?? 0;
        const toHit = this.toHit;
        const toAC = this.defense;
        if (toHit <= 0 && toDam <= 0 && toAC <= this.originalBaseDefense) return false;
        if (this.originalArtifact && random() < 0.60) return false;
        const lower = (value: number, floor: number): number => {
            if (value <= 0 || value <= floor) return value;
            let next = value - 1;
            if (next > 5 && random() < 0.20) next--;
            return Math.max(floor, next);
        };
        this.toHit = lower(this.toHit, this.originalBaseToHit);
        if (this.damage) this.damage = { ...this.damage, bonus: lower(toDam, this.originalBaseToDamage) };
        this.defense = lower(this.defense, this.originalBaseDefense);
        return toHit !== this.toHit || toDam !== (this.damage?.bonus ?? 0) || toAC !== this.defense;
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
