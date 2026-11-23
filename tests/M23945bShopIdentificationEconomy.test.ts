import { setOriginalMonsterMode } from "../src/data/OriginalMonsterMode";
import { createOriginalConsumable, originalConsumableKind } from "../src/data/OriginalConsumables";
import { Player } from "../src/entities/Player";
import { ConsumableEffect, Item, ItemType } from "../src/items/Item";
import { Shop } from "../src/shops/Shop";
import { shopSellOffer } from "../src/shops/ShopTradePricing";
import { ShopSystem } from "../src/systems/ShopSystem";
import { ItemIdentification } from "../src/systems/ItemIdentification";

const item = (id: number): Item => createOriginalConsumable(originalConsumableKind(id)!)!;
const make = () => {
    const knowledge = new ItemIdentification(() => 0.27);
    const player = new Player(1, 1);
    const shop = new Shop("Alchemist", [ItemType.Consumable]);
    return {knowledge, player, shop};
};

describe("M2.39.45b source-backed shop identification and valuation", () => {
    beforeEach(() => setOriginalMonsterMode(true));
    afterEach(() => setOriginalMonsterMode(false));

    test("unaware consumables all use the source's 20 gold guess (10 gold offer), not their hidden true values", () => {
        const {knowledge} = make();
        for (const id of [237, 240, 241, 242, 245, 246, 247, 248, 249, 250, 265, 176, 181, 185, 186, 208]) {
            expect(shopSellOffer(item(id), knowledge)).toBe(10);
        }
        const poisoned = item(248);
        knowledge.markTried(poisoned);
        expect(knowledge.wasTried(poisoned)).toBe(true);
        expect(shopSellOffer(poisoned, knowledge)).toBe(10);
    });

    test("selling one unknown poison pays its guessed value then reveals the kind, retains a stack and discards the purchase", () => {
        const {knowledge, player, shop} = make();
        const poison = item(248);
        poison.quantity = 3;
        player.addItem(poison);
        expect(shop.sell(player, poison, knowledge)).toBe(true);
        expect(player.gold).toBe(10);
        expect(poison.quantity).toBe(2);
        expect(player.inventory).toContain(poison);
        expect(knowledge.displayName(poison)).toBe("Potion of Poison");
        expect(shopSellOffer(poison, knowledge)).toBe(0);
        expect(shop.inventory).toHaveLength(0);
        expect(shop.sell(player, poison, knowledge)).toBe(false);
        expect(player.gold).toBe(10);
        expect(poison.quantity).toBe(2);
    });

    test("selling one unknown healing potion gives the low guess but identifies valuable remaining copies", () => {
        const {knowledge, player, shop} = make();
        const healing = item(242);
        healing.quantity = 2;
        player.addItem(healing);
        expect(shop.sell(player, healing, knowledge)).toBe(true);
        expect(player.gold).toBe(10);
        expect(knowledge.displayName(healing)).toBe("Potion of Healing");
        expect(shopSellOffer(healing, knowledge)).toBe(150);
        expect(shop.inventory).toHaveLength(1);
        expect(shop.inventory[0].name).toBe("Potion of Healing");
        expect(shop.inventory[0].quantity).toBe(1);
        expect(healing.quantity).toBe(1);
        expect(shop.sell(player, healing, knowledge)).toBe(true);
        expect(player.gold).toBe(160);
    });

    test("known worthless potions and scrolls cannot be sold and do not mutate gold, inventory, or stock", () => {
        const {knowledge, player, shop} = make();
        for (const id of [245, 246, 248, 250, 208]) {
            const bad = item(id);
            knowledge.identify(bad);
            player.addItem(bad);
            expect(shopSellOffer(bad, knowledge)).toBe(0);
            expect(shop.sell(player, bad, knowledge)).toBe(false);
            expect(player.inventory).toContain(bad);
        }
        expect(player.gold).toBe(0);
        expect(shop.inventory).toHaveLength(0);
    });

    test("ShopSystem buying from stock identifies the kind and keeps the real shelf price", () => {
        const {knowledge, player, shop} = make();
        const scroll = item(176);
        shop.inventory.push(scroll);
        player.addGold(100);
        const hud = {onShopAction: undefined, shopPage: 0, setShopNotice: jest.fn(), updateShop: jest.fn()};
        const system = new ShopSystem({shops: []} as never, hud as never);
        system.setItemIdentification(knowledge);
        (system as unknown as {activeShop: Shop}).activeShop = shop;
        expect(knowledge.isKnown(scroll)).toBe(false);
        system.handleKey("1", player);
        expect(player.gold).toBe(50);
        expect(player.inventory).toContain(scroll);
        expect(knowledge.displayName(scroll)).toBe("Scroll of Identify");
        expect(shopSellOffer(scroll, knowledge)).toBe(25);
    });

    test("legacy economy still uses existing item.sellValue and accepts legacy stock", () => {
        const {knowledge, player, shop} = make();
        setOriginalMonsterMode(false);
        const old = new Item("Legacy Tonic", ItemType.Consumable, {effect: ConsumableEffect.Heal, baseValue: 12});
        player.addItem(old);
        expect(shopSellOffer(old, knowledge)).toBe(6);
        expect(shop.sell(player, old, knowledge)).toBe(true);
        expect(player.gold).toBe(6);
        expect(shop.inventory).toHaveLength(1);
    });

    test("ShopSystem uses the pre-identification offer in notices, and next sale reports no offer", () => {
        const {knowledge, player, shop} = make();
        const bad = item(248);
        bad.quantity = 2;
        player.addItem(bad);
        const setShopNotice = jest.fn();
        const hud = { onShopAction: undefined, shopPage: 0, setShopNotice, updateShop: jest.fn() };
        const system = new ShopSystem({shops: []} as never, hud as never);
        system.setItemIdentification(knowledge);
        (system as unknown as {activeShop: Shop}).activeShop = shop;
        (system as unknown as {mode: "sell"}).mode = "sell";
        system.handleKey("1", player);
        expect(player.gold).toBe(10);
        expect(setShopNotice.mock.calls[0][0]).toContain("Potion of Poison");
        expect(setShopNotice.mock.calls[0][0]).toContain("10 gold");
        expect(setShopNotice.mock.calls[0][0]).toContain("discarded");
        expect(hud.updateShop.mock.calls).toHaveLength(1);
        system.handleKey("1", player);
        expect(setShopNotice.mock.calls[1][0]).toContain("No offer");
        expect(bad.quantity).toBe(1);
        expect(player.gold).toBe(10);
    });

    test("selling the wrong item category or an equipped item never identifies it", () => {
        const {knowledge, player} = make();
        const bad = item(248);
        player.addItem(bad);
        const armourShop = new Shop("Armoury", [ItemType.Armor]);
        expect(armourShop.sell(player, bad, knowledge)).toBe(false);
        expect(knowledge.isKnown(bad)).toBe(false);
        expect(player.inventory).toContain(bad);
    });
});
