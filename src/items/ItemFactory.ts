import { DiceRoll } from "../core/DiceRoll";
import { Item, ItemType, ConsumableEffect } from "./Item";
import { WeaponDefinition, WEAPON_DEFINITIONS } from "../data/WeaponConfig";
import { WearableArmorDefinition, WEARABLE_ARMOR_DEFINITIONS } from "../data/ArmorConfig";

/**
 * Single construction path for generated and shop-stock equipment.
 * This module never consumes RNG; callers select definitions and dice first.
 */
export function createWeaponItem(definition: WeaponDefinition, damage: DiceRoll): Item {
    return new Item(definition.name, ItemType.Weapon, { damage: { ...damage } });
}

export function createWearableArmorItem(definition: WearableArmorDefinition): Item {
    return new Item(definition.name, ItemType.Armor, {
        equipmentSlot: definition.slot,
        defense: definition.defense,
        baseValue: definition.basePrice
    });
}

export interface ConsumableDefinition {
    readonly name: string;
    readonly effect: ConsumableEffect;
    readonly strength?: number;
    readonly baseValue: number;
}

export const CONSUMABLE_DEFINITIONS: readonly ConsumableDefinition[] = [
    { name: "Health Potion", effect: ConsumableEffect.Heal, strength: 25, baseValue: 250 },
    { name: "Town Portal Scroll", effect: ConsumableEffect.TownPortal, baseValue: 100 }
];

export function createConsumableItem(definition: ConsumableDefinition): Item {
    return new Item(definition.name, ItemType.Consumable, {
        effect: definition.effect,
        strength: definition.strength,
        baseValue: definition.baseValue
    });
}

export function findWeaponDefinition(name: string): WeaponDefinition {
    const definition = WEAPON_DEFINITIONS.find(entry => entry.name === name);
    if (!definition) throw new Error(`Unknown weapon definition: ${name}`);
    return definition;
}

export function findWearableArmorDefinition(name: string): WearableArmorDefinition {
    const definition = WEARABLE_ARMOR_DEFINITIONS.find(entry => entry.name === name);
    if (!definition) throw new Error(`Unknown wearable armor definition: ${name}`);
    return definition;
}

export function findConsumableDefinition(name: string): ConsumableDefinition {
    const definition = CONSUMABLE_DEFINITIONS.find(entry => entry.name === name);
    if (!definition) throw new Error(`Unknown consumable definition: ${name}`);
    return definition;
}

/** Full clone used by randomized shop stock (preserves all item metadata). */
export function cloneStockItem(item: Item): Item {
    return new Item(item.name, item.type, {
        effect: item.effect,
        baseValue: item.baseValue,
        damage: item.damage ? { ...item.damage } : undefined,
        defense: item.defense,
        strength: item.strength,
        equipmentSlot: item.equipmentSlot,
        fuel: item.fuel,
        additionalDamage: item.additionalDamage,
        visualId: item.visualId,
        toHit: item.toHit,
        attackIntervalMs: item.attackIntervalMs,
        originalKindId: item.originalKindId,
        originalBaseToHit: item.originalBaseToHit,
        originalBaseToDamage: item.originalBaseToDamage,
        originalBaseDefense: item.originalBaseDefense,
        equipmentKnown:item.equipmentKnown, cursed:item.cursed, equipmentSensed:item.equipmentSensed, originalMagicBaseValue:item.originalMagicBaseValue,
        equipmentProperties: item.equipmentProperties,
        activationTimeout:item.activationTimeout,
        devicePval:item.devicePval,
        originalArtifact: item.originalArtifact, originalArtifactId:item.originalArtifactId, originalEgoId: item.originalEgoId
    });
}

/** Preserve the historical consumable sale copy, including omitted metadata. */
export function cloneSoldConsumable(item: Item): Item {
    return new Item(item.name, item.type, {
        effect: item.effect,
        baseValue: item.baseValue,
        damage: item.damage,
        defense: item.defense,
        strength: item.strength,
        originalKindId: item.originalKindId,
        originalBaseToHit: item.originalBaseToHit,
        originalBaseToDamage: item.originalBaseToDamage,
        originalBaseDefense: item.originalBaseDefense,
        equipmentKnown:item.equipmentKnown, cursed:item.cursed, equipmentSensed:item.equipmentSensed, originalMagicBaseValue:item.originalMagicBaseValue,
        equipmentProperties: item.equipmentProperties,
        originalArtifact: item.originalArtifact, originalArtifactId:item.originalArtifactId, originalEgoId: item.originalEgoId
    });
}
