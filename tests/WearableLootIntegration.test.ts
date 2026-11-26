import { WEARABLE_ARMOR_DEFINITIONS } from '../src/data/ArmorConfig';
import { ARMOR_SLOTS } from '../src/items/EquipmentSlot';
import { ItemType } from '../src/items/Item';
import { LootSystem } from '../src/systems/LootSystem';
import { TreasureChestSystem } from '../src/systems/TreasureChestSystem';
import { GroundItemSystem } from '../src/systems/GroundItemSystem';
import { MonsterType } from '../src/entities/Monster';
import { Player } from '../src/entities/Player';
import { Shop } from '../src/shops/Shop';
import { SHOP_DEFINITIONS, cloneItem, generateShopInventory } from '../src/shops/ShopConfig';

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

});

describe('Armoury purchases and resale', () => {
    test('every armoury item keeps its slot when cloned, bought, equipped and sold', () => {
        const armoury = SHOP_DEFINITIONS.find(s => s.name === 'Armoury')!;
        const stockItems=generateShopInventory(armoury,()=>0.99);
        expect(stockItems.length).toBeGreaterThan(0);
        for (const original of stockItems) {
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
