import { ORIGINAL_DEVICE_KINDS } from '../src/data/OriginalDeviceData';
import { isOriginalDeviceUsable } from '../src/data/OriginalDeviceCapabilities';
import { ORIGINAL_OBJECT_KINDS, selectOriginalObjectKind } from '../src/data/OriginalObjectAllocation';
import { ORIGINAL_ARMOR_KINDS, ORIGINAL_WEAPON_KINDS } from '../src/data/OriginalEquipment';
import { ORIGINAL_CONSUMABLE_KINDS } from '../src/data/OriginalConsumables';
import { ORIGINAL_JEWELLERY_KINDS } from '../src/data/OriginalJewellery';
import { ORIGINAL_RANGED_KINDS } from '../src/data/OriginalRangedData';
import { ORIGINAL_LIGHT_KINDS, OIL_KIND_ID } from '../src/data/OriginalLight';
import { LootSystem } from '../src/systems/LootSystem';
import { GroundItemSystem } from '../src/systems/GroundItemSystem';
import { DungeonLevel } from '../src/dungeon/DungeonLevel';
import { TileType } from '../src/dungeon/Tile';

function seeded(seed: number): () => number {
    let state = seed >>> 0;
    return () => {
        state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
        return state / 0x100000000;
    };
}

test('object allocation retains non-equipment categories from original k_info', () => {
    expect(ORIGINAL_OBJECT_KINDS.length).toBeGreaterThan(300);
    expect(ORIGINAL_OBJECT_KINDS.some(k => k.tval === 75)).toBe(true); // potions
    expect(ORIGINAL_OBJECT_KINDS.some(k => k.tval === 70)).toBe(true); // scrolls
    expect(ORIGINAL_OBJECT_KINDS.some(k => k.tval === 80)).toBe(true); // food
    expect(ORIGINAL_OBJECT_KINDS.find(k => k.id === 43)?.allocations).toContainEqual([0, 1]);
});

test('object table never selects a kind beyond its allocation depth without a boost', () => {
    // A constant .5 avoids the 1-in-20 boost; source selection still includes depth 0.
    for (const depth of [1, 3, 5, 10]) {
        for (let n = 0; n < 100; n++) {
            const kind = selectOriginalObjectKind(depth, () => .5);
            expect(kind).not.toBeNull();
            expect(kind!.allocations.some(([locale]) => locale <= depth)).toBe(true);
        }
    }
});

test('source allocation samples include many non-equipment objects', () => {
    const rng = seeded(12345);
    const supported = new Set([...ORIGINAL_WEAPON_KINDS, ...ORIGINAL_ARMOR_KINDS].map(k => k.sourceId));
    let equipment = 0;
    let unsupported = 0;
    for (let i = 0; i < 4000; i++) {
        const kind = selectOriginalObjectKind(3, rng);
        expect(kind).not.toBeNull();
        if (supported.has(kind!.id)) equipment++;
        else unsupported++;
    }
    expect(equipment).toBeGreaterThan(0);
    expect(unsupported).toBeGreaterThan(equipment);
});

test('unsupported kinds are not replaced with manufactured weapons and armour', () => {
    const loot = new LootSystem();
    const supportedIds = new Set([
        ...ORIGINAL_WEAPON_KINDS.map(k => k.sourceId),
        ...ORIGINAL_ARMOR_KINDS.map(k => k.sourceId),
        ...ORIGINAL_CONSUMABLE_KINDS.map(k => k.id),
        ...ORIGINAL_JEWELLERY_KINDS.map(k => k.id),
        ...ORIGINAL_LIGHT_KINDS.map(k => k.id),
        ...ORIGINAL_RANGED_KINDS.map(k => k.id),
        ...ORIGINAL_DEVICE_KINDS.filter(k=>isOriginalDeviceUsable(k.id)).map(k=>k.id),
        OIL_KIND_ID
    ]);
    const rng = seeded(513);
    let supported = 0, unsupported = 0;
    for (let i = 0; i < 500; i++) {
        // Replay the same allocation RNG independently for the expected kind
        // and item generation, which may consume additional random numbers.
        const sampleSeed = Math.floor(rng() * 0x100000000);
        const kind = selectOriginalObjectKind(3, seeded(sampleSeed));
        expect(kind).not.toBeNull();
        // Force the preceding special-artifact check to miss. This test covers
        // ordinary allocation; special-artifact generation has its own tests.
        // The remaining RNG draws must match the independently selected kind.
        const allocationRng = seeded(sampleSeed);
        let specialCheck = true;
        const result = loot.generateOriginalAllocatedItem(3, () => {
            if (specialCheck) {
                specialCheck = false;
                return 0.5;
            }
            return allocationRng();
        });
        if (supportedIds.has(kind!.id)) {
            supported++;
            expect(result).not.toBeNull();
            expect(result!.originalKindId).toBe(kind!.id);
        } else {
            unsupported++;
            expect(result).toBeNull();
        }
    }
    expect(supported).toBeGreaterThan(0);
    expect(unsupported).toBeGreaterThan(0);
});

test('all supported allocated kinds retain their original source id', () => {
    const loot = new LootSystem();
    const rng = seeded(4141);
    for (let i = 0; i < 1000; i++) {
        const item = loot.generateOriginalAllocatedItem(5, rng);
        if (item) expect(item.originalKindId).toBeDefined();
    }
});

test('allocation selection is deterministic under an injected RNG', () => {
    const a = seeded(120);
    const b = seeded(120);
    for (let i = 0; i < 100; i++) {
        expect(selectOriginalObjectKind(5, a)?.id).toBe(selectOriginalObjectKind(5, b)?.id);
    }
});

