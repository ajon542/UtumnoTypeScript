import { setOriginalMonsterMode } from '../src/data/OriginalMonsterMode';
import { ORIGINAL_ARMOR_KINDS, ORIGINAL_WEAPON_KINDS } from '../src/data/OriginalEquipment';
import { TownShopType } from '../src/dungeon/TownGenerator';
import { Item, ItemType, ConsumableEffect } from '../src/items/Item';
import { generateShopInventory, SHOP_DEFINITIONS } from '../src/shops/ShopConfig';
import { shopListings } from '../src/shops/ShopListings';

const inventory = (type: TownShopType) =>
    generateShopInventory(SHOP_DEFINITIONS.find(d => d.type === type)!);

afterEach(() => setOriginalMonsterMode(false));

describe('M2.39.38 original-mode shop stock', () => {
    beforeEach(() => setOriginalMonsterMode(true));

    test('weaponsmith supplies distinct, source-faithful starter weapons', () => {
        for (let n = 0; n < 100; n++) {
            const stock = inventory(TownShopType.Weaponsmith);
            expect(stock).toHaveLength(5);
            expect(new Set(stock.map(i => i.originalKindId)).size).toBe(5);
            expect(stock[0].originalKindId).toBe(43);
            for (const item of stock) {
                const kind = ORIGINAL_WEAPON_KINDS.find(k => k.sourceId === item.originalKindId)!;
                expect(item.damage).toEqual({ count: kind.dice[0], sides: kind.dice[1], bonus: kind.toDamage });
                expect(item.toHit).toBe(kind.toHit);
                expect(item.value).toBe(kind.value);
            }
        }
    });

    test('armoury offers coverage across original supported slots and accurate metadata', () => {
        for (let n = 0; n < 100; n++) {
            const stock = inventory(TownShopType.Armoury);
            expect(stock).toHaveLength(5);
            expect(new Set(stock.map(i => i.originalKindId)).size).toBe(5);
            expect(new Set(stock.map(i => i.equipmentSlot)).size).toBeGreaterThanOrEqual(4);
            for (const item of stock) {
                const kind = ORIGINAL_ARMOR_KINDS.find(k => k.sourceId === item.originalKindId)!;
                expect(item.defense).toBe(kind.armor);
                expect(item.toHit).toBe(kind.toHit);
                expect(item.value).toBe(kind.value);
            }
        }
    });

    test('general store stocks starter equipment and consumables', () => {
        const stock = inventory(TownShopType.GeneralStore);
        expect(stock).toHaveLength(5);
        expect(stock.filter(i => i.type === ItemType.Consumable).map(i => i.effect)).toEqual([
            ConsumableEffect.Heal, ConsumableEffect.TownPortal
        ]);
        expect(stock.filter(i => i.type === ItemType.Armor)).toHaveLength(2);
        expect(stock.filter(i => i.type === ItemType.Weapon)).toHaveLength(1);
    });

    test('listing groups only equivalent combat merchandise', () => {
        const make = (toHit: number, id: number) => new Item('Same label', ItemType.Weapon, {
            damage: { count: 1, sides: 4, bonus: 0 }, baseValue: 10, toHit, originalKindId: id
        });
        expect(shopListings([make(0, 43), make(1, 43), make(0, 44), make(0, 43)])
            .map(entry => entry.quantity)).toEqual([2, 1, 1]);
    });
});
