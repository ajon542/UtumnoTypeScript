import { isOriginalDeviceUsable } from "../data/OriginalDeviceCapabilities";
import { createOriginalDevice } from "../data/OriginalDevices";
import { originalRangedKind, createMysteryOriginalRanged } from "../data/OriginalRangedKinds";
import { createOriginalLight } from "../data/OriginalLight";
import { createOriginalConsumable, originalConsumableKind } from "../data/OriginalConsumables";
import { ORIGINAL_WEAPON_KINDS, ORIGINAL_ARMOR_KINDS, createMysteryOriginalWeapon, createMysteryOriginalArmor } from "../data/OriginalEquipment";
import { cloneStockItem } from "../items/ItemFactory";
import { Item, ItemType } from "../items/Item";
import { Shop } from "./Shop";
import { TownShopType } from "../dungeon/TownGenerator";
import { shopListings, sameShopListingItem } from "./ShopListings";
import { ORIGINAL_SHOP_OWNERS, ORIGINAL_SHOP_TICKETS, STORE_MIN_KEEP, STORE_MAX_KEEP, STORE_TURNOVER } from "./OriginalShopRules";
import { originalKnownTradeValue } from "./ShopTradePricing";

export interface ShopDefinition {
    type: TownShopType;
    name: string;
    acceptedTypes: ItemType[];
    stapleIds: readonly number[];
}
// Minimum essential supplies in the compressed four-shop town; explicit adaptation.
export const SHOP_DEFINITIONS: ShopDefinition[] = [
    {type:TownShopType.Weaponsmith,name:"Weaponsmith",acceptedTypes:[ItemType.Weapon,ItemType.Launcher,ItemType.Ammunition],stapleIds:[43,44]},
    {type:TownShopType.Armoury,name:"Armoury",acceptedTypes:[ItemType.Armor],stapleIds:[91,94,101,125,128]},
    {type:TownShopType.GeneralStore,name:"General Store",acceptedTypes:[ItemType.Armor,ItemType.Consumable],stapleIds:[21,123,346,347,348,224]},
    {type:TownShopType.Alchemist,name:"Alchemist",acceptedTypes:[ItemType.Consumable,ItemType.Armor,ItemType.Device],stapleIds:[237,240,176,185,181,220]},
];
export const cloneItem = cloneStockItem;
const int = (rng:()=>number,n:number) => Math.min(n-1,Math.floor(rng()*n));
const dice = (rng:()=>number,count:number,sides:number) => Array.from({length:count},()=>1+int(rng,sides)).reduce((a,b)=>a+b,0);
export function createShopKind(id:number,rng:()=>number=Math.random,plain=false):Item|null {
    const weapon=ORIGINAL_WEAPON_KINDS.find(k=>k.sourceId===id);
    const armor=ORIGINAL_ARMOR_KINDS.find(k=>k.sourceId===id);
    let item:Item|null=null;
    if(weapon) item=plain?createMysteryOriginalWeapon(weapon,1,rng,"normal",0):createMysteryOriginalWeapon(weapon,1+int(rng,5),rng);
    else if(armor) item=plain?createMysteryOriginalArmor(armor,1,rng,"normal",0):createMysteryOriginalArmor(armor,1+int(rng,5),rng);
    else if(originalRangedKind(id))item=createMysteryOriginalRanged(id,plain?1:1+int(rng,5),rng,"normal",plain?0:undefined);
    else if(isOriginalDeviceUsable(id))item=createOriginalDevice(id,rng,true);
    else if(id===21) item=new Item("Ration of Food",ItemType.Consumable,{baseValue:3,originalKindId:21});
    else { const kind=originalConsumableKind(id); item=kind?createOriginalConsumable(kind):createOriginalLight(id); }
    if(!item||originalKnownTradeValue(item)<=0)return null;
    if(item.type!==ItemType.Consumable)item.equipmentKnown=true;
    return item;
}
export function pileSize(item:Item,rng:()=>number):number {
    const value=originalKnownTradeValue(item),id=item.originalKindId;
    if(id===21||id===346||id===347||id===348) return 1+(value<=5?dice(rng,3,5):0)+(value<=20?dice(rng,3,5):0);
    if(item.type===ItemType.Device)return 1;
    if(originalConsumableKind(id)) return 1+(value<=60?dice(rng,3,5):0)+(value<=240?dice(rng,1,5):0);
    if(item.type===ItemType.Ammunition)return 1+(value<=5?dice(rng,5,5):0)+(value<=50?dice(rng,5,5):0)+(value<=500?dice(rng,5,5):0);
    if(item.originalEgoId!==undefined)return 1;
    return 1+(value<=10?dice(rng,3,5):0)+(value<=100?dice(rng,3,5):0);
}
function appendPile(stock:Item[],item:Item,rng:()=>number,minimum=1):void {
    const count=stock.filter(i=>sameShopListingItem(i,item,true)).length;
    const size=Math.min(99-count,Math.max(minimum,pileSize(item,rng)));
    for(let i=0;i<size;i++)stock.push(cloneStockItem(item));
}
function ensureStaples(definition:ShopDefinition,stock:Item[],rng:()=>number):void {
    for(const id of definition.stapleIds){
        if(stock.some(i=>i.originalKindId===id))continue;
        if(shopListings(stock,true).length>=STORE_MAX_KEEP){
            const replace=shopListings(stock,true).find(l=>!definition.stapleIds.includes(l.item.originalKindId??-1));
            if(!replace)continue;
            for(let i=stock.length-1;i>=0;i--)if(sameShopListingItem(stock[i],replace.item,true))stock.splice(i,1);
        }
        const item=createShopKind(id,rng,true);if(item)appendPile(stock,item,rng,id===220?2:1);
    }
}
function fill(definition:ShopDefinition,stock:Item[],target:number,rng:()=>number):void {
    const tickets=ORIGINAL_SHOP_TICKETS[definition.type];
    // Source considers four tickets per creation; bounded overall to avoid a hang
    // when unsupported tickets or duplicate kinds prevent new listing slots.
    for(let attempt=0;attempt<target*16&&shopListings(stock,true).length<target;attempt++){
        const item=createShopKind(tickets[int(rng,tickets.length)],rng);
        if(item)appendPile(stock,item,rng);
    }
}
export function generateShopInventory(definition:ShopDefinition,rng:()=>number=Math.random):Item[] {
    const stock:Item[]=[];
    ensureStaples(definition,stock,rng);
    fill(definition,stock,STORE_MIN_KEEP+1+int(rng,STORE_TURNOVER),rng);
    return stock;
}
export function maintainShopInventory(definition:ShopDefinition,stock:Item[],rng:()=>number=Math.random):void {
    const clamp=(n:number)=>Math.min(STORE_MAX_KEEP,Math.max(STORE_MIN_KEEP,n));
    const keep=clamp(shopListings(stock,true).length-1-int(rng,STORE_TURNOVER));
    for(let attempt=0;attempt<2000&&shopListings(stock,true).length>keep;attempt++){
        const rows=shopListings(stock,true);const row=rows[int(rng,rows.length)];
        let quantity=row.quantity;
        if(rng()<.5)quantity=Math.ceil(quantity/2);
        if(rng()<.5)quantity=1;
        for(let i=stock.length-1;i>=0&&quantity>0;i--){if(sameShopListingItem(stock[i],row.item,true)){stock.splice(i,1);quantity--;}}
    }
    ensureStaples(definition,stock,rng);
    fill(definition,stock,clamp(shopListings(stock,true).length+1+int(rng,STORE_TURNOVER)),rng);
}
export function createTownShops(rng:()=>number=Math.random):Map<TownShopType,Shop> {
    return new Map(SHOP_DEFINITIONS.map(definition=>{
        const owners=ORIGINAL_SHOP_OWNERS[definition.type];
        return [definition.type,new Shop(definition.name,[...definition.acceptedTypes],generateShopInventory(definition,rng),{type:definition.type,owner:owners[int(rng,owners.length)]})];
    }));
}
