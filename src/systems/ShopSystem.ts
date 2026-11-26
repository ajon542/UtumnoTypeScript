import { TownGenerator, TownShopType } from "../dungeon/TownGenerator";
import { Player } from "../entities/Player";
import { HudRenderer } from "../rendering/HudRenderer";
import { Shop } from "../shops/Shop";
import { createTownShops, generateShopInventory, maintainShopInventory, SHOP_DEFINITIONS } from "../shops/ShopConfig";
import { ItemIdentification } from "./ItemIdentification";
import { STORE_MAINTENANCE_MS } from "../shops/OriginalShopRules";
import { originalKnownTradeValue } from "../shops/ShopTradePricing";
import { shopListings, sameShopListingItem } from "../shops/ShopListings";

export class ShopSystem {
    private activeShop: Shop | null = null;
    private itemIdentification?: ItemIdentification;
    public setItemIdentification(knowledge: ItemIdentification): void { this.itemIdentification = knowledge; }
    private mode: "buy" | "sell" = "buy";
    private rngState=Math.floor(Math.random()*4294967296)>>>0;
    private readonly shopRandom=()=>{this.rngState=(Math.imul(this.rngState,1664525)+1013904223)>>>0;return this.rngState/4294967296;};
    private shops = createTownShops(this.shopRandom);
    private maintenanceElapsedMs=0;

    constructor(
        private readonly townGenerator: TownGenerator,
        private readonly hud: HudRenderer
    ) {
        this.hud.onShopAction = (key: string) => {
            if (this.currentPlayer) this.handleKey(key, this.currentPlayer);
        };
    }

    private currentPlayer: Player | null = null;

    public restockAll(): void {
        for(const definition of SHOP_DEFINITIONS)this.shops.get(definition.type)?.restock(generateShopInventory(definition,this.shopRandom));
    }

    public resetForNewCharacter():void {
        this.close();this.shops=createTownShops(this.shopRandom);this.maintenanceElapsedMs=0;
    }

    public advanceDungeonTime(deltaMs:number):void {
        if(!Number.isFinite(deltaMs)||deltaMs<=0||this.isOpen)return;
        this.maintenanceElapsedMs+=deltaMs;
        while(this.maintenanceElapsedMs>=STORE_MAINTENANCE_MS){
            this.maintenanceElapsedMs-=STORE_MAINTENANCE_MS;
            for(const definition of SHOP_DEFINITIONS){
                const shop=this.shops.get(definition.type);
                if(shop)maintainShopInventory(definition,shop.inventory,this.shopRandom);
            }
            console.log("[UTUMNO][SHOP] Daily stock turnover");
        }
    }

    public get isOpen(): boolean {
        return this.activeShop !== null;
    }

    public close(): void {
        this.activeShop = null;
        this.currentPlayer = null;
        this.hud.hideShop();
    }

    /** Entrance approach area, measured from the actual storefront doorway. */
    public nearbyShop(player: Player): { type: TownShopType; name: string } | null {
        const match = this.townGenerator.shops.find(shop =>
            Math.abs(player.x - shop.doorX) <= 2 &&
            player.y >= shop.doorY && player.y <= shop.doorY + 2
        );
        return match ? { type: match.type, name: match.name } : null;
    }

    public tryOpen(player: Player): void {
        const nearby = this.nearbyShop(player);
        if (!nearby) return;
        const shop = this.shops.get(nearby.type);
        if (!shop) return;
        shop.setCharisma(player.effectiveStat("chr"));
        this.activeShop = shop;
        this.currentPlayer = player;
        this.mode = "buy";
        this.hud.showShop(shop, player.gold, player.inventory, this.mode, player.equippedWeapon, player.equippedArmor, player.equippedArmorSlots);
        console.log(`[UTUMNO][BALANCE][UTUMNO][SHOP] Opened ${shop.name}`);
    }

    public handleKey(key: string, player: Player): void {
        const shop = this.activeShop;
        if (!shop) return;
        if (key.startsWith("select:")) {
            const index = Number(key.slice(7));
            if (Number.isInteger(index)) this.hud.selectShopItem(index);
            return;
        }
        if (key === "purchase") {
            this.transactSelected(player);
            return;
        }
        if (key === "Escape") {
            this.close();
            return;
        }
        if (key.toLowerCase() === "b") {
            this.mode = "buy";
            this.hud.shopPage = 0;
            this.hud.resetShopSelection();
            this.refresh(player);
            return;
        }
        if (key.toLowerCase() === "s") {
            this.mode = "sell";
            this.hud.shopPage = 0;
            this.hud.resetShopSelection();
            this.refresh(player);
            return;
        }
        if (key === "[" || key === "]") {
            this.hud.changeShopPage(key === "]" ? 1 : -1, shop, player.gold, player.inventory, this.mode, player.equippedWeapon, player.equippedArmor, player.equippedArmorSlots);
            return;
        }
        if (!/^[1-9]$/.test(key)) return;
        const index = this.hud.shopPage * 5 + Number(key) - 1;
        this.transactAt(player, index);
    }

    private transactSelected(player: Player): void {
        this.transactAt(player, this.hud.selectedShopItemIndex);
    }

    private transactAt(player: Player, index: number): void {
        const shop = this.activeShop;
        if (!shop) return;
        shop.setCharisma(player.effectiveStat("chr"));
        if (this.mode === "buy") {
            const listing = shopListings(shop.inventory,shop.usesOriginalPricing)[index];
            // Buy the LAST matching instance so the first one remains the
            // stable position anchor until the entire stack is sold.
            const item = listing && [...shop.inventory].reverse().find(candidate =>
                sameShopListingItem(candidate, listing.item,shop.usesOriginalPricing));
            if (item) {
                const price=shop.buyPrice(item);
                const purchased = shop.buy(player, item);
                if (purchased && this.itemIdentification) this.itemIdentification.identify(item);
                this.hud.setShopNotice(purchased
                    ? `Purchased ${item.name} for ${price} gold.`
                    : player.gold < price
                        ? `Not enough gold! Need ${price - player.gold} more.`
                        : `Unable to purchase ${item.name}. Check backpack capacity.`, !purchased);
                console.log(purchased
                    ? `[UTUMNO][BALANCE][UTUMNO][SHOP] Purchased ${item.equipmentLabel} | Price ${price} | Gold ${player.gold}`
                    : "[UTUMNO][BALANCE][UTUMNO][SHOP] Purchase failed");
            }
        } else {
            const sellableItems = shopListings(player.inventory.filter(item => shop.accepts(item)),shop.usesOriginalPricing);
            const item = sellableItems[index]?.item;
            if (item) {
                const offer = shop.sellPrice(item, this.itemIdentification);
                const unknownBefore = this.itemIdentification && !this.itemIdentification.isKnown(item);
                const sold = shop.sell(player, item, this.itemIdentification);
                const name = this.itemIdentification?.displayName(item) ?? item.name;
                const discovered = sold && unknownBefore;
                const result = sold
                    ? `Sold ${name} for ${offer} gold.${discovered ?
                        originalKnownTradeValue(item) <= 0 ? " Identified as worthless; shopkeeper discarded it." : " Identity discovered!" : ""}`
                    : offer <= 0
                        ? `No offer for ${name}: worthless item.`
                        : `Unable to sell ${name}.`;
                this.hud.setShopNotice(result, !sold);
                console.log(sold
                    ? `[UTUMNO][BALANCE][UTUMNO][SHOP] Sold ${item.name} for ${offer} gold${discovered ? " | IDENTIFIED" : ""}${originalKnownTradeValue(item) <= 0 ? " | DISCARDED" : ""}`
                    : `[UTUMNO][BALANCE][UTUMNO][SHOP] Unable to sell ${name} | Offer ${offer}`);
            }
        }
        this.refresh(player);
    }

    private refresh(player: Player): void {
        if (!this.activeShop) return;
        this.hud.updateShop(
            this.activeShop, player.gold, player.inventory, this.mode,
            player.equippedWeapon, player.equippedArmor, player.equippedArmorSlots
        );
    }
}
