import { isOriginalDeviceUsable } from "../data/OriginalDeviceCapabilities";
import { createOriginalDevice } from "../data/OriginalDevices";
import { originalRangedKind, createMysteryOriginalRanged, originalMissilePile } from "../data/OriginalRangedKinds";
import { createOriginalLight } from "../data/OriginalLight";
import { ORIGINAL_JEWELLERY_KINDS, createOriginalJewellery } from "../data/OriginalJewellery";
import { ORIGINAL_MONSTER_BY_ID } from "../data/OriginalMonsterCatalog";
import { createOriginalConsumable } from "../data/OriginalConsumables";
import { OriginalArtifactRegistry } from "../data/OriginalArtifacts";
import { rollEquipmentPower, ORIGINAL_GOOD_KIND_IDS, OriginalLootQuality } from "../data/OriginalLootQuality";
import { generateOriginalWeapon, generateOriginalArmor, ORIGINAL_WEAPON_KINDS, ORIGINAL_ARMOR_KINDS, createMysteryOriginalWeapon, createMysteryOriginalArmor, generateMysteryOriginalEquipment } from "../data/OriginalEquipment";
import { selectOriginalObjectKind } from "../data/OriginalObjectAllocation";

import { Item, ItemType } from "../items/Item";
import { MonsterType, MONSTER_DEFINITIONS } from "../data/MonsterConfig";
import { LootDrop } from "../items/LootDrop";

export class LootSystem {
    public readonly artifacts=new OriginalArtifactRegistry();
    public generateItem(depth: number): Item {
        const type = Math.random() < 0.5 ? ItemType.Weapon : ItemType.Armor;

        return generateMysteryOriginalEquipment(depth,type===ItemType.Weapon);
    }

    /**
     * Source src/object.cpp get_obj_num picks from ALL k_info categories before
     * the game decides how to instantiate that kind. Do not reroll unsupported
     * kinds into weapons/armour: doing so makes almost every floor object gear.
     * Returns null for original categories not yet implemented in Utumno.
     */
    public generateOriginalAllocatedItem(depth:number, rng:()=>number=Math.random, quality:OriginalLootQuality="normal", dungeonDepth=depth):Item|null {
        const special=this.artifacts.rollSpecial(dungeonDepth,quality,rng);
        if(special)return special;
        const kind=selectOriginalObjectKind(depth+(quality==="normal"?0:10),rng, k=>quality==="normal" || ORIGINAL_GOOD_KIND_IDS.has(k.id));
        if(!kind)return null;
        const weapon=ORIGINAL_WEAPON_KINDS.find(k=>k.sourceId===kind.id);
        const armor=ORIGINAL_ARMOR_KINDS.find(k=>k.sourceId===kind.id);
        const ranged=originalRangedKind(kind.id);
        if(weapon||armor||ranged){
            const power=rollEquipmentPower(depth,quality,rng);
            const artifact=this.artifacts.roll(kind.id,dungeonDepth,power,quality==="great",rng);
            if(artifact)return artifact;
            if(ranged){const item=createMysteryOriginalRanged(kind.id,depth,rng,quality,power);if(ranged.dice)item.quantity=originalMissilePile(rng);return item;}
            return weapon?createMysteryOriginalWeapon(weapon,depth,rng,quality,power):createMysteryOriginalArmor(armor!,depth,rng,quality,power);
        }
        const jewellery=ORIGINAL_JEWELLERY_KINDS.find(k=>k.id===kind.id);
        if(jewellery)return createOriginalJewellery(jewellery,depth,rng,false,quality);
        if(isOriginalDeviceUsable(kind.id))return createOriginalDevice(kind.id,rng);
        return createOriginalLight(kind.id) ?? createOriginalConsumable(kind);
    }

    public generateLoot(depth: number, monsterType: MonsterType): LootDrop {
        const loot: LootDrop = {
            gold: 0,
            items: []
        };

        const definition = MONSTER_DEFINITIONS[monsterType];
        if (definition?.originalId !== undefined) {
            const flags = definition.originalFlags ?? ORIGINAL_MONSTER_BY_ID.get(definition.originalId)?.flags ?? [];
            const quality:OriginalLootQuality = flags.includes("DROP_GREAT") ? "great" : flags.includes("DROP_GOOD") ? "good" : "normal";
            let count = 0;
            if (flags.includes("DROP_60") && Math.random() < .60) count++;
            if (flags.includes("DROP_90") && Math.random() < .90) count++;
            for (const [flag, dice] of [["DROP_1D2",1],["DROP_2D2",2],["DROP_3D2",3],["DROP_4D2",4]] as const) {
                if (flags.includes(flag)) for (let i=0;i<dice;i++) count += 1 + Math.floor(Math.random()*2);
            }
            for (let i=0;i<count;i++) {
                const item = flags.includes("ONLY_ITEM") || (!flags.includes("ONLY_GOLD") && Math.random() >= .5);
                if (item) {
                    const native=definition.originalDepth ?? depth;
                    // Normal rewards retain the existing depth adapter. Quality rewards
                    // use a roll between race and dungeon depths (source rand_range).
                    const generationDepth=quality==="normal"?Math.max(depth,native):Math.min(depth,native)+Math.floor(Math.random()*(Math.abs(depth-native)+1));
                    const generated=this.generateOriginalAllocatedItem(generationDepth,Math.random,quality,depth);
                    if(generated)loot.items.push(generated);
                }
                else loot.gold += Math.max(1, Math.floor((depth + 1) * (1 + Math.random()*4)));
            }
            return loot;
        }
        return loot;
    }

    private generateWeapon(depth: number): Item {
        return generateOriginalWeapon(depth);
    }

    private generateArmor(depth: number): Item {
        return generateOriginalArmor(depth);
    }
}
