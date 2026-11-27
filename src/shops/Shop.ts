import { isOriginalDeviceUsable } from "../data/OriginalDeviceCapabilities";
import { cloneStockItem } from "../items/ItemFactory";
import { ItemIdentification } from "../systems/ItemIdentification";
import { originalKnownTradeValue, originalApparentTradeValue, shopSellOffer } from "./ShopTradePricing";

import { originalShopPrice, OriginalShopOwner } from "./OriginalShopRules";
import { TownShopType } from "../dungeon/TownGenerator";
import { EquipmentSlot, isJewellerySlot } from "../items/EquipmentSlot";
import { originalConsumableKind } from "../data/OriginalConsumables";
import { sameShopListingItem, shopListings } from "./ShopListings";
import { Player } from "../entities/Player";
import { Item, ItemType } from "../items/Item";

export class Shop {
    constructor(
        public readonly name: string,
        public readonly acceptedTypes: ItemType[],
        public readonly inventory: Item[] = [],
        private readonly original?: {type:TownShopType;owner:OriginalShopOwner}
    ) {}

    private charisma=10;
    public get usesOriginalPricing():boolean { return this.original!==undefined; }
    public get ownerName():string|undefined { return this.original?.owner.name; }
    public setCharisma(value:number):void { this.charisma=value; }
    public accepts(item:Item):boolean {
        if(!this.acceptedTypes.includes(item.type))return false;
        if(item.type===ItemType.Device)return isOriginalDeviceUsable(item.originalKindId)&&(!this.original||this.original.type===TownShopType.Alchemist);
        switch(this.original?.type){
            case TownShopType.GeneralStore:return item.equipmentSlot===EquipmentSlot.Light||item.equipmentSlot===EquipmentSlot.Cloak||item.originalKindId===348||item.originalKindId===21||item.name==="Ration of Food";
            case TownShopType.Armoury:return !isJewellerySlot(item.equipmentSlot)&&item.equipmentSlot!==EquipmentSlot.Light;
            case TownShopType.Alchemist:return isJewellerySlot(item.equipmentSlot)||!!originalConsumableKind(item.originalKindId)||item.effect!==undefined&&item.originalKindId===undefined;
            default:return true;
        }
    }
    public buyPrice(item:Item):number { return this.original?originalShopPrice(originalKnownTradeValue(item),this.original.owner,this.charisma,false):item.value; }
    public sellPrice(item:Item,knowledge?:ItemIdentification):number {
        if(!this.accepts(item))return 0;
        return this.original?originalShopPrice(originalApparentTradeValue(item,knowledge),this.original.owner,this.charisma,true):shopSellOffer(item,knowledge);
    }
    public restock(items: Item[]): void {
        this.inventory.splice(0, this.inventory.length, ...items);
    }

    public buy(player: Player, item: Item): boolean {
        const index = this.inventory.indexOf(item);

        if (index === -1) {
            return false;
        }

        this.setCharisma(player.effectiveStat("chr"));
        const price=this.buyPrice(item);
        const purchased = item.quantity > 1 ? cloneStockItem(item) : item;
        if (!player.canAddItem(purchased) || !Number.isSafeInteger(price) || price <= 0 || !player.spendGold(price)) {
            return false;
        }

        if (item.quantity > 1) item.quantity--;
        else this.inventory.splice(index, 1);
        player.addItem(purchased);

        return true;
    }

    public sell(player: Player, item: Item, knowledge?: ItemIdentification): boolean {
        if (player.isEquipped(item)) {
            return false;
        }

        if (!this.accepts(item)) {
            return false;
        }

        // Price BEFORE identification. The shopkeeper pays the assumed
        // unknown-kind price, even when the item is later revealed as poison.
        this.setCharisma(player.effectiveStat("chr"));
        const offer = this.sellPrice(item, knowledge);
        // Do not identify an item merely to test whether it will fit.
        if(this.original && shopListings(this.inventory,true).length>=24 &&
            !this.inventory.some(stock=>sameShopListingItem(stock,item,true)))return false;
        const sold = item.quantity > 1 || item.type===ItemType.Consumable ? cloneStockItem(item) : item;
        if (!Number.isSafeInteger(offer) || offer <= 0 || !player.removeItem(item)) {
            return false;
        }

        player.addGold(offer);

        // As in AngbandPlus store_sell, a completed sale makes the kind known
        // to the player, including any copies remaining in their inventory.
        knowledge?.identify(item);
        if(item.type!==ItemType.Consumable) item.equipmentKnown=true;
        if(sold.type!==ItemType.Consumable) sold.equipmentKnown=true;

        // The shop identifies what it has just purchased. Worthless items are
        // discarded rather than offered back to the player as normal stock.
        if ((this.original?originalKnownTradeValue(item):item.value) > 0) {
            // Sold items join the END of shop stock, never the front.
            this.inventory.push(sold);
        }

        return true;
    }
}
