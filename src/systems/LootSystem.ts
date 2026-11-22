import { createOriginalConsumable } from "../data/OriginalConsumables";
import { ORIGINAL_DROP_FLAGS } from "../data/OriginalPopulationData";
import { isOriginalMonsterMode } from "../data/OriginalMonsterMode";
import { generateOriginalWeapon, generateOriginalArmor, ORIGINAL_WEAPON_KINDS, ORIGINAL_ARMOR_KINDS, createOriginalWeaponKind, createOriginalArmorKind } from "../data/OriginalEquipment";
import { selectOriginalObjectKind } from "../data/OriginalObjectAllocation";

import { Item, ItemType } from "../items/Item";
import { MonsterType, MONSTER_DEFINITIONS } from "../data/MonsterConfig";
import { LootDrop } from "../items/LootDrop";
import { weaponsAtDepth, wearableArmorAtDepth } from "../data/EquipmentEligibility";
import { createWeaponItem, createWearableArmorItem } from "../items/ItemFactory";

export class LootSystem {
    public generateItem(depth: number): Item {
        const type = Math.random() < 0.5 ? ItemType.Weapon : ItemType.Armor;

        if (type === ItemType.Weapon) {
            return this.generateWeapon(depth);
        }

        return this.generateArmor(depth);
    }

    /**
     * Source src/object.cpp get_obj_num picks from ALL k_info categories before
     * the game decides how to instantiate that kind. Do not reroll unsupported
     * kinds into weapons/armour: doing so makes almost every floor object gear.
     * Returns null for original categories not yet implemented in Utumno.
     */
    public generateOriginalAllocatedItem(depth:number, rng:()=>number=Math.random):Item|null {
        const kind=selectOriginalObjectKind(depth,rng);
        if(!kind)return null;
        const weapon=ORIGINAL_WEAPON_KINDS.find(k=>k.sourceId===kind.id);
        if(weapon)return createOriginalWeaponKind(weapon,depth,rng);
        const armor=ORIGINAL_ARMOR_KINDS.find(k=>k.sourceId===kind.id);
        if(armor)return createOriginalArmorKind(armor,depth,rng);
        return createOriginalConsumable(kind);
    }

    public generateLoot(depth: number, monsterType: MonsterType): LootDrop {
        const loot: LootDrop = {
            gold: 0,
            items: []
        };

        const definition = MONSTER_DEFINITIONS[monsterType];
        if (isOriginalMonsterMode() && definition?.originalId !== undefined) {
            const flags = ORIGINAL_DROP_FLAGS[definition.originalId] ?? [];
            let count = 0;
            if (flags.includes("DROP_60") && Math.random() < .60) count++;
            if (flags.includes("DROP_90") && Math.random() < .90) count++;
            for (const [flag, dice] of [["DROP_1D2",1],["DROP_2D2",2],["DROP_3D2",3],["DROP_4D2",4]] as const) {
                if (flags.includes(flag)) for (let i=0;i<dice;i++) count += 1 + Math.floor(Math.random()*2);
            }
            for (let i=0;i<count;i++) {
                const item = flags.includes("ONLY_ITEM") || (!flags.includes("ONLY_GOLD") && Math.random() >= .5);
                if (item) {
                    const generated=this.generateOriginalAllocatedItem(Math.max(depth, definition.originalDepth ?? depth));
                    if(generated)loot.items.push(generated);
                }
                else loot.gold += Math.max(1, Math.floor((depth + 1) * (1 + Math.random()*4)));
            }
            return loot;
        }
        const drop = definition?.loot;
        // Unknown monster IDs retain the legacy zero-gold fallback.
        const goldChance = drop?.goldChance ?? 0;
        const minGold = drop?.minGold ?? 0;
        const maxGold = drop?.maxGold ?? 0;

        // Gold is rolled independently.
        if (Math.random() < goldChance) {
            loot.gold = minGold +
                Math.floor(Math.random() * (maxGold - minGold + 1));
        }

        // Equipment is rolled independently.
        if (Math.random() < (drop?.equipmentChance ?? 0.15)) {
            loot.items.push(this.generateItem(depth));
        }

        return loot;
    }

    private generateWeapon(depth: number): Item {
        if (isOriginalMonsterMode()) return generateOriginalWeapon(depth);
        const eligibleWeapons = weaponsAtDepth(depth);

        if (eligibleWeapons.length === 0) {
            throw new Error(`No weapons available at depth ${depth}`);
        }

        const definition = eligibleWeapons[
            Math.floor(Math.random() * eligibleWeapons.length)
        ];

        const damage = definition.damageOptions[
            Math.floor(Math.random() * definition.damageOptions.length)
        ];

        return createWeaponItem(definition, damage);
    }

    private generateArmor(depth: number): Item {
        if (isOriginalMonsterMode()) return generateOriginalArmor(depth);
        const eligible = wearableArmorAtDepth(depth);
        if (!eligible.length) throw new Error(`No wearable armor available at depth ${depth}`);
        const definition = eligible[Math.floor(Math.random() * eligible.length)];
        return createWearableArmorItem(definition);
    }
}
