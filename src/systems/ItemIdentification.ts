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
        let potionIndex = 0, scrollIndex = 0;
        for (const kind of ORIGINAL_CONSUMABLE_KINDS) {
            this.appearances.set(kind.id, kind.category === "potion"
                ? `${potions[potionIndex++]} Potion`
                : `Scroll titled "${scrolls[scrollIndex++]}"`);
        }
    }

    public isMystery(item: Item): boolean {
        return item.type === ItemType.Consumable && originalConsumableKind(item.originalKindId) !== undefined;
    }
    public isKnown(item: Item): boolean {
        return item.type !== ItemType.Consumable ? item.equipmentKnown : !this.isMystery(item) || this.known.has(item.originalKindId!);
    }
    public wasTried(item: Item): boolean {
        return this.isMystery(item) && this.tried.has(item.originalKindId!);
    }
    public displayName(item: Item): string {
        if (item.type !== ItemType.Consumable) return item.equipmentLabel;
        if (this.isKnown(item)) return item.name;
        return `${this.appearances.get(item.originalKindId!) ?? "Unknown Consumable"}${this.wasTried(item) ? " {tried}" : ""}`;
    }
    public detail(item: Item): string {
        if (item.type !== ItemType.Consumable && !item.equipmentKnown) return "Unknown enchantments. Identify this item to reveal them.";
        if (!this.isKnown(item)) return this.wasTried(item)
            ? "You have tried this kind, but its effects remain unknown."
            : "Its effects are unknown. Use it at your own risk, or identify it.";
        return "";
    }
    /** Use with an observable effect, or read an Identify scroll. */
    public identify(item: Item): boolean {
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
        if (this.isMystery(item) && !this.isKnown(item)) this.tried.add(item.originalKindId!);
    }
    /** Debug-only callers may clear discoveries without rerolling the appearances.
     * All item instances share this knowledge, so no inventory mutation is needed. */
    public resetKnowledge(): void {
        this.known.clear();
        this.tried.clear();
    }
    /** Warrior heavy sensing, adapted from player.cpp SenseInventory. Called once per world turn. */
    public senseEquipment(pack: readonly Item[], worn: readonly Item[], level:number, confused:boolean, rng:()=>number=Math.random): Item[] {
        const eligible=(item:Item)=>item.type!==ItemType.Consumable&&!item.equipmentKnown&&!item.equipmentSensed;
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
