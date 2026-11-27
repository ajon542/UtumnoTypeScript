import { originalDeviceKind } from "../data/OriginalDeviceData";
import { originalDeviceValue } from "../systems/OriginalDeviceRules";
import { originalRangedKind } from "../data/OriginalRangedData";
import { ORIGINAL_KIND_WEIGHTS } from "../data/OriginalItemWeights";
import { originalArtifactActivation } from "../data/OriginalArtifactActivations";
import { ORIGINAL_ARTIFACT_BY_ID } from "../data/OriginalArtifactCatalog";
import { ORIGINAL_EGO_BY_ID, isOriginalEgoSupported, originalEgoTickets } from "../data/OriginalEgos";
import { assertWeaponDamageProperties, normalizeEquipmentProperties, type EquipmentProperties } from "./EquipmentProperties";
import { calculateItemValue, calculateSellValue } from "./ItemValuation";

import { EquipmentSlot, isJewellerySlot } from "./EquipmentSlot";
import { DiceRoll } from "../core/DiceRoll";
import { DiceSystem } from "../systems/DiceSystem";
import { WEAPON_DEFINITIONS } from "../data/WeaponConfig";
import { ARMOR_DEFINITIONS, WEARABLE_ARMOR_DEFINITIONS } from "../data/ArmorConfig";

export enum ItemType {
    Weapon,
    Armor,
    Consumable,
    Launcher,
    Ammunition,
    Device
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
    WordOfRecall, SummonMonster, AggravateMonster, TrapCreation, TrapDoorDestruction, RemoveCurse, RefuelLight, Recharge
}

export interface ItemOptions {
    equipmentProperties?: EquipmentProperties;
    fuel?: number;
    additionalDamage?: number;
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
    originalArtifactId?: number;
    activationTimeout?: number;
    devicePval?: number;
    originalEgoId?: number;
    equipmentKnown?: boolean;
    cursed?: boolean;
    equipmentSensed?: boolean;
    originalMagicBaseValue?: number;
}

export class Item {
    public quantity = 1;
    /** Source unit weight in tenths of a pound. Legacy synthetic items have no source weight. */
    public get weight(): number {
        return (this.originalArtifactId === undefined ? undefined : ORIGINAL_ARTIFACT_BY_ID.get(this.originalArtifactId)?.weight)
            ?? (this.originalKindId === undefined ? 0 : ORIGINAL_KIND_WEIGHTS[this.originalKindId] ?? 0);
    }
    public get totalWeight(): number { return this.weight * this.quantity; }
    public fuel?: number;
    public equipmentProperties?: EquipmentProperties;
    public equipmentKnown: boolean;
    public cursed: boolean;
    public equipmentSensed: boolean;
    public originalMagicBaseValue?: number;

    public readonly name: string;
    public readonly type: ItemType;
    public readonly effect?: ConsumableEffect;
    public readonly baseValue?: number;
    public damage?: DiceRoll;
    public defense: number;
    public readonly strength: number;
    public equipmentSlot?: EquipmentSlot;
    public additionalDamage: number;
    public readonly visualId?: string;
    public toHit: number;
    public readonly attackIntervalMs?: number;
    public readonly originalKindId?: number;
    public readonly originalBaseToHit: number;
    public readonly originalBaseToDamage: number;
    public readonly originalBaseDefense: number;
    public readonly originalArtifact: boolean;
    public readonly originalArtifactId?: number;
    /** Remaining source world turns, not milliseconds. */
    public activationTimeout?: number;
    /** Per-unit charges (wand/staff) or remaining world turns (rod). */
    public devicePval?: number;
    public readonly originalEgoId?: number;

    constructor(
        name: string,
        type: ItemType,
        options: ItemOptions = {}
    ) {
        this.name = name;
        this.type = type;
        const properties = normalizeEquipmentProperties(options.equipmentProperties);
        if (properties && type === ItemType.Consumable) throw new Error("Consumables cannot grant equipment properties.");
        assertWeaponDamageProperties(properties, (type === ItemType.Weapon || type === ItemType.Ammunition) && !!options.damage);
        this.equipmentProperties = properties;
        this.effect = options.effect;
        this.baseValue = options.baseValue;
        this.damage = options.damage;
        this.defense = options.defense ?? 0;
        this.strength = options.strength ?? 0;
        // Existing whole-outfit armour is treated as chest armour during migration.
        this.equipmentSlot = options.equipmentSlot ?? (type === ItemType.Armor ? EquipmentSlot.Chest : type === ItemType.Weapon ? EquipmentSlot.MainHand : type === ItemType.Launcher ? EquipmentSlot.Launcher : type === ItemType.Ammunition ? EquipmentSlot.Ammunition : undefined);
        this.additionalDamage = options.additionalDamage ?? 0;
        if ((type === ItemType.Launcher || type === ItemType.Ammunition) &&
            (this.equipmentSlot !== (type === ItemType.Launcher ? EquipmentSlot.Launcher : EquipmentSlot.Ammunition) ||
            (type === ItemType.Launcher ? ![73,74,75,76,77].includes(options.originalKindId ?? -1) || !!options.damage : ![78,79,80,81,82,83].includes(options.originalKindId ?? -1) || !options.damage))) throw new Error("Invalid ranged equipment.");
        if (type !== ItemType.Launcher && type !== ItemType.Ammunition && (this.equipmentSlot === EquipmentSlot.Launcher || this.equipmentSlot === EquipmentSlot.Ammunition)) throw new Error("Invalid ranged slot.");
        if (!Number.isSafeInteger(this.additionalDamage) || Math.abs(this.additionalDamage)>1000 || (this.additionalDamage && (type!==ItemType.Launcher && (type!==ItemType.Armor || !(isJewellerySlot(this.equipmentSlot)||this.equipmentSlot===EquipmentSlot.Hands||this.equipmentSlot===EquipmentSlot.Cloak))))) throw new Error("Invalid equipment damage bonus.");
        this.visualId = options.visualId;
        this.toHit = options.toHit ?? 0;
        this.attackIntervalMs = options.attackIntervalMs;
        this.originalKindId = options.originalKindId;
        const device=originalDeviceKind(this.originalKindId);
        if(type===ItemType.Device){
            if(!device||name!==device.name||options.baseValue!==device.value||options.devicePval===undefined||
                !Number.isSafeInteger(options.devicePval)||options.devicePval<0||options.devicePval>32767||
                this.equipmentSlot!==undefined||options.effect!==undefined||options.damage!==undefined||properties||
                options.originalArtifact||options.originalArtifactId!==undefined||options.originalEgoId!==undefined||
                this.defense||this.strength||this.toHit||this.additionalDamage||options.originalMagicBaseValue!==undefined||options.cursed||options.equipmentSensed)
                throw new Error("Invalid original device.");
            this.devicePval=options.devicePval;
        }else if(options.devicePval!==undefined||device)throw new Error("Invalid device metadata.");
        const permanentPhial=this.originalKindId===500&&options.originalArtifact===true&&options.originalArtifactId===1&&type===ItemType.Armor&&this.equipmentSlot===EquipmentSlot.Light;
        if ((this.originalKindId===500||options.originalArtifactId===1)&&!permanentPhial) throw new Error("Invalid permanent light artifact.");
        if (this.equipmentSlot === EquipmentSlot.Light && options.fuel === undefined && !permanentPhial) throw new Error("Light source requires fuel.");
        if (options.fuel !== undefined) {
            if (type !== ItemType.Armor || this.equipmentSlot !== EquipmentSlot.Light || ![346,347].includes(this.originalKindId ?? -1) || !Number.isSafeInteger(options.fuel) || options.fuel < 0 || options.fuel > (this.originalKindId === 346 ? 5000 : 15000)) throw new Error("Invalid light fuel.");
            this.fuel = options.fuel;
        }
        this.originalBaseToHit = options.originalBaseToHit ?? 0;
        this.originalBaseToDamage = options.originalBaseToDamage ?? 0;
        this.originalBaseDefense = options.originalBaseDefense ?? this.defense;
        this.originalArtifact = options.originalArtifact ?? false;
        if(options.originalArtifactId!==undefined){
            const artifact=ORIGINAL_ARTIFACT_BY_ID.get(options.originalArtifactId);
            if(!artifact||!this.originalArtifact||artifact.kindId!==this.originalKindId||type===ItemType.Consumable||options.originalEgoId!==undefined)throw new Error("Invalid original artifact item.");
            this.originalArtifactId=artifact.id;
        }
        const activation=originalArtifactActivation(this.originalArtifactId);
        if(options.activationTimeout!==undefined&&(!activation||!Number.isSafeInteger(options.activationTimeout)||options.activationTimeout<0||options.activationTimeout>activation.recharge+Math.max(0,activation.extraRecharge-1)))throw new Error("Invalid artifact activation timeout.");
        if(activation)this.activationTimeout=options.activationTimeout??0;
        if(options.originalEgoId!==undefined){
            const ego=ORIGINAL_EGO_BY_ID.get(options.originalEgoId);
            if(!ego||!isOriginalEgoSupported(ego)||this.originalArtifact||type===ItemType.Consumable||this.originalKindId===undefined||options.originalMagicBaseValue===undefined||
                (type===ItemType.Weapon)!==(this.originalKindId>=30&&this.originalKindId<=72)||
                ![...originalEgoTickets(this.originalKindId,2),...originalEgoTickets(this.originalKindId,-2)].includes(ego.id))throw new Error("Invalid original ego item.");
            this.originalEgoId=ego.id;
        }
        this.equipmentKnown = options.equipmentKnown ?? true;
        this.cursed = options.cursed ?? false;
        this.equipmentSensed = options.equipmentSensed ?? false;
        this.originalMagicBaseValue = options.originalMagicBaseValue;
    }

    /** AngbandPlus spells1.cpp apply_disenchant: enchantment to_h, to_d,
     * to_a decrease, but base weapon dice and armour AC never do. */
    public disenchantOriginalBonuses(random: () => number = Math.random): boolean {
        const toDam = this.damage?.bonus ?? (this.type===ItemType.Launcher?this.additionalDamage:0);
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
        else if(this.type===ItemType.Launcher)this.additionalDamage=lower(toDam,this.originalBaseToDamage);
        this.defense = lower(this.defense, this.originalBaseDefense);
        return toHit !== this.toHit || toDam !== (this.damage?.bonus ?? (this.type===ItemType.Launcher?this.additionalDamage:0)) || toAC !== this.defense;
    }

    public get equipmentFeeling(): string {
        if(this.originalArtifactId!==undefined)return this.cursed?"terrible":"special";
        if(this.cursed) return "cursed";
        if(this.originalEgoId!==undefined) return ORIGINAL_EGO_BY_ID.get(this.originalEgoId)?.cost===0 ? "broken" : "excellent";
        if(isJewellerySlot(this.equipmentSlot)) return this.equipmentProperties || this.toHit>0 || this.additionalDamage>0 || this.defense>0 ? "good" : "average";
        const bonus = (this.type === ItemType.Weapon || this.type === ItemType.Launcher || this.type === ItemType.Ammunition) ? this.toHit + (this.damage?.bonus ?? this.additionalDamage) : this.defense-this.originalBaseDefense;
        return bonus > 0 ? "good" : "average";
    }

    public get equipmentLabel(): string {
        if (this.type === ItemType.Device) return this.equipmentKnown ? this.name : `Unknown ${originalDeviceKind(this.originalKindId)!.category}`;
        if (this.type === ItemType.Consumable) return this.name;
        const base = this.name.replace(/ \([+-]\d+(?:,[+-]\d+)?\)$/, "");
        if (isJewellerySlot(this.equipmentSlot)) {
            // Flavour names are assigned per character by ItemIdentification.
            if (!this.equipmentKnown) return (this.equipmentSlot===EquipmentSlot.Amulet?"Unknown Amulet":"Unknown Ring") + (this.equipmentSensed ? ` {${this.equipmentFeeling}}` : " {?}");
            return base + (this.cursed ? " {cursed}" : "");
        }
        if (!this.equipmentKnown) return base + (this.equipmentSensed ? ` {${this.equipmentFeeling}}` : " {?}");
        const ego = this.originalEgoId===undefined?undefined:ORIGINAL_EGO_BY_ID.get(this.originalEgoId);
        const artifact=this.originalArtifactId===undefined?undefined:ORIGINAL_ARTIFACT_BY_ID.get(this.originalArtifactId);
        const identifiedName = artifact ? `${base} ${artifact.suffix}` : ego ? `${base} ${ego.suffix}` : base;
        const signed = (n: number) => `${n >= 0 ? "+" : ""}${n}`;
        const bonus = this.equipmentSlot===EquipmentSlot.Light ? "" : (this.type === ItemType.Weapon || this.type === ItemType.Launcher || this.type === ItemType.Ammunition) ? ` (${signed(this.toHit)},${signed(this.damage?.bonus ?? this.additionalDamage)})` : ` [${this.originalBaseDefense},${signed(this.defense-this.originalBaseDefense)}]`;
        return (this.originalMagicBaseValue === undefined ? this.name : identifiedName + bonus) + (this.cursed ? " {cursed}" : "");
    }

    public get value(): number {
        if (this.type===ItemType.Device) return originalDeviceValue(originalDeviceKind(this.originalKindId)!,this.devicePval!);
        if (this.type !== ItemType.Consumable && this.cursed) return 0;
        if(this.originalArtifactId!==undefined)return ORIGINAL_ARTIFACT_BY_ID.get(this.originalArtifactId)!.cost;
        if (isJewellerySlot(this.equipmentSlot)) {
            const statValues=Object.values(this.equipmentProperties?.statBonuses??{});
            if(!this.baseValue || this.defense<0 || this.toHit<0 || this.additionalDamage<0 || statValues.some(n=>n<0))return 0;
            return this.baseValue + 100*(this.toHit+this.additionalDamage+this.defense) + 200*statValues.reduce((sum,n)=>sum+n,0);
        }
        if (this.type === ItemType.Launcher || this.type === ItemType.Ammunition) {
            const k = originalRangedKind(this.originalKindId)!;
            const bonus = this.toHit + (this.damage?.bonus ?? this.additionalDamage);
            if (bonus < 0) return 0;
            const extraDice = k.dice && this.damage && this.damage.sides === k.dice[1]
                ? Math.max(0, this.damage.count - k.dice[0]) * this.damage.sides : 0;
            return (this.originalMagicBaseValue ?? this.baseValue ?? k.value) + (this.originalEgoId===undefined?0:ORIGINAL_EGO_BY_ID.get(this.originalEgoId)!.cost) + (this.type === ItemType.Ammunition ? 5 : 100) * (bonus + extraDice);
        }
        if (this.originalMagicBaseValue !== undefined) {
            // Source base-kind + ego cost; ordinary numeric valuation remains unchanged.
            const ego = this.originalEgoId===undefined?undefined:ORIGINAL_EGO_BY_ID.get(this.originalEgoId);
            const stats=Object.values(this.equipmentProperties?.statBonuses??{});
            if(ego&&(ego.cost===0||stats.some(n=>n<0)))return 0;
            const bonus = this.type === ItemType.Weapon ? this.toHit + (this.damage?.bonus ?? 0) : this.defense - this.originalBaseDefense;
            if(bonus<0 || !this.originalMagicBaseValue) return 0;
            return Math.max(0, this.originalMagicBaseValue + (ego?.cost??0) + (ego?200*stats.reduce((a,b)=>a+b,0):0) + 100 * (bonus+(this.type===ItemType.Armor?this.toHit+this.additionalDamage:0)));
        }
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
