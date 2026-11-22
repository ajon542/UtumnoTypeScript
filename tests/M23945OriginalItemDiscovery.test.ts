import { setOriginalMonsterMode } from "../src/data/OriginalMonsterMode";
import { ORIGINAL_CONSUMABLE_KINDS, createOriginalConsumable, originalConsumableKind } from "../src/data/OriginalConsumables";
import { ORIGINAL_OBJECT_KINDS } from "../src/data/OriginalObjectAllocation";
import { ItemIdentification } from "../src/systems/ItemIdentification";
import { ConsumableSystem } from "../src/systems/ConsumableSystem";
import { LootSystem } from "../src/systems/LootSystem";
import { ItemType } from "../src/items/Item";
import { Player } from "../src/entities/Player";
import { PlayerActionClock } from "../src/systems/PlayerActionClock";

describe("M2.39.45 original unidentified potions and scrolls", () => {
    beforeEach(() => setOriginalMonsterMode(true));
    afterEach(() => setOriginalMonsterMode(false));
    const item = (id: number) => createOriginalConsumable(originalConsumableKind(id)!)!;

    test("all implemented kinds refer to authentic original source kinds and values", () => {
        expect(ORIGINAL_CONSUMABLE_KINDS).toHaveLength(16);
        for (const kind of ORIGINAL_CONSUMABLE_KINDS) {
            const source = ORIGINAL_OBJECT_KINDS.find(entry => entry.id === kind.id)!;
            expect(source).toBeDefined();
            expect(source.tval).toBe(kind.category === "potion" ? 75 : 70);
            const generated = createOriginalConsumable(source)!;
            expect(generated.type).toBe(ItemType.Consumable);
            expect(generated.originalKindId).toBe(source.id);
            expect(generated.value).toBe(kind.value);
        }
    });

    test("one run keeps stable, unique random appearances for each kind", () => {
        const knowledge = new ItemIdentification(() => 0.35);
        const names = ORIGINAL_CONSUMABLE_KINDS.map(kind => knowledge.displayName(item(kind.id)));
        expect(new Set(names).size).toBe(names.length);
        expect(knowledge.displayName(item(237))).toBe(knowledge.displayName(item(237)));
        expect(names.some(name => name.includes("Cure"))).toBe(false);
        expect(names.some(name => name.includes("Identify"))).toBe(false);
        expect(new ItemIdentification(() => 0.99).displayName(item(237))).not.toBe(names[0]);
    });

    test("trying an unobservable potion doesn't identify it, but remembers tried", () => {
        const knowledge = new ItemIdentification(() => 0.3);
        const potion = item(237);
        const player = new Player(1,1);
        const result = new ConsumableSystem().useOriginal(potion, player, () => 0);
        expect(result.consumed).toBe(true);
        expect(result.observed).toBe(false);
        knowledge.markTried(potion);
        expect(knowledge.wasTried(item(237))).toBe(true);
        expect(knowledge.isKnown(potion)).toBe(false);
        expect(knowledge.displayName(potion)).toContain("{tried}");
        knowledge.identify(item(237));
        expect(knowledge.displayName(potion)).toBe("Potion of Cure Light Wounds");
        expect(knowledge.wasTried(potion)).toBe(false);
    });

    test("curative effects use source healing dice and clear appropriate ailments", () => {
        const player = new Player(1,1);
        player.health = 1;
        player.blindnessRemainingMs = 100;
        player.confusionRemainingMs = 100;
        player.poisonRemainingMs = 100;
        player.cutSeverity = 100;
        const result = new ConsumableSystem().useOriginal(item(241), player, () => 0);
        expect(result.consumed && result.observed).toBe(true);
        expect(player.health).toBe(7); // six 1s from 6d8
        expect(player.blindnessRemainingMs).toBe(0);
        expect(player.confusionRemainingMs).toBe(0);
        expect(player.poisonRemainingMs).toBe(0);
        expect(player.cutSeverity).toBe(0);
    });

    test("harmful items apply actual statuses, not harmless placeholder messages", () => {
        const player = new Player(1,1);
        const consumables = new ConsumableSystem();
        expect(consumables.useOriginal(item(248), player, () => 0).observed).toBe(true);
        expect(player.poisonRemainingMs).toBeGreaterThan(0);
        expect(consumables.useOriginal(item(265), player, () => 0).observed).toBe(true);
        expect(player.poisonRemainingMs).toBe(0);
        consumables.useOriginal(item(249), player, () => 0);
        expect(player.isHasted).toBe(true);
        consumables.useOriginal(item(250), player, () => 0);
        expect(player.isSlowed).toBe(true);
    });

    test("identification chooses a target, cancellation does not consume or spend", () => {
        const player = new Player(1,1);
        const scroll = item(176);
        const unknown = item(248);
        player.addItem(scroll);
        player.addItem(unknown);
        const knowledge = new ItemIdentification();
        const clock = new PlayerActionClock();
        const request = new ConsumableSystem().useOriginal(scroll, player);
        expect(request.worldAction).toBe("identify");
        expect(request.consumed).toBe(false);
        expect(knowledge.hasUnknown(player.inventory, scroll)).toBe(true);
        expect(clock.waitMs).toBe(0); // Cancel: no change
        // Target selection: the same operations performed by Game.
        expect(clock.tryMove()).toBe(true);
        knowledge.identify(scroll);
        knowledge.identify(unknown);
        expect(player.removeItem(scroll)).toBe(true);
        expect(knowledge.displayName(unknown)).toBe("Potion of Poison");
        expect(clock.waitMs).toBeGreaterThan(0);
        expect(player.inventory.includes(unknown)).toBe(true);
    });

    test("source allocation can produce the new consumables without rerolling others", () => {
        const generator = new LootSystem();
        // Fixed RNG stream samples a varied subset of the source allocation table.
        let seed = 23817;
        const rng = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
        let newKinds = 0, missingKinds = 0;
        for (let i = 0; i < 2500; i++) {
            const loot = generator.generateOriginalAllocatedItem(5, rng);
            if (loot?.type === ItemType.Consumable && loot.originalKindId !== undefined) newKinds++;
            if (!loot) missingKinds++;
        }
        expect(newKinds).toBeGreaterThan(0);
        expect(missingKinds).toBeGreaterThan(0); // Unsupported original kinds still consume their roll
    });
});
