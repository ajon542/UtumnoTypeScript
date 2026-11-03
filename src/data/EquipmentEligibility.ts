import { WEAPON_DEFINITIONS, WeaponDefinition } from "./WeaponConfig";
import { WEARABLE_ARMOR_DEFINITIONS, WearableArmorDefinition } from "./ArmorConfig";

/**
 * Ordered content queries. These functions do not consume RNG, sort, clone, or
 * modify definitions: the original array order is part of seeded loot behavior.
 */
export function weaponsAtDepth(depth: number): WeaponDefinition[] {
    return WEAPON_DEFINITIONS.filter(
        weapon => depth >= weapon.minDepth && depth <= weapon.maxDepth
    );
}

export function wearableArmorAtDepth(depth: number): WearableArmorDefinition[] {
    return WEARABLE_ARMOR_DEFINITIONS.filter(
        armor => depth >= armor.minDepth && depth <= armor.maxDepth
    );
}

/** Shop stock uses range overlap, not eligibility at a single depth. */
export function wearableArmorOverlappingDepthRange(
    minDepth: number, maxDepth: number
): WearableArmorDefinition[] {
    return WEARABLE_ARMOR_DEFINITIONS.filter(
        armor => armor.minDepth <= maxDepth && armor.maxDepth >= minDepth
    );
}
