import { Container, Graphics, Text } from "pixi.js";
import { Item, ItemType, ConsumableEffect } from "../items/Item";
import { Shop } from "../shops/Shop";

export class HudRenderer extends Container {
    private readonly depthText: Text;
    private readonly healthText: Text;
    private readonly healthBar = new Graphics();
    private readonly experienceBar = new Graphics();
    private readonly gameOverText: Text;
    private readonly restartText: Text;
    private readonly levelText: Text;
    private readonly experienceText: Text;
    private readonly inventoryText: Text;
    private readonly attackText: Text;
    private readonly defenseText: Text;
    private readonly goldText: Text;
    private readonly shopText: Text;
    private readonly stairPromptText: Text;
    private readonly lootNotificationText: Text;
    private lootNotificationRemaining = 0;
    public inventoryPage = 0;
    public shopPage = 0;
    private droppingItem = false;

    constructor() {
        super();
        this.depthText = new Text({ text: "", style: { fill: 0xffffff, fontSize: 20 } });
        this.depthText.position.set(16, 16);
        this.healthText = new Text({ text: "", style: { fill: 0xffffff, fontSize: 20 } });
        this.healthText.position.set(16, 42);
        this.healthBar.position.set(16, 65);
        this.gameOverText = new Text({ text: "YOU DIED", style: { fill: 0xffffff, fontSize: 40 } });
        this.gameOverText.anchor.set(0.5);
        this.gameOverText.visible = false;
        this.restartText = new Text({ text: "PRESS ENTER TO RESTART", style: { fill: 0xffffff, fontSize: 20 } });
        this.restartText.anchor.set(0.5);
        this.restartText.visible = false;
        this.levelText = new Text({ text: "", style: { fill: 0xffffff, fontSize: 20 } });
        this.levelText.position.set(16, 82);
        this.experienceText = new Text({ text: "", style: { fill: 0xffffff, fontSize: 20 } });
        this.experienceText.position.set(16, 108);
        this.experienceBar.position.set(16, 131);
        this.attackText = new Text({ text: "ATTACK: 1", style: { fill: 0xffffff, fontSize: 20 } });
        this.attackText.position.set(16, 148);
        this.defenseText = new Text({ text: "DEFENSE: 0", style: { fill: 0xffffff, fontSize: 20 } });
        this.defenseText.position.set(16, 174);
        this.goldText = new Text({ text: "GOLD: 0", style: { fill: 0xffd700, fontSize: 20 } });
        this.goldText.position.set(16, 200);
        this.inventoryText = new Text({ text: "", style: { fill: 0xffffff, fontSize: 18 } });
        this.inventoryText.position.set(16, 234);
        this.inventoryText.visible = false;
        this.shopText = new Text({ text: "", style: { fill: 0xffffff, fontSize: 20, lineHeight: 30 } });
        this.shopText.position.set(300, 100);
        this.shopText.visible = false;
        this.stairPromptText = new Text({
            text: "",
            style: { fill: 0xffdd88, fontSize: 18 }
        });
        this.stairPromptText.position.set(300, 65);

        this.lootNotificationText = new Text({
            text: "",
            style: {
                fill: 0xffd700,
                fontSize: 18,
                align: "right",
                stroke: { color: 0x000000, width: 3 }
            }
        });
        this.lootNotificationText.anchor.set(1, 0);
        this.lootNotificationText.visible = false;

        this.addChild(
            this.depthText,
            this.healthText,
            this.healthBar,
            this.levelText,
            this.experienceText,
            this.experienceBar,
            this.attackText,
            this.defenseText,
            this.goldText,
            this.gameOverText,
            this.restartText,
            this.inventoryText,
            this.shopText,
            this.stairPromptText,
            this.lootNotificationText
        );
    }

    public setStairPrompt(message: string): void {
        this.stairPromptText.text = message;
    }

    public setDepth(depth: number): void {
        this.depthText.text = `DEPTH: ${depth}`;
    }

    public setHealth(health: number, maxHealth: number): void {
        this.healthText.text = `HEALTH: ${health} / ${maxHealth}`;
        const fraction = Math.max(0, Math.min(1, health / Math.max(1, maxHealth)));
        const color = fraction > 0.6 ? 0x39b76d : fraction > 0.3 ? 0xe8a33d : 0xe04a4a;
        this.healthBar.clear().roundRect(0, 0, 190, 9, 3).fill(0x332b2b)
            .roundRect(0, 0, 190 * fraction, 9, 3).fill(color);
    }

    public setLevel(level: number): void {
        this.levelText.text = `LEVEL: ${level}`;
    }

    public setExperience(experience: number, experienceToNextLevel: number): void {
        this.experienceText.text = `XP: ${experience} / ${experienceToNextLevel}`;
        const fraction = Math.max(0, Math.min(1, experience / Math.max(1, experienceToNextLevel)));
        this.experienceBar.clear()
            .roundRect(0, 0, 190, 9, 3).fill(0x253047)
            .roundRect(0, 0, 190 * fraction, 9, 3).fill(0x4595f5);
    }

    public setCombatStats(attack: number, defense: number): void {
        this.attackText.text = `ATTACK: ${attack}`;
        this.defenseText.text = `DEFENSE: ${defense}`;
    }

    public showGameOver(screenWidth: number, screenHeight: number): void {
        this.gameOverText.position.set(screenWidth / 2, screenHeight / 2 - 20);
        this.restartText.position.set(screenWidth / 2, screenHeight / 2 + 30);
        this.gameOverText.visible = true;
        this.restartText.visible = true;
    }

    public hideGameOver(): void {
        this.gameOverText.visible = false;
        this.restartText.visible = false;
    }

    public get isInventoryOpen(): boolean {
        return this.inventoryText.visible;
    }

    public toggleInventory(items: Item[], equippedWeapon?: Item, equippedArmor?: Item): void {
        this.inventoryText.visible = !this.inventoryText.visible;
        if (this.inventoryText.visible) {
            this.inventoryPage = 0;
            this.updateInventory(items, equippedWeapon, equippedArmor);
        }
    }

    public hideInventory(): void {
        this.inventoryText.visible = false;
        this.inventoryPage = 0;
        this.droppingItem = false;
    }

    public changeInventoryPage(change: number, items: Item[], equippedWeapon?: Item, equippedArmor?: Item): void {
        if (!this.isInventoryOpen) return;
        const maxPage = Math.max(0, Math.ceil(items.length / 9) - 1);
        this.inventoryPage = Math.max(0, Math.min(maxPage, this.inventoryPage + change));
        this.updateInventory(items, equippedWeapon, equippedArmor);
    }

    public updateInventory(items: Item[], equippedWeapon?: Item, equippedArmor?: Item): void {
        if (!this.inventoryText.visible) return;
        const totalPages = Math.max(1, Math.ceil(items.length / 9));
        const pageCount = Math.max(1, Math.ceil(items.length / 9));
        this.inventoryPage = Math.min(this.inventoryPage, pageCount - 1);
        if (items.length === 0) {
            this.inventoryText.text = "INVENTORY\n\nEmpty";
            return;
        }
        const pageItems = items.slice(this.inventoryPage * 9, (this.inventoryPage + 1) * 9);
        const itemLines = pageItems.map((item, index) => {
            const equipped = item === equippedWeapon || item === equippedArmor ? " [EQUIPPED]" : "";
            const quantity = item.quantity > 1 ? ` x${item.quantity}` : "";
            const details = item.type === ItemType.Consumable
                ? item.effect === ConsumableEffect.Heal
                    ? ` - Heals ${item.strength} HP`
                    : ""
                : item.type === ItemType.Armor
                    ? ` - Defense ${item.defense}`
                    : item.damage
                        ? ` - Damage ${item.damage.count}d${item.damage.sides}${item.damage.bonus > 0 ? `+${item.damage.bonus}` : ""}`
                        : "";
            return `${index + 1}. ${item.name}${quantity}${details}${equipped}`;
        });
        const action = this.droppingItem ? "DROP ITEM" : "USE / EQUIP";
        this.inventoryText.text =
            `INVENTORY - ${action}\n` +
            `Page ${this.inventoryPage + 1} / ${totalPages}\n\n` +
            `${itemLines.join("\n")}\n\n` +
            `[ / ] - Change page\n` +
            `D - ${this.droppingItem ? "Cancel drop" : "Drop item"}\n` +
            `1-9 - ${this.droppingItem ? "Drop selected item" : "Select item"}`;
    }

    public setGold(gold: number): void {
        this.goldText.text = `GOLD: ${gold}`;
    }

    public get isShopOpen(): boolean {
        return this.shopText.visible;
    }

    public showShop(shop: Shop, gold: number, playerItems: Item[], mode: "buy" | "sell"): void {
        this.inventoryText.visible = false;
        this.shopText.visible = true;
        this.shopPage = 0;
        this.updateShop(shop, gold, playerItems, mode);
    }

    public changeShopPage(change: number, shop: Shop, gold: number, playerItems: Item[], mode: "buy" | "sell", equippedWeapon?: Item, equippedArmor?: Item): void {
        const items = mode === "buy" ? shop.inventory : playerItems.filter(item => shop.acceptedTypes.includes(item.type));
        const maxPage = Math.max(0, Math.ceil(items.length / 9) - 1);
        this.shopPage = Math.max(0, Math.min(maxPage, this.shopPage + change));
        this.updateShop(shop, gold, playerItems, mode, equippedWeapon, equippedArmor);
    }

    public updateShop(shop: Shop, gold: number, playerItems: Item[], mode: "buy" | "sell", equippedWeapon?: Item, equippedArmor?: Item): void {
        const items = mode === "buy" ? shop.inventory : playerItems.filter(item => shop.acceptedTypes.includes(item.type));
        const pageCount = Math.max(1, Math.ceil(items.length / 9));
        this.shopPage = Math.min(this.shopPage, pageCount - 1);
        const pageItems = items.slice(this.shopPage * 9, (this.shopPage + 1) * 9);
        const lines = pageItems.map((item, index) => {
            const price = mode === "buy" ? item.value : item.sellValue;
            const equipped = mode === "sell" && (item === equippedWeapon || item === equippedArmor) ? " [EQUIPPED - CANNOT SELL]" : "";
            const quantity = mode === "sell" && item.quantity > 1 ? ` x${item.quantity}` : "";
            return `${index + 1}. ${item.name}${quantity} - ${price} gold${equipped}`;
        });
        this.shopText.text = `${shop.name.toUpperCase()}\n` +
            `Mode: ${mode.toUpperCase()}\n` +
            `Page ${this.shopPage + 1}/${pageCount} ([ / ] to change)\n\n` +
            `Your Gold: ${gold}\n\n` +
            (lines.length > 0 ? lines.join("\n") : "No items available") +
            `\n\nB - Buy | S - Sell\n` +
            `1-9 - Select item\n` +
            `[ / ] - Change page\n` +
            `ESC - Leave`;
    }

    public hideShop(): void {
        this.shopText.visible = false;
        this.shopPage = 0;
    }

    public get isDroppingItem(): boolean {
        return this.droppingItem;
    }

    public toggleDropMode(): void {
        if (!this.isInventoryOpen) return;
        this.droppingItem = !this.droppingItem;
    }

    public cancelDropMode(): void {
        this.droppingItem = false;
    }

    public showLootNotification(gold: number, items: Item[]): void {
        const lines: string[] = [];
        if (gold > 0) {
            lines.push(`+${gold} Gold`);
        }
        for (const item of items) {
            lines.push(`+${item.quantity} ${item.name}`);
        }
        if (lines.length === 0) return;
        this.lootNotificationText.text = `LOOT COLLECTED\n${lines.join("\n")}`;
        this.lootNotificationText.visible = true;
        this.lootNotificationRemaining = 3000;
    }

    public updateLootNotification(deltaMs: number): void {
        if (!this.lootNotificationText.visible) return;
        this.lootNotificationRemaining -= deltaMs;
        if (this.lootNotificationRemaining <= 0) {
            this.lootNotificationText.visible = false;
            this.lootNotificationRemaining = 0;
        }
    }
    
    public resizeLootNotification(screenWidth: number): void {
        this.lootNotificationText.anchor.set(1, 0);
        this.lootNotificationText.position.set(screenWidth - 100, 50);
    }

    public hideLootNotification(): void {
        this.lootNotificationText.visible = false;
        this.lootNotificationRemaining = 0;
    }
}
