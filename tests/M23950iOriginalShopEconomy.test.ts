import { TownShopType } from "../src/dungeon/TownGenerator";
import { Player } from "../src/entities/Player";
import { ItemType } from "../src/items/Item";
import { createOriginalConsumable, originalConsumableKind } from "../src/data/OriginalConsumables";
import { Shop } from "../src/shops/Shop";
import { createShopKind, generateShopInventory, maintainShopInventory, SHOP_DEFINITIONS } from "../src/shops/ShopConfig";
import { ORIGINAL_SHOP_OWNERS, originalShopPrice } from "../src/shops/OriginalShopRules";
import { originalKnownTradeValue } from "../src/shops/ShopTradePricing";
import { ItemIdentification } from "../src/systems/ItemIdentification";
import { createSeededRandom } from "../src/systems/SeededLevelGeneration";

const owner=ORIGINAL_SHOP_OWNERS[TownShopType.Weaponsmith][0];
const item=(id:number)=>createOriginalConsumable(originalConsumableKind(id)!)!;

test("source owner and charisma factors round prices and cap offers",()=>{
    expect(originalShopPrice(100,owner,10,false)).toBe(137);
    expect(originalShopPrice(100,owner,10,true)).toBe(63);
    expect(originalShopPrice(100,owner,18,false)).toBe(125);
    expect(originalShopPrice(100,owner,18,true)).toBe(75);
    expect(originalShopPrice(0,owner,10,true)).toBe(0);
    expect(originalShopPrice(10000,ORIGINAL_SHOP_OWNERS[TownShopType.GeneralStore][0],10,true)).toBe(200);
    expect(originalKnownTradeValue(createShopKind(109,()=>0.99,true)!)).toBe(550);
});
test("original shop quotes and gold deltas agree; buying back is not profitable",()=>{
    const stock=createShopKind(43,()=>0.99,true)!;
    const p=new Player(0,0);p.addGold(100);
    const shop=new Shop("Weaponsmith",[ItemType.Weapon],[stock],{type:TownShopType.Weaponsmith,owner});
    const price=shop.buyPrice(stock), offer=shop.sellPrice(stock);
    expect(shop.buy(p,stock)).toBe(true);
    expect(p.gold).toBe(100-price);
    expect(shop.sell(p,stock)).toBe(true);
    expect(p.gold).toBe(100-price+offer);
    expect(p.gold).toBeLessThanOrEqual(100);
});
test("unknown sale values do not reveal hidden effect; purchased poison is discarded",()=>{
    const p=new Player(0,0), k=new ItemIdentification(()=>0.5);
    const shop=new Shop("Alchemist",[ItemType.Consumable],[],{type:TownShopType.Alchemist,owner:ORIGINAL_SHOP_OWNERS[TownShopType.Alchemist][0]});
    const poison=item(248);poison.quantity=2;p.addItem(poison);
    const offer=shop.sellPrice(poison,k);
    expect(offer).toBe(shop.sellPrice(item(242),k));
    expect(shop.sell(p,poison,k)).toBe(true);
    expect(p.gold).toBe(offer);
    expect(poison.quantity).toBe(1);
    expect(k.isKnown(poison)).toBe(true);
    expect(shop.inventory).toHaveLength(0);
    expect(shop.sell(p,poison,k)).toBe(false);
});
test("daily maintenance keeps some existing stock and restores essential supplies",()=>{
    const rng=createSeededRandom(12345);
    for(const d of SHOP_DEFINITIONS){
        const stock=generateShopInventory(d,rng);const previous=stock.slice();
        maintainShopInventory(d,stock,rng);
        expect(stock.some(i=>previous.includes(i))).toBe(true);
        for(const id of d.stapleIds)expect(stock.some(i=>i.originalKindId===id)).toBe(true);
        expect(stock.every(i=>!i.originalArtifact)).toBe(true);
    }
});
