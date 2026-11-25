import { Player } from "../src/entities/Player";
import { ConsumableSystem } from "../src/systems/ConsumableSystem";
import { createOriginalConsumable, originalConsumableKind } from "../src/data/OriginalConsumables";
import { ORIGINAL_OBJECT_KINDS } from "../src/data/OriginalObjectAllocation";
import { ORIGINAL_ENERGY_STEP_MS } from "../src/systems/OriginalEnergy";
import { statIndex } from "../src/systems/WarriorStartingAttributes";
import { ItemIdentification } from "../src/systems/ItemIdentification";

const unit = ORIGINAL_ENERGY_STEP_MS * 10;
const potion = (id: number) => createOriginalConsumable(originalConsumableKind(id)!)!;
const use = (p: Player, id: number, roll = 0) => new ConsumableSystem().useOriginal(potion(id), p, () => roll);

describe("M2.39.48b source-backed potions", () => {
    test.each([[264, 1, 25], [259, 1, 10], [261, 1, 30], [262, 1, 30],
        [226, 3, 0], [238, 5, 0], [227, 25, 300], [252, 25, 300],
        [222, 0, 2], [223, 0, 1], [224, 0, 1]])("kind %i preserves allocation depth and price", (id, depth, value) => {
        const source = ORIGINAL_OBJECT_KINDS.find(k => k.id === id)!;
        expect(source.tval).toBe(75);
        expect(source.allocations).toEqual([[depth, 1]]);
        expect(potion(id).value).toBe(value);
        expect(potion(id).originalKindId).toBe(id);
    });

    test("slow poison halves whole source status units, identifying only when poison ends", () => {
        const p = new Player(1, 1);
        p.poisonRemainingMs = 9 * unit;
        const first = use(p, 264);
        expect(first.consumed).toBe(true);
        expect(first.observed).toBe(false);
        expect(p.poisonRemainingMs).toBe(4 * unit);
        p.poisonRemainingMs = unit - 10;
        expect(use(p, 264).observed).toBe(true);
        expect(p.poisonRemainingMs).toBe(0);
        expect(use(p, 264).observed).toBe(false);
    });

    test("boldness removes fear, but does not grant immunity or heal other conditions", () => {
        const p = new Player(1, 1);
        p.fearRemainingMs = 5 * unit;
        p.confusionRemainingMs = 2 * unit;
        expect(use(p, 259).observed).toBe(true);
        expect(p.isAfraid).toBe(false);
        expect(p.confusionRemainingMs).toBe(2 * unit);
        expect(use(p, 259).observed).toBe(false);
        p.applyOriginalSpellStatus("SCARE", 2);
        expect(p.isAfraid).toBe(true);
    });

    test("heat and cold opposition are independent, extend without stacking, and expire", () => {
        const p = new Player(1, 1);
        expect(use(p, 261).observed).toBe(true);
        expect(p.fireOppositionRemainingMs).toBe(11 * unit);
        expect(use(p, 261, 0.9999).observed).toBe(false);
        expect(p.fireOppositionRemainingMs).toBe(31 * unit);
        expect(p.coldOppositionRemainingMs).toBe(0);
        expect(p.takeOriginalElementalDamage("FIRE", 9)).toBe(3);
        expect(p.takeOriginalElementalDamage("COLD", 3)).toBe(3);
        expect(use(p, 262, 0.9999).observed).toBe(true);
        expect(p.coldOppositionRemainingMs).toBe(20 * unit);
        expect(p.takeOriginalElementalDamage("COLD", 9)).toBe(3);
        p.updateMonsterStatuses(20 * unit);
        expect(p.coldOppositionRemainingMs).toBe(0);
        expect(p.fireOppositionRemainingMs).toBe(11 * unit);
        p.updateMonsterStatuses(11 * unit);
        expect(p.fireOppositionRemainingMs).toBe(0);
        expect(p.takeOriginalElementalDamage("FIRE", 3)).toBe(3);
    });

    test("temporary opposition combines with permanent resistance but does not overwrite it", () => {
        const p = new Player(1, 1);
        p.statusDefenses.fireResistance = true;
        use(p, 261);
        expect(p.takeOriginalElementalDamage("FIRE", 9)).toBe(1);
        p.statusDefenses.fireOpposition = true;
        expect(p.takeOriginalElementalDamage("FIRE", 9)).toBe(1);
        p.updateMonsterStatuses(11 * unit);
        expect(p.statusDefenses.fireResistance).toBe(true);
        expect(p.statusDefenses.fireOpposition).toBe(true);
        p.statusDefenses.fireOpposition = false;
        expect(p.takeOriginalElementalDamage("FIRE", 9)).toBe(3);
    });

    test("stat drain and restoration update combat indices and do not increase undamaged stats", () => {
        const p = new Player(1, 1);
        const str = p.currentStats.str, dex = p.currentStats.dex;
        expect(use(p, 226).observed).toBe(true);
        expect(p.currentStats.str).toBe(str - 5);
        expect(p.strengthIndex).toBe(statIndex(p.currentStats.str));
        expect(use(p, 238).observed).toBe(true);
        expect(p.currentStats.dex).toBe(dex - 1);
        expect(p.dexterityIndex).toBe(statIndex(dex - 1));
        expect(use(p, 227).observed).toBe(true);
        expect(use(p, 252).observed).toBe(true);
        expect(p.currentStats.str).toBe(str);
        expect(p.currentStats.dex).toBe(dex);
        expect(p.strengthIndex).toBe(statIndex(str));
        expect(p.dexterityIndex).toBe(statIndex(dex));
        expect(use(p, 227).observed).toBe(false);
        expect(use(p, 252).observed).toBe(false);
    });

    test("sustains make stat drain observable without changing stats; minimum stat cannot drain", () => {
        const p = new Player(1, 1);
        const before = p.currentStats.str;
        p.statusDefenses.strengthSustain = true;
        expect(use(p, 226).observed).toBe(true);
        expect(p.currentStats.str).toBe(before);
        p.currentStats.dex = 3;
        expect(use(p, 238).observed).toBe(false);
        expect(p.currentStats.dex).toBe(3);
    });

    test.each([[222], [223], [224]])("drink %i is consumed and observed without healing or buffs", id => {
        const p = new Player(1, 1);
        p.health = 5;
        expect(use(p, id)).toEqual({consumed: true, observed: true, message: "You feel less thirsty."});
        expect(p.health).toBe(5);
        expect(p.fireOppositionRemainingMs).toBe(0);
    });

    test("no-effect use keeps a kind tried, successful use identifies it for every copy", () => {
        const p = new Player(1, 1), knowledge = new ItemIdentification(() => 0.35);
        const boldness = potion(259);
        expect(use(p, 259).observed).toBe(false);
        knowledge.markTried(boldness);
        expect(knowledge.displayName(potion(259))).toContain("{tried}");
        p.fearRemainingMs = unit;
        expect(use(p, 259).observed).toBe(true);
        knowledge.identify(boldness);
        expect(knowledge.displayName(potion(259))).toBe("Potion of Boldness");
    });
});
