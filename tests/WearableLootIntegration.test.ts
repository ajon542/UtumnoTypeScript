import { WEARABLE_ARMOR_DEFINITIONS } from '../src/data/ArmorConfig';
import { ARMOR_SLOTS } from '../src/items/EquipmentSlot';
import { ItemType } from '../src/items/Item';
import { LootSystem } from '../src/systems/LootSystem';
import { TreasureChestSystem } from '../src/systems/TreasureChestSystem';
import { GroundItemSystem } from '../src/systems/GroundItemSystem';
import { MonsterType } from '../src/entities/Monster';
import { Player } from '../src/entities/Player';
import { Shop } from '../src/shops/Shop';
import { SHOP_DEFINITIONS, cloneItem } from '../src/shops/ShopConfig';

const definitions = WEARABLE_ARMOR_DEFINITIONS;

afterEach(() => jest.restoreAllMocks());

describe('Wearable armour catalogue and dungeon generation', () => {
    test('contains exactly five pieces for each of the five armour slots', () => {
        expect(definitions).toHaveLength(25);
        for (const slot of ARMOR_SLOTS) {
            expect(definitions.filter(d => d.slot === slot)).toHaveLength(5);
        }
        expect(new Set(definitions.map(d => d.name)).size).toBe(25);
    });

    test.each(definitions)('$name is obtainable at an eligible depth with its correct stats', definition => {
        const depth = definition.minDepth;
        const eligible = definitions.filter(d => depth >= d.minDepth && depth <= d.maxDepth);
        const index = eligible.findIndex(d => d.name === definition.name);
        expect(index).toBeGreaterThanOrEqual(0);
        // First RNG chooses armour, second chooses its index in the eligible pool.
        jest.spyOn(Math, 'random').mockReturnValueOnce(0.9)
            .mockReturnValueOnce((index + 0.25) / eligible.length);
        const item = new LootSystem().generateItem(depth);
        expect(item.name).toBe(definition.name);
        expect(item.type).toBe(ItemType.Armor);
        expect(item.equipmentSlot).toBe(definition.slot);
        expect(item.defense).toBe(definition.defense);
        expect(item.value).toBe(definition.basePrice);
    });

    test.each([1, 5, 10, 16, 30, 50, 100])('depth %i never generates ineligible armour', depth => {
        const eligible = definitions.filter(d => depth >= d.minDepth && depth <= d.maxDepth);
        expect(eligible.length).toBeGreaterThan(0);
        for (let index = 0; index < eligible.length; index++) {
            jest.spyOn(Math, 'random').mockReturnValueOnce(0.9)
                .mockReturnValueOnce((index + 0.25) / eligible.length);
            const item = new LootSystem().generateItem(depth);
            expect(eligible.map(d => d.name)).toContain(item.name);
        }
    });

    test('monster drop rolls can yield wearable armour', () => {
        // gold roll misses, equipment roll succeeds, item chooses armour, armour index zero
        jest.spyOn(Math, 'random').mockReturnValueOnce(0.99)
            .mockReturnValueOnce(0.0).mockReturnValueOnce(0.9).mockReturnValueOnce(0.0);
        const loot = new LootSystem().generateLoot(1, MonsterType.Rat);
        expect(loot.items).toHaveLength(1);
        expect(loot.items[0].type).toBe(ItemType.Armor);
        expect(ARMOR_SLOTS).toContain(loot.items[0].equipmentSlot);
    });
});

describe('Treasure chests and ground pickups', () => {
    test('opening a chest awards generated armour to the backpack', () => {
        const renderers = { remove: jest.fn(), clear: jest.fn(), add: jest.fn(), updateVisibility: jest.fn() };
        const chests = new TreasureChestSystem(renderers as any);
        const player = new Player(1, 1);
        const chest = { x: 1, y: 1 } as any;
        // gold amount, chest equipment chance, item category, armour index
        jest.spyOn(Math, 'random').mockReturnValueOnce(0)
            .mockReturnValueOnce(0).mockReturnValueOnce(0.9).mockReturnValueOnce(0);
        const result = chests.open(chest, player, 1);
        expect(result.items).toHaveLength(1);
        expect(result.items[0].type).toBe(ItemType.Armor);
        expect(player.inventory).toContain(result.items[0]);
        expect(renderers.remove).toHaveBeenCalledWith(chest);
    });

    test('picking up a monster loot bag preserves its wearable item and slot', () => {
        const renderers = { add: jest.fn(), remove: jest.fn(), clear: jest.fn() };
        const ground = new GroundItemSystem(renderers as any);
        const player = new Player(2, 3);
        const monster = { x: 2, y: 3, type: MonsterType.Rat } as any;
        jest.spyOn(Math, 'random').mockReturnValueOnce(0.99)
            .mockReturnValueOnce(0).mockReturnValueOnce(0.9).mockReturnValueOnce(0);
        ground.drop(monster, 1);
        const collected = ground.pickup(player, 1);
        expect(collected?.items).toHaveLength(1);
        const item = collected!.items[0];
        expect(player.inventory).toContain(item);
        expect(ARMOR_SLOTS).toContain(item.equipmentSlot);
        player.equipItem(item);
        expect(player.getEquippedArmor(item.equipmentSlot as any)).toBe(item);
        expect(ground.pickup(player, 1)).toBeNull();
    });
});

describe('Armoury purchases and resale', () => {
    test('every armoury item keeps its slot when cloned, bought, equipped and sold', () => {
        const armoury = SHOP_DEFINITIONS.find(s => s.name === 'Armoury')!;
        expect(armoury.inventory.length).toBeGreaterThan(0);
        for (const original of armoury.inventory) {
            const stock = cloneItem(original);
            expect(stock.equipmentSlot).toBe(original.equipmentSlot);
            const player = new Player(0, 0);
            player.addGold(100000);
            const shop = new Shop('Armoury', [ItemType.Armor], [stock]);
            expect(shop.buy(player, stock)).toBe(true);
            expect(player.inventory).toContain(stock);
            player.equipItem(stock);
            expect(player.getEquippedArmor(stock.equipmentSlot as any)).toBe(stock);
            expect(shop.sell(player, stock)).toBe(false);
            player.unequipItem(stock);
            expect(shop.sell(player, stock)).toBe(true);
            expect(shop.inventory).toContain(stock);
        }
    });
});
