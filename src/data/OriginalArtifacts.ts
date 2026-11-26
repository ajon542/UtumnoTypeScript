import { originalRangedKind } from "./OriginalRangedData";
import { originalArtifactActivation } from "./OriginalArtifactActivations";
import { ORIGINAL_ARTIFACT_KINDS, type OriginalArtifactKind } from './OriginalArtifactCatalog';
import { ORIGINAL_WEAPON_KINDS, ORIGINAL_ARMOR_KINDS } from './OriginalEquipment';
import { Item, ItemType } from '../items/Item';
import { EquipmentSlot } from '../items/EquipmentSlot';
import { EQUIPMENT_FLAGS, EQUIPMENT_STATS, type EquipmentFlag, type EquipmentStat } from '../items/EquipmentProperties';

/** Only complete passive capabilities are enabled in this slice. */
export function unsupportedArtifactCapabilities(a: OriginalArtifactKind): string[] {
    const w=ORIGINAL_WEAPON_KINDS.find(k=>k.sourceId===a.kindId), armor=ORIGINAL_ARMOR_KINDS.find(k=>k.sourceId===a.kindId);
    const missing=a.flags.filter(f=>!['SHOW_MODS','HIDE_TYPE','IGNORE_ACID','IGNORE_ELEC','IGNORE_FIRE','IGNORE_COLD'].includes(f)&&
        !(f==='ACTIVATE'&&originalArtifactActivation(a.id))&&!EQUIPMENT_STATS.some(s=>s.toUpperCase()===f)&&(!EQUIPMENT_FLAGS.includes(f as EquipmentFlag)||['SUST_INT','SUST_WIS','SUST_CHR'].includes(f)));
    // Only Galadriel has a complete special-kind implementation in h3.
    const phial=a.id===1&&a.kindId===500;
    if(phial)return missing.filter(f=>f!=='INSTA_ART');
    if(a.id<16||a.flags.includes('INSTA_ART'))missing.push('special artifact');
    if(!w&&!armor&&!originalRangedKind(a.kindId??undefined)?.multiplier)missing.push('unsupported base kind');
    if(armor&&a.damage!==0&&!['Hands','Cloak'].includes(armor.slot))missing.push('non-weapon damage bonus');
    if(w&&(!a.dice[0]||!a.dice[1]))missing.push('invalid weapon dice');
    return missing;
}
export const isOriginalArtifactSupported=(a:OriginalArtifactKind)=>unsupportedArtifactCapabilities(a).length===0;
export function createOriginalArtifact(a:OriginalArtifactKind, known=false):Item {
    if(!isOriginalArtifactSupported(a))throw new Error('Unsupported original artifact.');
    const w=ORIGINAL_WEAPON_KINDS.find(k=>k.sourceId===a.kindId), armor=ORIGINAL_ARMOR_KINDS.find(k=>k.sourceId===a.kindId);
    const statBonuses:Partial<Record<EquipmentStat,number>>={};
    for(const s of EQUIPMENT_STATS)if(a.flags.includes(s.toUpperCase()))statBonuses[s]=a.pval;
    const flags=a.flags.filter((f):f is EquipmentFlag=>EQUIPMENT_FLAGS.includes(f as EquipmentFlag));
    if(a.id===1)return new Item("Phial",ItemType.Armor,{originalArtifact:true,originalArtifactId:1,originalKindId:500,equipmentSlot:EquipmentSlot.Light,baseValue:a.cost,originalMagicBaseValue:10000,equipmentKnown:known});
    const common={originalArtifact:true,originalArtifactId:a.id,originalKindId:a.kindId!,baseValue:a.cost,
        originalMagicBaseValue:w?.value??armor?.value??originalRangedKind(a.kindId??undefined)!.value,equipmentKnown:known,cursed:a.flags.includes('CURSED'),
        equipmentProperties:{flags,statBonuses},toHit:a.hit,defense:a.ac+a.toAC,originalBaseDefense:a.ac,
        originalBaseToHit:0,originalBaseToDamage:0};
    const ranged=originalRangedKind(a.kindId??undefined);
    if(ranged?.multiplier)return new Item(ranged.name,ItemType.Launcher,{...common,equipmentSlot:EquipmentSlot.Launcher,additionalDamage:a.damage});
    return w?new Item(w.name,ItemType.Weapon,{...common,damage:{count:a.dice[0],sides:a.dice[1],bonus:a.damage},attackIntervalMs:Math.max(350,500+Math.floor(a.weight/30))}):
        new Item(armor!.name,ItemType.Armor,{...common,equipmentSlot:EquipmentSlot[armor!.slot as keyof typeof EquipmentSlot],additionalDamage:a.damage});
}
/** Run-local cur_num. Unknown artifacts abandoned on a replaced level may
 * return; identified ones and those still carried remain reserved. */
export class OriginalArtifactRegistry {
    private readonly created=new Set<number>();
    public reset():void {this.created.clear();}
    public has(id:number):boolean {return this.created.has(id);}
    public reserve(id:number):void {if(this.has(id))throw new Error('Duplicate original artifact.');this.created.add(id);}
    public preserveAbandoned(item:Item):void {if(item.originalArtifactId!==undefined&&!item.equipmentKnown)this.created.delete(item.originalArtifactId);}
    /** object.cpp make_artifact_special: ordered special IDs; a failed rarity
     * roll aborts the special attempt (does not continue to the next ID).
     * The caller falls back to ordinary allocation for gated selections. */
    public rollSpecial(dungeonDepth:number,quality:'normal'|'good'|'great',rng:()=>number):Item|undefined {
        if(dungeonDepth<=0)return;
        if(Math.floor(rng()*(quality==='normal'?1000:10))!==0)return;
        for(const a of ORIGINAL_ARTIFACT_KINDS){
            if(a.id>=16||this.has(a.id))continue;
            if(a.depth>dungeonDepth&&Math.floor(rng()*((a.depth-dungeonDepth)*2))!==0)continue;
            if(Math.floor(rng()*a.rarity)!==0)return;
            if(!isOriginalArtifactSupported(a))return;
            const item=createOriginalArtifact(a);this.reserve(a.id);return item;
        }
    }
    /** object.cpp make_artifact: ordered matching kinds, out-of-depth and rarity
     * rolls before numeric enchantment. A selected gated definition falls back
     * to ordinary magic without retrying another artifact. */
    public roll(kindId:number,dungeonDepth:number,power:number,forcedGreat:boolean,rng:()=>number):Item|undefined {
        if(dungeonDepth<=0)return;
        const rolls=forcedGreat?4:power>=2?1:0;
        for(let i=0;i<rolls;i++)for(const a of ORIGINAL_ARTIFACT_KINDS){
            if(a.id<16||a.flags.includes('INSTA_ART')||a.kindId!==kindId||this.has(a.id))continue;
            if(a.depth>dungeonDepth&&Math.floor(rng()*((a.depth-dungeonDepth)*2))!==0)continue;
            if(Math.floor(rng()*a.rarity)!==0)continue;
            if(!isOriginalArtifactSupported(a))return;
            const item=createOriginalArtifact(a);this.reserve(a.id);return item;
        }
    }
}
