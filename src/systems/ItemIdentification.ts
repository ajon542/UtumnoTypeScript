import { ORIGINAL_DEVICE_KINDS, ORIGINAL_DEVICE_METALS, ORIGINAL_DEVICE_WOODS } from "../data/OriginalDeviceData";
import { ORIGINAL_JEWELLERY_KINDS } from "../data/OriginalJewellery";
import { isJewellerySlot } from "../items/EquipmentSlot";
import { Item, ItemType } from "../items/Item";
import { ORIGINAL_CONSUMABLE_KINDS, originalConsumableKind } from "../data/OriginalConsumables";

const POTION_COLORS = [
    "Cloudy Purple", "Smoky", "Bright Green", "Bubbling Blue", "Milky White", "Swirling Pink",
    "Murky Brown", "Shimmering Gold", "Oily Black", "Pale Yellow", "Speckled Red",
    "Violet", "Silvery", "Amber", "Crimson", "Iridescent", "Clear",
    "Light Brown", "Icky Green", "Azure", "Blue", "Blue Speckled", "Black", "Brown",
    "Brown Speckled", "Bubbling", "Chartreuse", "Cloudy", "Copper Speckled", "Cyan",
    "Dark Blue", "Dark Green", "Dark Red", "Gold Speckled", "Green", "Green Speckled",
    "Grey", "Grey Speckled", "Hazy", "Indigo", "Light Blue", "Light Green", "Magenta",
    "Metallic Blue", "Metallic Red", "Metallic Green", "Metallic Purple", "Misty", "Orange",
    "Orange Speckled", "Pink", "Pink Speckled", "Puce", "Purple", "Purple Speckled"
];
const SCROLL_TITLES = [
    "EPLURIBUS", "ASHKNAZ", "MELENKURION", "TIRINDE", "VEK TAHA", "NEBULON",
    "KHAN BERIL", "SARNATH", "DORIATH", "TUMMIR", "KRYPTOS", "VOR UNDA",
    "AZUR NETH", "ULMOR", "THAL ENIR", "KAR VESH", "BARA TUL", "ORINDA",
    "ZEH MUR", "GARATH", "VEN ORU", "NIM TAL", "FAR ESH", "TOR IKH",
    "SEL MAR", "HUR KAN", "BEL ONIR", "RATH UR", "KEL VOR", "DUNATH",
    "ESH TIR", "MON KAL", "ZAN UTH", "NARIL", "GOL NEM", "URD TAL",
    "TAR VEL", "SIR ON", "MAR KETH", "VAL NOR", "ETH DUN", "YAR THUL"
];

function shuffle<T>(items: readonly T[], rng: () => number): T[] {
    const result = [...items];
    for (let i = result.length - 1; i > 0; i--) {
        const j = Math.max(0, Math.min(i, Math.floor(rng() * (i + 1))));
        [result[i], result[j]] = [result[j], result[i]];
    }
    return result;
}

/** Character-run knowledge, keyed by *kind*, not by stack or specific item.
 * Appearances are shuffled once per run and are stable across floor changes. */
export class ItemIdentification {
    private readonly appearances = new Map<number, string>();
    private readonly known = new Set<number>();
    private readonly tried = new Set<number>();

    constructor(rng: () => number = Math.random) {
        const potions = shuffle(POTION_COLORS, rng);
        const scrolls = shuffle(SCROLL_TITLES, rng);
        // Derive a separate flavour stream from the existing randomized potion
        // permutation; preserve the game's existing random draw sequence.
        let seed = 2166136261;
        for(const ch of potions.join("|")) seed = Math.imul(seed ^ ch.charCodeAt(0),16777619)>>>0;
        const flavourRandom=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
        const rings=shuffle(["Alexandrite","Amethyst","Aquamarine","Azurite","Beryl","Bloodstone","Calcite","Carnelian","Corundum","Diamond","Emerald","Fluorite","Garnet","Granite","Jade","Jasper","Lapis Lazuli","Malachite","Marble","Moonstone","Onyx","Opal","Pearl","Quartz","Quartzite","Rhodonite","Ruby","Sapphire","Tiger Eye","Topaz","Turquoise","Zircon","Platinum","Bronze","Gold","Obsidian","Silver","Tortoise Shell","Mithril","Jet","Engagement","Adamantite"],flavourRandom);
        const amulets=shuffle(["Amber","Driftwood","Coral","Agate","Ivory","Obsidian","Bone","Brass","Bronze","Pewter","Tortoise Shell","Golden","Azure","Crystal","Silver","Copper"],flavourRandom);
        let ri=0,ai=0;
        for(const k of ORIGINAL_JEWELLERY_KINDS) this.appearances.set(k.id,k.slot==="amulet"?`${amulets[ai++]} Amulet`:`${rings[ri++]} Ring`);
        const deviceFlavours={wand:shuffle(ORIGINAL_DEVICE_METALS,flavourRandom),staff:shuffle(ORIGINAL_DEVICE_WOODS,flavourRandom),rod:shuffle(ORIGINAL_DEVICE_METALS,flavourRandom)};
        for(const k of ORIGINAL_DEVICE_KINDS){const f=deviceFlavours[k.category][k.subtype];this.appearances.set(k.id,`${f[0].toUpperCase()+f.slice(1)} ${k.category[0].toUpperCase()+k.category.slice(1)}`);}
        let potionIndex = 0, scrollIndex = 0;
        for (const kind of ORIGINAL_CONSUMABLE_KINDS) {
            this.appearances.set(kind.id, kind.category === "potion"
                ? `${potions[potionIndex++]} Potion`
                : `Scroll titled "${scrolls[scrollIndex++]}"`);
        }
    }

    public isMystery(item: Item): boolean {
        return item.type===ItemType.Device || (item.type === ItemType.Consumable && originalConsumableKind(item.originalKindId) !== undefined);
    }
    public isKnown(item: Item): boolean {
        return item.type !== ItemType.Consumable ? item.equipmentKnown : !this.isMystery(item) || this.known.has(item.originalKindId!);
    }
    public isDeviceAware(item:Item):boolean {return item.type===ItemType.Device&&(item.equipmentKnown||this.known.has(item.originalKindId!));}
    public discoverDevice(item:Item):boolean {
        if(item.type!==ItemType.Device||this.isDeviceAware(item))return false;
        this.known.add(item.originalKindId!);this.tried.delete(item.originalKindId!);return true;
    }
    public wasTried(item: Item): boolean {
        return this.isMystery(item) && this.tried.has(item.originalKindId!);
    }
    public displayName(item: Item): string {
        if(item.type===ItemType.Device)return this.isDeviceAware(item)?item.name:`${this.appearances.get(item.originalKindId!) ?? "Unknown device"}${this.wasTried(item)?" {tried}":""}`;
        if (item.type !== ItemType.Consumable) {
            if(isJewellerySlot(item.equipmentSlot)&&!item.equipmentKnown) return (this.appearances.get(item.originalKindId!)??item.equipmentLabel.split(" {")[0])+(item.equipmentSensed?` {${item.equipmentFeeling}}`:" {?}");
            return item.equipmentLabel;
        }
        if (this.isKnown(item)) return item.name;
        return `${this.appearances.get(item.originalKindId!) ?? "Unknown Consumable"}${this.wasTried(item) ? " {tried}" : ""}`;
    }
    public detail(item: Item): string {
        if(item.type===ItemType.Device)return this.isDeviceAware(item)?(item.equipmentKnown?"":"Charges unknown."):"Its function is unknown.";
        if (item.type !== ItemType.Consumable && !item.equipmentKnown) return "Unknown enchantments. Identify this item to reveal them.";
        if (!this.isKnown(item)) return this.wasTried(item)
            ? "You have tried this kind, but its effects remain unknown."
            : "Its effects are unknown. Use it at your own risk, or identify it.";
        return "";
    }
    /** Use with an observable effect, or read an Identify scroll. */
    public identify(item: Item): boolean {
        if(item.type===ItemType.Device){const changed=!item.equipmentKnown;this.known.add(item.originalKindId!);this.tried.delete(item.originalKindId!);item.equipmentKnown=true;return changed;}
        if (item.type !== ItemType.Consumable) { const changed = !item.equipmentKnown; item.equipmentKnown = true; return changed; }
        if (!this.isMystery(item)) return false;
        const id = item.originalKindId!;
        if (this.known.has(id)) return false;
        this.known.add(id);
        this.tried.delete(id);
        return true;
    }
    /** A use without observable effects is remembered without revealing the name. */
    public markTried(item: Item): void {
        if (this.isMystery(item) && !(item.type===ItemType.Device?this.isDeviceAware(item):this.isKnown(item))) this.tried.add(item.originalKindId!);
    }
    /** Debug-only callers may clear discoveries without rerolling the appearances.
     * All item instances share this knowledge, so no inventory mutation is needed. */
    public resetKnowledge(): void {
        this.known.clear();
        this.tried.clear();
    }
    /** Warrior heavy sensing, adapted from player.cpp SenseInventory. Called once per world turn. */
    public senseEquipment(pack: readonly Item[], worn: readonly Item[], level:number, confused:boolean, rng:()=>number=Math.random): Item[] {
        const eligible=(item:Item)=>item.type!==ItemType.Device&&item.type!==ItemType.Consumable&&!isJewellerySlot(item.equipmentSlot)&&!item.equipmentKnown&&!item.equipmentSensed;
        if(confused || ![...pack,...worn].some(eligible)) return [];
        if(rng()>=1/Math.max(1,Math.floor(9000/(level*level+40)))) return [];
        const sensed:Item[]=[];
        for(const item of [...pack,...worn]) {
            if(!eligible(item) || (pack.includes(item)&&rng()<0.8)) continue;
            item.equipmentSensed=true; sensed.push(item);
        }
        return sensed;
    }
    public hasUnknown(items: readonly Item[], except?: Item): boolean {
        return items.some(item => item !== except && !this.isKnown(item));
    }
}
