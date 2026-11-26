import { ORIGINAL_ARMOR_KINDS, ORIGINAL_WEAPON_KINDS } from '../src/data/OriginalEquipment';
import { originalRangedKind } from '../src/data/OriginalRangedData';
import { TownShopType } from '../src/dungeon/TownGenerator';
import { Item, ItemType } from '../src/items/Item';
import { generateShopInventory, SHOP_DEFINITIONS } from '../src/shops/ShopConfig';
import { ORIGINAL_SHOP_TICKETS, STORE_MAX_KEEP } from '../src/shops/OriginalShopRules';
import { shopListings } from '../src/shops/ShopListings';
import { originalKnownTradeValue } from '../src/shops/ShopTradePricing';

describe('M2.39.50i original-mode shop stock', () => {
    test('source tickets and known, positive-value equipment replace manufactured starter stock', () => {
        for (const type of [TownShopType.Weaponsmith,TownShopType.Armoury]) {
            const definition=SHOP_DEFINITIONS.find(d=>d.type===type)!;
            for(let n=0;n<12;n++){
                const stock=generateShopInventory(definition);
                expect(shopListings(stock,true).length).toBeLessThanOrEqual(STORE_MAX_KEEP);
                for(const item of stock){
                    expect(ORIGINAL_SHOP_TICKETS[type]).toContain(item.originalKindId);
                    expect(item.equipmentKnown).toBe(true);
                    expect(originalKnownTradeValue(item)).toBeGreaterThan(0);
                    expect(item.originalArtifact).toBe(false);
                    if(type===TownShopType.Weaponsmith){
                        const ranged=originalRangedKind(item.originalKindId);
                        if(ranged){
                            expect(item.weight).toBe(ranged.weight);
                            expect(item.type).toBe(ranged.dice ? ItemType.Ammunition : ItemType.Launcher);
                            if(ranged.dice) expect([item.damage!.count,item.damage!.sides]).toEqual(ranged.dice);
                            else expect(item.damage).toBeUndefined();
                        }else{
                            const kind=ORIGINAL_WEAPON_KINDS.find(k=>k.sourceId===item.originalKindId)!;
                            expect([item.damage!.count,item.damage!.sides]).toEqual(kind.dice);
                        }
                    }else{
                        const kind=ORIGINAL_ARMOR_KINDS.find(k=>k.sourceId===item.originalKindId)!;
                        expect(item.originalBaseDefense).toBe(kind.baseAC);
                    }
                }
                for(const id of definition.stapleIds)expect(stock.some(i=>i.originalKindId===id)).toBe(true);
            }
        }
    });
    test('general store supplies food and fuel; alchemist supplies healing and recall',()=>{
        for(const type of [TownShopType.GeneralStore,TownShopType.Alchemist]){
            const definition=SHOP_DEFINITIONS.find(d=>d.type===type)!;
            const stock=generateShopInventory(definition);
            for(const id of definition.stapleIds)expect(stock.some(i=>i.originalKindId===id)).toBe(true);
            expect(stock.every(i=>ORIGINAL_SHOP_TICKETS[type].includes(i.originalKindId!))).toBe(true);
        }
    });
    test('listing groups only equivalent combat merchandise', () => {
        const make = (toHit: number, id: number) => new Item('Same label', ItemType.Weapon, {
            damage: { count: 1, sides: 4, bonus: 0 }, baseValue: 10, toHit, originalKindId: id
        });
        expect(shopListings([make(0, 43), make(1, 43), make(0, 44), make(0, 43)])
            .map(entry => entry.quantity)).toEqual([2, 1, 1]);
    });
});
