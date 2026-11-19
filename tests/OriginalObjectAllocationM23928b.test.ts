import { ORIGINAL_OBJECT_KINDS, selectOriginalObjectKind } from '../src/data/OriginalObjectAllocation';
import { ORIGINAL_ARMOR_KINDS, ORIGINAL_WEAPON_KINDS } from '../src/data/OriginalEquipment';
import { LootSystem } from '../src/systems/LootSystem';
import { GroundItemSystem } from '../src/systems/GroundItemSystem';
import { DungeonLevel } from '../src/dungeon/DungeonLevel';
import { TileType } from '../src/dungeon/Tile';
import { setOriginalMonsterMode } from '../src/data/OriginalMonsterMode';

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
    // Multiple sampled floor allocations are deliberately null for missing categories.
    const rng = seeded(513);
    let supported = 0, unsupported = 0;
    for (let i = 0; i < 500; i++) {
        const result = loot.generateOriginalAllocatedItem(3, rng);
        if (result) supported++;
        else unsupported++;
    }
    expect(supported).toBeGreaterThan(0);
    expect(unsupported).toBeGreaterThan(supported);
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

test('floor generation no longer turns every object attempt into equipment', () => {
    const previousRandom = Math.random;
    const rng = seeded(554433);
    Math.random = rng;
    setOriginalMonsterMode(true);
    try {
        const level = new DungeonLevel(40, 30, 3);
        for (let y = 1; y < 29; y++) for (let x = 1; x < 39; x++) {
            level.setTileType(x, y, TileType.Floor);
        }
        // Population includes corridor objects even with no rooms registered.
        let equipment = 0;
        let gold = 0;
        for (let n = 0; n < 80; n++) {
            const objects: any[] = [];
            const renderers = { add: (item: any) => objects.push(item), clear: () => undefined, setLevel: (_level: DungeonLevel) => undefined };
            const system = new GroundItemSystem(renderers as any);
            system.populateFloor(level, { x: 2, y: 2 } as any, []);
            equipment += objects.filter(o => o.loot.items.length > 0).length;
            gold += objects.filter(o => o.loot.gold > 0).length;
        }
        // Generic allocation mean is three non-room items; only a minority are gear.
        expect(equipment).toBeGreaterThan(5);
        expect(equipment).toBeLessThan(140);
        expect(gold).toBeGreaterThan(100);
    } finally {
        Math.random = previousRandom;
        setOriginalMonsterMode(false);
    }
});
