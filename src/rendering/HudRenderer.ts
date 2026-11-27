import { isOriginalDeviceUsable } from "../data/OriginalDeviceCapabilities";
import { deviceDescription } from "../data/OriginalDevices";
import { BACKPACK_CAPACITY } from "../items/BackpackRules";
import { originalArtifactActivation } from "../data/OriginalArtifactActivations";
import { equipmentPropertyLabels } from "../items/EquipmentProperties";
import { isPermanentLight, lightDescription, lightKind, OIL_KIND_ID } from "../data/OriginalLight";
import { originalRangedDescription } from "../data/OriginalRangedKinds";
import { ARMOR_SLOTS, EQUIPPABLE_ARMOR_SLOTS, ArmorSlot, EquipmentSlot, isJewellerySlot, isRingSlot } from "../items/EquipmentSlot";
import { Assets, Container, Graphics, Sprite, Text, Texture } from "pixi.js";
import { Item, ItemType, ConsumableEffect } from "../items/Item";
import { Shop } from "../shops/Shop";
import { shopListings, equipmentComparison, inventoryBaseComparison } from "../shops/ShopListings";
import { Player } from "../entities/Player";
import { ItemIdentification } from "../systems/ItemIdentification";
import { originalConsumableKind } from "../data/OriginalConsumables";
import { warriorAttackIntervalMs, warriorBlowsPerRound } from "../systems/OriginalWarriorMelee";
import { INVENTORY_LAYOUT } from "./InventoryLayout";
import { characterSummary, formatCharacterStat } from "./CharacterSummary";

import { depthLabel, HudMenu, PlayerHudBar } from "./PlayerHudBar";

type InventoryTab = HudMenu;

export class HudRenderer extends Container {
    private itemKnowledge?: ItemIdentification;
    private identifyingTarget = false;
    private rechargingTarget = false;
    public setItemIdentification(knowledge: ItemIdentification): void { this.itemKnowledge = knowledge; }
    public setIdentifyingTarget(value: boolean, recharge=false): void { this.identifyingTarget = value; this.rechargingTarget=value&&recharge; }
    private displayItemName(item: Item, shopStock = false): string {
        return shopStock ? (item.type === ItemType.Consumable ? item.name : item.equipmentLabel) : (this.itemKnowledge?.displayName(item) ?? item.name);
    }
    private consumableDescription(item: Item): string {
        if (item.originalKindId === OIL_KIND_ID) return "Refuels a brass lantern (+7500 fuel)";
        if (this.itemKnowledge && !this.itemKnowledge.isKnown(item)) return this.itemKnowledge.detail(item);
        switch (item.effect) {
            case ConsumableEffect.Heal: return `Restores ${item.strength} health`;
            case ConsumableEffect.CureLight: return "Heals 2d8 HP; clears blindness and some cuts";
            case ConsumableEffect.CureSerious: return "Heals 4d8 HP; cures blindness, confusion and cuts";
            case ConsumableEffect.CureCritical: return "Heals 6d8 HP; cures blindness, confusion, poison and cuts";
            case ConsumableEffect.Healing: return "Heals up to 300 HP and cures harmful conditions";
            case ConsumableEffect.NeutralizePoison: return "Cures poison";
            case ConsumableEffect.Speed: return "Temporarily increases movement and action speed";
            case ConsumableEffect.Slowness: return "Temporarily slows movement and actions";
            case ConsumableEffect.Poison: return "Poisonous";
            case ConsumableEffect.Blindness: return "Causes blindness";
            case ConsumableEffect.Confusion: return "Causes confusion";
            case ConsumableEffect.Sleep: return "Causes temporary paralysis";
            case ConsumableEffect.SlowPoison: return "Halves the remaining poison duration";
            case ConsumableEffect.Boldness: return "Removes fear";
            case ConsumableEffect.ResistHeat: return "Temporarily reduces fire damage to one third";
            case ConsumableEffect.ResistCold: return "Temporarily reduces cold damage to one third";
            case ConsumableEffect.Heroism: return "Heals 10 HP; +10 max HP, +12 to-hit, fear immunity";
            case ConsumableEffect.BerserkStrength: return "Heals 30 HP; +30 max HP, +24 to-hit, -10 AC, fear immunity";
            case ConsumableEffect.Blessing: return "Temporarily grants +10 to-hit and +5 AC";
            case ConsumableEffect.HolyChant: return "Longer blessing: +10 to-hit and +5 AC";
            case ConsumableEffect.Weakness: return "Drains Strength";
            case ConsumableEffect.Clumsiness: return "Drains Dexterity";
            case ConsumableEffect.RestoreStrength: return "Restores drained Strength";
            case ConsumableEffect.RestoreDexterity: return "Restores drained Dexterity";
            case ConsumableEffect.Water:
            case ConsumableEffect.AppleJuice:
            case ConsumableEffect.SlimeMoldJuice: return "A refreshing drink";
            case ConsumableEffect.Recharge: return "Recharges a device; may backfire";
            case ConsumableEffect.Identify: return "Identifies an unknown item";
            case ConsumableEffect.RemoveCurse: return "Removes ordinary curses from equipped items";
            case ConsumableEffect.PhaseDoor: return "Teleports a short distance";
            case ConsumableEffect.Teleport: return "Teleports far across the dungeon";
            case ConsumableEffect.Light: return "Illuminates nearby surroundings";
            case ConsumableEffect.Darkness: return "Creates darkness and may blind you";
            case ConsumableEffect.MagicMapping: return "Maps nearby terrain (20 tiles)";
            case ConsumableEffect.DetectTreasure: return "Reveals nearby gold (15 tiles)";
            case ConsumableEffect.DetectObjects: return "Reveals nearby items and chests";
            case ConsumableEffect.DetectTraps: return "Reveals nearby hidden traps";
            case ConsumableEffect.LocateDoorsStairs: return "Locates nearby stairs";
            case ConsumableEffect.WordOfRecall: return "Delayed recall to town or deepest dungeon level; read again to cancel";
            case ConsumableEffect.SummonMonster: return "Summons nearby monsters";
            case ConsumableEffect.AggravateMonster: return "Wakes nearby monsters and hastens monsters in sight";
            case ConsumableEffect.TrapCreation: return "Creates hidden traps on adjacent empty floor";
            case ConsumableEffect.TrapDoorDestruction: return "Destroys nearby traps and doors";
            case ConsumableEffect.TownPortal: return "Returns you to town";
            default: return "Supplies (effects not yet implemented)";
        }
    }
    private comparisonPlayer?: Player;
    /** Read live level, STR/DEX and worn armour so comparisons track actual attacks. */
    public setEquipmentComparisonPlayer(player: Player): void { this.comparisonPlayer = player; }
    private compareItem(item: Item, worn?: Item): string | null {
        if(isJewellerySlot(item.equipmentSlot)) return null; // AC alone is misleading for jewellery
        const player = this.comparisonPlayer;
        const context = player ? {
            level: player.level, strengthIndex: player.strengthIndex, dexterityIndex: player.dexterityIndex,
            temporaryToHit: player.temporaryToHitBonus,
            armorToHit: player.generalEquipmentToHit
        } : undefined;
        return equipmentComparison(item, worn, context);
    }
    private readonly playerBar = new PlayerHudBar();
    private readonly gameOverText: Text;
    private readonly restartText: Text;
    private readonly inventoryText: Text;
    private readonly inventoryWindow = new Container();
    private readonly inventoryBackdrop = new Graphics();
    private selectedInventoryIndex = 0;
    private selectedInventoryTab: InventoryTab = "inventory";
    private characterDepth = 0;
    private selectedEquipment: "weapon" | ArmorSlot | null = null;
    public onArtifactActivate?: (item:Item) => void;
    public onEquipmentUnequip?: (slot: "weapon" | ArmorSlot) => void;
    private readonly itemIconCache = new Map<string, Texture>();

    /** Equipment artwork is keyed by slot and material, never by a complete outfit. */
    private itemIconKey(item: Item): string {
        if (item.type !== ItemType.Armor) {
            return item.type === ItemType.Weapon ? "weapon"
                : originalConsumableKind(item.originalKindId)?.category === "potion" || item.effect === ConsumableEffect.Heal ? "heal" : "scroll";
        }
        const slot = item.equipmentSlot ?? EquipmentSlot.Chest;
        const material = /steel|mithril|adamant/i.test(item.name) ? "steel"
            : /iron|metal|rusty/i.test(item.name) ? "iron"
            : /chain|mail/i.test(item.name) ? "chainmail"
            : /leather/i.test(item.name) ? "leather" : "cloth";
        return `equipment/${slot}-${material}`;
    }

    private iconTextureFor(item: Item): Texture | undefined {
        if(item.equipmentSlot===EquipmentSlot.Light || item.originalKindId===OIL_KIND_ID) return undefined;
        if(isJewellerySlot(item.equipmentSlot))return undefined;
        const key = this.itemIconKey(item);
        return this.itemIconCache.get(key) ?? (item.type === ItemType.Armor ? this.itemIconCache.get("armor") : undefined);
    }
    public onRefuelItem?: (item: Item) => void;
    public onInventoryAction?: (key: string) => void;
    private inventoryHeroFrames: Texture[] = [];
    private readonly shopText: Text;
    private readonly shopWindow = new Container();
    private readonly shopBackdrop = new Graphics();
    private readonly shopPanel = new Graphics();
    private shopArtwork: Sprite | null = null;
    private readonly shopArtCache = new Map<string, Texture>();
    private shopScreenWidth = 1280;
    private shopScreenHeight = 720;
    public onShopAction?: (key: string) => void;
    private readonly stairPromptText: Text;
    private readonly lootNotificationText: Text;
    private lootNotificationRemaining = 0;
    public inventoryPage = 0;
    public shopPage = 0;
    private selectedShopIndex = 0;
    private droppingItem = false;
    private dropSelection?: {item: Item; quantity: number; confirm: (quantity: number) => void};
    public onRequestDrop?: (item: Item) => void;

    constructor() {
        super();
        this.gameOverText = new Text({ text: "YOU DIED", style: { fill: 0xffffff, fontSize: 40 } });
        this.gameOverText.anchor.set(0.5);
        this.gameOverText.visible = false;
        this.restartText = new Text({ text: "PRESS ENTER TO RESTART", style: { fill: 0xffffff, fontSize: 20 } });
        this.restartText.anchor.set(0.5);
        this.restartText.visible = false;
        this.inventoryText = new Text({ text: "", style: { fill: 0xffffff, fontSize: 18 } });
        this.inventoryText.position.set(16, 234);
        this.inventoryText.visible = false;
        this.inventoryWindow.visible = false;
        this.inventoryWindow.addChild(this.inventoryBackdrop);
        void Promise.all(Array.from({ length: 6 }, (_, i) =>
            Assets.load<Texture>(`assets/sprites/player-walk/down-${i}.png`)
        )).then(textures => {
            this.inventoryHeroFrames = textures;
            if (this.isInventoryOpen) this.updateInventory(this.lastInventoryItems, this.lastInventoryWeapon, this.lastInventoryArmor, this.lastArmorSlots);
                if (this.shopWindow.visible && this.currentShop) {
                    this.updateShop(this.currentShop, this.currentGold, this.currentItems,
                        this.currentMode, this.currentWeapon, this.currentArmor, this.currentArmorSlots);
                }
        }).catch(() => {});
        for (const [kind, file] of [["weapon", "sword"], ["armor", "armor"], ["heal", "potion"], ["scroll", "scroll"]] as const) {
            void Assets.load<Texture>(`assets/items/${file}.png`).then(texture => {
                this.itemIconCache.set(kind, texture);
                if (this.isInventoryOpen) this.updateInventory(this.lastInventoryItems, this.lastInventoryWeapon, this.lastInventoryArmor, this.lastArmorSlots);
            }).catch(() => {});
        }
        for (const slot of ARMOR_SLOTS) {
            for (const material of ["cloth", "leather", "chainmail", "iron", "steel"]) {
                const key = `equipment/${slot}-${material}`;
                void Assets.load<Texture>(`assets/items/${key}.png`).then(texture => {
                    this.itemIconCache.set(key, texture);
                    if (this.isInventoryOpen) this.updateInventory(this.lastInventoryItems, this.lastInventoryWeapon, this.lastInventoryArmor, this.lastArmorSlots);
                    if (this.shopWindow.visible && this.currentShop) {
                        this.updateShop(this.currentShop, this.currentGold, this.currentItems,
                            this.currentMode, this.currentWeapon, this.currentArmor, this.currentArmorSlots);
                    }
                }).catch(() => {});
            }
        }
        this.shopText = new Text({ text: "", style: { fill: 0xffffff, fontSize: 20, lineHeight: 30 } });
        this.shopText.visible = false;
        this.shopWindow.visible = false;
        this.shopWindow.addChild(this.shopBackdrop, this.shopPanel);
        this.shopScreenWidth = window.innerWidth;
        this.shopScreenHeight = window.innerHeight;
        window.addEventListener("resize", this.onWindowResize);
        this.stairPromptText = new Text({
            text: "",
            style: { fill: 0xffdd88, fontSize: 18 }
        });
        this.stairPromptText.anchor.set(0.5, 0);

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
            this.playerBar,
            this.gameOverText,
            this.restartText,
            this.inventoryText,
            this.stairPromptText,
            this.inventoryWindow,
            this.shopWindow,
            this.lootNotificationText
        );
        this.resizePlayerBar();
    }

    public get topBarHeight(): number { return this.playerBar.topHeight; }

    private resizePlayerBar(): void {
        this.playerBar.resize(this.shopScreenWidth, this.shopScreenHeight);
        this.stairPromptText.position.set(this.shopScreenWidth / 2, this.topBarHeight + 48);
        this.resizeLootNotification(this.shopScreenWidth);
    }

    public isPlayerBarAt(x: number, y: number): boolean {
        return this.visible && this.playerBar.containsScreenPoint(x, y);
    }

    /** All header clicks are consumed before world navigation; only the two menu buttons open menus. */
    public playerMenuAt(x: number, y: number): HudMenu | undefined {
        if (!this.visible || this.isInventoryOpen || this.isShopOpen || this.gameOverText.visible) return undefined;
        return this.playerBar.menuAt(x, y);
    }

    private refreshInventoryButton(): void {
        this.playerBar?.setMenusEnabled(!this.isInventoryOpen && !this.isShopOpen && !this.gameOverText?.visible);
    }

    public setStairPrompt(message: string): void {
        this.stairPromptText.text = message;
    }

    private readonly onWindowResize = (): void => this.resizeShop(window.innerWidth, window.innerHeight);
    public detachWindowListeners(): void { window.removeEventListener("resize", this.onWindowResize); }

    public setDepth(depth: number): void {
        this.characterDepth = depth;
        this.playerBar.setDepth(depth);
    }

    public setHealth(health: number, maxHealth: number): void { this.playerBar.setHealth(health, maxHealth); }
    public setLevel(level: number): void { this.playerBar.setLevel(level); }
    public setExperience(experience: number, experienceToNextLevel: number): void {
        this.playerBar.setExperience(experience, experienceToNextLevel);
    }
    public setCombatStats(attack: number | string, defense: number | string): void { this.playerBar.setCombatStats(attack, defense); }

    public showGameOver(screenWidth: number, screenHeight: number): void {
        this.gameOverText.position.set(screenWidth / 2, screenHeight / 2 - 20);
        this.restartText.position.set(screenWidth / 2, screenHeight / 2 + 30);
        this.gameOverText.visible = true;
        this.restartText.visible = true;
        this.refreshInventoryButton();
    }

    public hideGameOver(): void {
        this.gameOverText.visible = false;
        this.restartText.visible = false;
        this.refreshInventoryButton();
    }

    private lastInventoryItems: Item[] = [];
    private lastInventoryWeapon?: Item;
    private lastInventoryArmor?: Item;
    private lastArmorSlots: Partial<Record<ArmorSlot, Item>> = {};

    public get isInventoryOpen(): boolean { return this.inventoryWindow.visible; }
    public get isCharacterTabActive(): boolean {
        return !this.identifyingTarget && this.selectedInventoryTab === "character";
    }

    private selectInventoryTab(tab: InventoryTab): void {
        if (!this.isInventoryOpen || this.identifyingTarget || this.selectedInventoryTab === tab) return;
        this.selectedInventoryTab = tab;
        this.cancelDropMode();
        this.updateInventory(this.lastInventoryItems, this.lastInventoryWeapon, this.lastInventoryArmor, this.lastArmorSlots);
    }

    public toggleInventory(items: Item[], equippedWeapon?: Item, equippedArmor?: Item, armorSlots: Partial<Record<ArmorSlot, Item>> = this.lastArmorSlots, tab?: InventoryTab): void {
        if (this.isInventoryOpen) { this.hideInventory(); return; }
        if (tab) this.selectedInventoryTab = tab;
        this.inventoryWindow.visible = true;
        this.refreshInventoryButton();
        this.inventoryPage = 0;
        this.selectedInventoryIndex = 0;
        this.selectedEquipment = null;
        this.updateInventory(items, equippedWeapon, equippedArmor, armorSlots);
    }

    public hideInventory(): void {
        this.setIdentifyingTarget(false);
        this.inventoryWindow.visible = false;
        this.inventoryText.visible = false;
        this.refreshInventoryButton();
        this.inventoryPage = 0;
        this.selectedEquipment = null;
        this.cancelDropMode();
    }

    public changeInventoryPage(change: number, items: Item[], equippedWeapon?: Item, equippedArmor?: Item, armorSlots: Partial<Record<ArmorSlot, Item>> = this.lastArmorSlots): void {
        if (!this.isInventoryOpen || this.isCharacterTabActive) return;
        const maxPage = Math.max(0, Math.ceil(items.length / 9) - 1);
        this.inventoryPage = Math.max(0, Math.min(maxPage, this.inventoryPage + change));
        this.selectedInventoryIndex = this.inventoryPage * 9;
        this.selectedEquipment = null;
        this.updateInventory(items, equippedWeapon, equippedArmor, armorSlots);
    }

    private invText(value: string, x: number, y: number, size = 16, color = 0xf1d4a0, center = false): void {
        const t = new Text({ text: value, style: { fontFamily: "Georgia, serif", fontSize: size, fill: color } });
        t.position.set(x, y);
        if (center) t.anchor.set(0.5, 0);
        this.inventoryWindow.addChild(t);
    }

    private invButton(value: string, x: number, y: number, w: number, h: number, action: () => void, enabled = true, green = false, selected = false): void {
        const g = new Graphics().roundRect(x, y, w, h, 4).fill(enabled ? (selected ? 0x916139 : green ? 0x265e39 : 0x62402b) : 0x352b24)
            .roundRect(x, y, w, h, 4).stroke({ color: selected ? 0xffd58a : enabled ? 0xb98b52 : 0x584635, width: 2 });
        if (enabled) { g.eventMode = "static"; g.cursor = "pointer"; g.on("pointertap", action); }
        this.inventoryWindow.addChild(g);
        this.invText(value, x + w / 2, y + (h - 19) / 2, 17, enabled ? 0xffe4b3 : 0x80715d, true);
    }

    private invIcon(item: Item, x: number, y: number, size: number): void {
        if(item.type===ItemType.Launcher||item.type===ItemType.Ammunition){this.invText(item.type===ItemType.Launcher?"⌒":"➶",x,y-size/2,size*.75,0xe3bb73,true);return;}
        if(item.equipmentSlot===EquipmentSlot.Light || item.originalKindId===OIL_KIND_ID){this.invText(item.originalKindId===OIL_KIND_ID?"◆":"♨",x,y-size/2,size*.75,0xe3bb73,true);return;}
        if(isJewellerySlot(item.equipmentSlot)){this.invText(isRingSlot(item.equipmentSlot)?"◉":"◇",x,y-size/2,size*.75,0xe3bb73,true);return;}
        const kind = item.type === ItemType.Weapon ? "weapon" : item.type === ItemType.Armor ? "armor"
            : originalConsumableKind(item.originalKindId)?.category === "potion" || item.effect === ConsumableEffect.Heal ? "heal" : "scroll";
        const texture = this.iconTextureFor(item);
        if (!texture) { this.invText(kind === "weapon" ? "⚔" : kind === "armor" ? "▣" : kind === "heal" ? "♥" : "✦", x, y - size / 2, size * .65, 0xe3bb73, true); return; }
        const sprite = new Sprite(texture);
        sprite.anchor.set(0.5);
        sprite.position.set(x, y);
        sprite.width = size;
        sprite.height = size;
        sprite.eventMode = "none";
        this.inventoryWindow.addChild(sprite);
    }

    public updateInventory(items: Item[], equippedWeapon?: Item, equippedArmor?: Item, armorSlots: Partial<Record<ArmorSlot, Item>> = this.lastArmorSlots): void {
        if (!this.isInventoryOpen) return;
        this.lastInventoryItems = items;
        this.lastInventoryWeapon = equippedWeapon;
        this.lastInventoryArmor = equippedArmor;
        this.lastArmorSlots = armorSlots;
        const w = 790, h = 525;
        const scale = Math.min(1, (this.shopScreenWidth - 24) / w, (this.shopScreenHeight - 24) / h);
        this.inventoryWindow.scale.set(scale);
        this.inventoryWindow.position.set((this.shopScreenWidth - w * scale) / 2, (this.shopScreenHeight - h * scale) / 2);
        // Only retain the persistent backdrop; destroy the previous dynamic controls.
        while (this.inventoryWindow.children.length > 1) this.inventoryWindow.removeChildAt(1).destroy({ children: true });
        this.inventoryBackdrop.clear().rect(-1800, -1800, 4400, 4400).fill({ color: 0x000000, alpha: 0.68 });
        const bg = new Graphics().roundRect(0, 0, w, h, 12).fill(0x51301b)
            .roundRect(6, 6, w - 12, h - 12, 8).stroke({ color: 0xb8874a, width: 5 })
            .roundRect(15, 16, 760, 55, 4).fill(0x2b1c15)
            .roundRect(18, 82, 334, 335, 4).fill(0x211b18)
            .roundRect(362, 82, 410, 335, 4).fill(0x181f23)
            .roundRect(18, 428, 754, 82, 4).fill(0x141d22);
        this.inventoryWindow.addChild(bg);
        if (this.dropSelection && items.includes(this.dropSelection.item)) {
            const selection = this.dropSelection;
            this.invText("DROP ITEMS", 35, 24, 25, 0xffd58a);
            this.invText("GAME PAUSED", 35, 52, 12, 0xbcd4b0);
            this.invText(this.displayItemName(selection.item).slice(0, 52), 395, 125, 22, 0xffe2ad, true);
            this.invText(`Drop ${selection.quantity} of ${selection.item.quantity}`, 395, 185, 24, 0xffe2ad, true);
            this.invText(`Weight removed: ${(selection.item.weight * selection.quantity / 10).toFixed(1)} lbs`, 395, 225, 18, 0xcbb69b, true);
            this.invButton("−", 220, 280, 70, 44, () => this.handleDropQuantityKey("-"), selection.quantity > 1);
            this.invButton("+", 305, 280, 70, 44, () => this.handleDropQuantityKey("+"), selection.quantity < selection.item.quantity);
            this.invButton("ALL", 390, 280, 95, 44, () => this.handleDropQuantityKey("a"));
            this.invButton("ONE", 500, 280, 85, 44, () => this.handleDropQuantityKey("1"));
            this.invText("Use + / −, A for all, Enter to drop, Esc to cancel", 395, 373, 15, 0xcbb69b, true);
            this.invButton("DROP", 435, 448, 150, 44, () => this.handleDropQuantityKey("Enter"), true, true);
            this.invButton("CANCEL", 600, 448, 150, 44, () => this.handleDropQuantityKey("Escape"));
            return;
        }
        this.dropSelection = undefined;
        this.invText(this.rechargingTarget ? "RECHARGE: CHOOSE A DEVICE" : this.identifyingTarget ? "IDENTIFY: CHOOSE AN ITEM" : this.droppingItem ? "DROP: CHOOSE AN ITEM" : "ADVENTURER", 35, 24, (this.identifyingTarget || this.droppingItem) ? 21 : 25, 0xffd58a);
        this.invText("GAME PAUSED", 35, 52, 12, 0xbcd4b0);
        this.invButton("×", 725, 25, 38, 34, () => {
            if (this.identifyingTarget) this.onInventoryAction?.("Escape");
            else this.hideInventory();
        });
        if (!this.identifyingTarget) {
            this.invButton("Inventory", 425, 25, 132, 34, () => this.selectInventoryTab("inventory"),
                true, false, !this.isCharacterTabActive);
            this.invButton("Character", 565, 25, 132, 34, () => this.selectInventoryTab("character"),
                true, false, this.isCharacterTabActive);
        }
        if (this.isCharacterTabActive) {
            this.renderCharacterTab();
            return;
        }
        this.invText("EQUIPMENT", 34, 91, 17);
        this.invText(this.rechargingTarget ? "SELECT A DEVICE" : this.identifyingTarget ? "SELECT UNKNOWN ITEM" : "BACKPACK", 379, 91, 17);
        const carriedWeight=[...new Set([...items,...(equippedWeapon?[equippedWeapon]:[]),...Object.values(armorSlots),...(equippedArmor?[equippedArmor]:[])])].reduce((n,i)=>n+(i?.totalWeight??0),0);
        if (!this.identifyingTarget) this.invText(`${(carriedWeight/10).toFixed(1)} lbs  ·  ${items.length}/${BACKPACK_CAPACITY}`, 594, 92, 13);
        // Equipment area: use actual character sprite, not an image of a different hero.
        const portrait = new Graphics().roundRect(INVENTORY_LAYOUT.portrait.x, INVENTORY_LAYOUT.portrait.y,
            INVENTORY_LAYOUT.portrait.width, INVENTORY_LAYOUT.portrait.height, 7).fill(0x33261e)
            .roundRect(INVENTORY_LAYOUT.portrait.x, INVENTORY_LAYOUT.portrait.y,
            INVENTORY_LAYOUT.portrait.width, INVENTORY_LAYOUT.portrait.height, 7).stroke({ color: 0x725034, width: 2 });
        this.inventoryWindow.addChild(portrait);
        if (this.inventoryHeroFrames.length) {
            // Static downward-facing pose; animation can be added during final polish.
            const hero = new Sprite(this.inventoryHeroFrames[0]);
            hero.anchor.set(0.5);
            const factor = Math.min(2.3, 132 / hero.texture.width, INVENTORY_LAYOUT.portrait.heroMaxHeight / hero.texture.height);
            hero.scale.set(factor);
            hero.position.set(183, INVENTORY_LAYOUT.portrait.heroCenterY);
            this.inventoryWindow.addChild(hero);
        } else this.invText("ADVENTURER", 183, 218, 15, 0xc5a87e, true);
        const equipment: { item?: Item; x: number; y: number; symbol: string; label: string; slot: "weapon" | ArmorSlot; compact?: boolean }[] = [
            { item: armorSlots[EquipmentSlot.Head], x: 37, y: 136, symbol: "H", label: "HEAD", slot: EquipmentSlot.Head },
            { item: armorSlots[EquipmentSlot.Chest] ?? equippedArmor, x: 37, y: 221, symbol: "C", label: "CHEST", slot: EquipmentSlot.Chest },
            { item: armorSlots[EquipmentSlot.Hands], x: 37, y: 306, symbol: "G", label: "HANDS", slot: EquipmentSlot.Hands },
            { item: armorSlots[EquipmentSlot.Legs], x: 273, y: 221, symbol: "L", label: "LEGS", slot: EquipmentSlot.Legs },
            { item: armorSlots[EquipmentSlot.Feet], x: 273, y: 306, symbol: "B", label: "BOOTS", slot: EquipmentSlot.Feet },
            { item: equippedWeapon, x: 273, y: 136, symbol: "⚔", label: "WEAPON", slot: "weapon" },
            { item: armorSlots[EquipmentSlot.OffHand], x: INVENTORY_LAYOUT.shield.x, y: INVENTORY_LAYOUT.shield.y, symbol: "S", label: "SHIELD", slot: EquipmentSlot.OffHand },
            { item: armorSlots[EquipmentSlot.Cloak], x: INVENTORY_LAYOUT.cloak.x, y: INVENTORY_LAYOUT.cloak.y, symbol: "C", label: "CLOAK", slot: EquipmentSlot.Cloak },
            {item:armorSlots[EquipmentSlot.RingLeft],x:112,y:253,symbol:"◉",label:"RING L",slot:EquipmentSlot.RingLeft,compact:true},
            {item:armorSlots[EquipmentSlot.Amulet],x:150,y:253,symbol:"◇",label:"AMULET",slot:EquipmentSlot.Amulet,compact:true},
            {item:armorSlots[EquipmentSlot.RingRight],x:188,y:253,symbol:"◉",label:"RING R",slot:EquipmentSlot.RingRight,compact:true},
            {item:armorSlots[EquipmentSlot.Light],x:226,y:253,symbol:"L",label:"LIGHT",slot:EquipmentSlot.Light,compact:true},
            {item:armorSlots[EquipmentSlot.Launcher],x:112,y:113,symbol:"⌒",label:"BOW",slot:EquipmentSlot.Launcher,compact:true},
            {item:armorSlots[EquipmentSlot.Ammunition],x:226,y:113,symbol:"➶",label:"AMMO",slot:EquipmentSlot.Ammunition,compact:true}
        ];
        for (const e of equipment) {
            const w=e.compact?36:64,h=e.compact?40:66;
            const g = new Graphics().roundRect(e.x, e.y, w, h, 4).fill(0x172025)
                .roundRect(e.x, e.y, w, h, 4).stroke({ color: 0x926b3d, width: 2 });
            g.eventMode = "static"; g.cursor = "pointer";
            g.on("pointertap", () => {
                if (!e.item) return;
                this.selectedEquipment = e.slot;
                this.updateInventory(items, equippedWeapon, equippedArmor, armorSlots);
            });
            this.inventoryWindow.addChild(g);
            if (e.item) {
                this.invIcon(e.item, e.x + w/2, e.y + h/2, e.compact?30:46);
                if(e.item.quantity>1)this.invText(`×${e.item.quantity}`,e.x+w/2,e.y+2,10,0xffd57b,true);
                const indicator = new Graphics().roundRect(e.x + 3, e.y + 3, w-6, h-6, 3)
                    .stroke({ color: 0xffd36b, width: this.selectedEquipment === e.slot ? 3 : 1 });
                this.inventoryWindow.addChild(indicator);
            } else this.invText(e.symbol, e.x + w/2, e.y + (e.compact?8:17), e.compact?20:26, 0x806c55, true);
            this.invText(e.label, e.x + w/2, e.y + h+3, e.compact?8:10, 0xc6a579, true);
        }
        const totalPages = Math.max(1, Math.ceil(items.length / 9));
        this.inventoryPage = Math.max(0, Math.min(totalPages - 1, this.inventoryPage));
        if (this.selectedInventoryIndex >= items.length) this.selectedInventoryIndex = Math.max(0, items.length - 1);
        for (let i = 0; i < 9; i++) {
            const index = this.inventoryPage * 9 + i;
            const item = items[index];
            const x = 385 + (i % 3) * 126, y = 124 + Math.floor(i / 3) * 83;
            const selected = item && index === this.selectedInventoryIndex;
            const g = new Graphics().roundRect(x, y, 115, 79, 5).fill(0x222b30)
                .roundRect(x, y, 115, 79, 5).stroke({ color: selected ? 0xffd479 : 0x705236, width: selected ? 3 : 1 });
            if (item) { g.eventMode = "static"; g.cursor = "pointer"; g.on("pointertap", () => { this.selectedInventoryIndex = index; this.selectedEquipment = null; this.updateInventory(items, equippedWeapon, equippedArmor, armorSlots); }); }
            this.inventoryWindow.addChild(g);
            if (!item) continue;
            // Keep the icon, intrinsic stat and comparison in separate vertical bands.
            // A slightly taller card still fits the existing 83px row pitch.
            const weaponCard = item.type === ItemType.Weapon && Boolean(item.damage);
            this.invIcon(item, x + 57, y + (weaponCard ? 20 : 28), weaponCard ? 32 : 43);
            if (item.type === ItemType.Weapon && item.damage) {
                // Both intrinsic dice and the *per-hit* delta must be visible
                // without selecting a card (same convention as armour DEF).
                this.invText(`DMG ${item.damage.count}d${item.damage.sides}${item.equipmentKnown && item.damage.bonus ? `${item.damage.bonus>0?"+":""}${item.damage.bonus}` : ""}`,
                    x + 57, y + 41, 12, 0xf2dcb8, true);
                const comparison = this.compareItem(item, equippedWeapon);
                const match = comparison?.match(/([+-]?\d+(?:\.\d+)?)\s*avg damage$/);
                if (match) {
                    const difference = Number(match[1]);
                    this.invText(`${difference > 0 ? "+" : ""}${difference} DMG`, x + 57, y + 59, 12,
                        difference > 0 ? 0x9de1a3 : difference < 0 ? 0xf18b83 : 0xcbb69b, true);
                } else {
                    const base = inventoryBaseComparison(item, equippedWeapon);
                    if (base) this.invText(base, x + 57, y + 59, 12, 0xcbb69b, true);
                }
            } else if (item.type===ItemType.Launcher||item.type===ItemType.Ammunition) {
                this.invText(originalRangedDescription(item)??"",x+57,y+58,11,0xcbb69b,true);
            } else if (lightKind(item)) {
                this.invText(isPermanentLight(item)?"Permanent light":`Fuel ${item.fuel ?? 0}`, x+57, y+58, 12, 0xcbb69b, true);
            } else if (item.type === ItemType.Armor) {
                const worn = EQUIPPABLE_ARMOR_SLOTS.includes(item.equipmentSlot as ArmorSlot)
                    ? armorSlots[item.equipmentSlot as ArmorSlot] : undefined;
                const match = this.compareItem(item, worn)?.match(/([+-]?\d+(?:\.\d+)?)\s*defence$/);
                if (match) {
                    const difference = Number(match[1]);
                    this.invText(`${difference > 0 ? "+" : ""}${difference} DEF`, x + 57, y + 58, 12,
                        difference > 0 ? 0x9de1a3 : difference < 0 ? 0xf18b83 : 0xcbb69b, true);
                } else {
                    const base = inventoryBaseComparison(item, worn);
                    if (base) this.invText(base, x + 57, y + 58, 12, 0xcbb69b, true);
                }
            }
            if (item.quantity > 1) this.invText(`×${item.quantity}`, x + 99, y + 5, 11, 0xffd57b, true);
        }
        this.invText(`Page ${this.inventoryPage + 1} / ${totalPages}`, 572, 379, 15, 0xe0c392, true);
        this.invButton("◀", 477, 372, 40, 32, () => this.changeInventoryPage(-1, items, equippedWeapon, equippedArmor), this.inventoryPage > 0);
        this.invButton("▶", 635, 372, 40, 32, () => this.changeInventoryPage(1, items, equippedWeapon, equippedArmor), this.inventoryPage < totalPages - 1);
        const item = this.selectedEquipment === "weapon" ? equippedWeapon : this.selectedEquipment ? armorSlots[this.selectedEquipment as ArmorSlot] ?? (this.selectedEquipment === EquipmentSlot.Chest ? equippedArmor : undefined) : items[this.selectedInventoryIndex];
        if (item) {
            this.invText(this.displayItemName(item).slice(0, 32), 36, INVENTORY_LAYOUT.footerName.y, INVENTORY_LAYOUT.footerName.size, 0xffe2ad);
            this.invText(`${(item.weight/10).toFixed(1)} lb${item.quantity>1?" each":""}`, 408, INVENTORY_LAYOUT.footerName.y+3, 12, 0xcbb69b);
            const detail = deviceDescription(item) ?? originalRangedDescription(item) ?? lightDescription(item) ?? (item.type !== ItemType.Consumable && !item.equipmentKnown
                ? item.type === ItemType.Weapon && item.damage ? `Base damage: ${item.damage.count}d${item.damage.sides} | Magic unknown`
                    : item.type === ItemType.Armor && !isJewellerySlot(item.equipmentSlot) ? `Base AC: ${item.originalBaseDefense} | Magic unknown`
                    : "Unknown enchantments"
                : item.type === ItemType.Weapon && item.damage ? `Damage: ${item.damage.count}d${item.damage.sides}${item.equipmentKnown && item.damage.bonus ? `${item.damage.bonus>0?"+":""}${item.damage.bonus}` : ""}`
                : isJewellerySlot(item.equipmentSlot) ? `AC ${item.defense} | Hit ${item.toHit} | Damage ${item.additionalDamage}`
                : item.type === ItemType.Armor ? `Defense: ${item.defense}`
                : this.consumableDescription(item));
            const known = !this.itemKnowledge || this.itemKnowledge.isKnown(item);
            if (item.type === ItemType.Consumable) {
                // Keep the price independent of description length and never leak mystery values.
                this.invText(detail, 36, INVENTORY_LAYOUT.footerDetail.y, INVENTORY_LAYOUT.footerDetail.size, 0xcbb69b);
                if (known) this.invText(`Value: ${item.value} gold`, 36, INVENTORY_LAYOUT.footerSpeed.y, INVENTORY_LAYOUT.footerSpeed.size, 0xcbb69b);
            } else {
                const valueDetail = known ? `    •    Value: ${item.value} gold` : "";
                this.invText(`${detail}${valueDetail}`.slice(0, 55), 36, INVENTORY_LAYOUT.footerDetail.y, INVENTORY_LAYOUT.footerDetail.size, 0xcbb69b);
            }
            if (!this.selectedEquipment && item.type !== ItemType.Consumable) {
                const worn = item.type === ItemType.Weapon ? equippedWeapon
                    : EQUIPPABLE_ARMOR_SLOTS.includes(item.equipmentSlot as ArmorSlot)
                        ? armorSlots[item.equipmentSlot as ArmorSlot] : undefined;
                // Match shop comparison wording and keep it on the detail row,
                // in the free space before the action buttons.
                const comparison = this.compareItem(item, worn);
                if (comparison) {
                    const match = comparison.match(/([+-]?\d+(?:\.\d+)?)\s*(avg damage|defence)$/);
                    if (match) {
                        const difference = Number(match[1]);
                        const label = `${difference > 0 ? "+" : ""}${difference} ${item.type === ItemType.Weapon ? "DMG" : "DEF"}`;
                        this.invText(label, 386, INVENTORY_LAYOUT.footerDetail.y, INVENTORY_LAYOUT.footerDetail.size,
                            difference > 0 ? 0x9de1a3 : difference < 0 ? 0xf18b83 : 0xcbb69b);
                    }
                }
            }
            if (item.type === ItemType.Weapon && item.equipmentKnown && !this.comparisonPlayer?.wornEquipment?.().some(i => !i.equipmentKnown)) {
                // Attack frequency belongs in selected item details, never on item cards.
                const strength = this.comparisonPlayer?.strengthIndex;
                const dexterity = this.comparisonPlayer?.dexterityIndex;
                const blows = warriorBlowsPerRound(item, strength, dexterity);
                const interval = warriorAttackIntervalMs(item, 110, strength, dexterity);
                this.invText(`Attack speed: ${blows} ${blows === 1 ? "blow" : "blows"}/round (${Math.round(interval)} ms)`,
                    36, INVENTORY_LAYOUT.footerSpeed.y, INVENTORY_LAYOUT.footerSpeed.size, 0xcbb69b);
            }
            if (item.type === ItemType.Armor && !lightKind(item) && !isJewellerySlot(item.equipmentSlot) && item.originalKindId !== undefined && item.equipmentKnown) {
                const bonus = item.defense - item.originalBaseDefense;
                this.invText(`Base AC: ${item.originalBaseDefense} | Enchantment: ${bonus >= 0 ? "+" : ""}${bonus}${item.originalEgoId!==undefined&&(item.toHit||item.additionalDamage)?` | Hit ${item.toHit} / Dmg ${item.additionalDamage}`:""}`,
                    36, INVENTORY_LAYOUT.footerSpeed.y, INVENTORY_LAYOUT.footerSpeed.size, 0xcbb69b);
            }
            if (item.type !== ItemType.Consumable && item.equipmentKnown) {
                const properties=equipmentPropertyLabels(item.equipmentProperties).join(", ");
                if(properties)this.invText(properties.length>75?properties.slice(0,72)+"...":properties,36,498,10,0x9de1a3);
            }
            if (this.selectedEquipment) {
                const slot = this.selectedEquipment;
                this.invButton(this.identifyingTarget ? "IDENTIFY" : "UNEQUIP", 515, 448, 110, 44, () => this.onEquipmentUnequip?.(slot), !this.identifyingTarget || (!this.rechargingTarget && !item.equipmentKnown), true);
                if(this.identifyingTarget) this.invButton("CANCEL", 641, 448, 112, 44, () => this.onInventoryAction?.("Escape"));
                else if(item.equipmentKnown){
                    const activation=originalArtifactActivation(item.originalArtifactId);
                    if(activation){
                        this.invText(activation.label,515,493,10,0xe0c392);
                        if(item.activationTimeout)this.invText(`Charging: ${item.activationTimeout} turns`,641,458,12,0xe0c392);
                        else this.invButton("ACTIVATE",641,448,112,44,()=>this.onArtifactActivate?.(item),true,true);
                    }
                }
            } else {
                const eligibleTarget = !this.identifyingTarget || (this.rechargingTarget ? item.type===ItemType.Device : Boolean(this.itemKnowledge && !this.itemKnowledge.isKnown(item)));
                this.invButton(this.rechargingTarget ? "RECHARGE" : this.identifyingTarget ? "IDENTIFY" : item.type===ItemType.Device ? "ZAP" : item.type === ItemType.Consumable ? (item.originalKindId===OIL_KIND_ID?"REFUEL":"USE") : "EQUIP", 515, 448, 110, 44,
                    () => { this.cancelDropMode(); this.onInventoryAction?.(String(this.selectedInventoryIndex % 9 + 1)); },
                    this.identifyingTarget ? eligibleTarget : (item.type===ItemType.Device ? isOriginalDeviceUsable(item.originalKindId) : item.type !== ItemType.Consumable || item.effect !== undefined), true);
                if (!this.identifyingTarget && lightKind(item)?.id === 346 && lightKind(armorSlots[EquipmentSlot.Light])?.id === 346) {
                    this.invButton("REFUEL", 515, 492, 110, 18, () => this.onRefuelItem?.(item));
                }
                if (this.identifyingTarget) {
                    this.invButton("CANCEL", 641, 448, 112, 44, () => this.onInventoryAction?.("Escape"));
                } else {
                    this.invButton("DROP", 641, 448, 112, 44, () => {
                        this.onRequestDrop?.(item);
                    });
                }
            }
        } else this.invText("Your backpack is empty", 36, 457, 19, 0xd9b98a);
    }

    public setGold(gold: number): void {
        this.playerBar.setGold(gold);
    }

    private renderCharacterTab(): void {
        const player = this.comparisonPlayer;
        if (!player) {
            this.invText("Character statistics unavailable", 35, 100);
            return;
        }
        const summary = characterSummary(player);
        const unknownGear=player.wornEquipment().some(i=>!i.equipmentKnown);
        const gold = 0xffd58a, light = 0xf1d4a0, muted = 0xcbb69b, red = 0xf18b83;
        this.invText("HUMAN WARRIOR", 34, 95, 20, gold);
        this.invText(`Level ${player.level}  •  ${depthLabel(this.characterDepth)}`, 34, 124, 14, muted);
        this.invText("ATTRIBUTES", 34, 158, 16, gold);
        this.invText("Current", 239, 160, 12, muted, true);
        this.invText("Max", 311, 160, 12, muted, true);
        summary.attributes.forEach((stat, index) => {
            const y = 190 + index * 31;
            this.inventoryWindow.addChild(new Graphics().roundRect(29, y - 4, 312, 28, 3).fill(index % 2 ? 0x29221d : 0x342820));
            this.invText(stat.key.toUpperCase(), 37, y, 15, light);
            this.invText(stat.name, 84, y, 15, muted);
            this.invText(unknownGear?"?":formatCharacterStat(stat.current), 239, y, 16, stat.drained ? red : light, true);
            this.invText(unknownGear?"?":formatCharacterStat(stat.maximum), 311, y, 16, light, true);
        });
        this.invText("Red = drained attribute", 34, 389, 13, red);
        const burden = summary.encumbrance;
        this.invText("COMBAT STATISTICS", 379, 95, 17, gold);
        const signed = (n: number) => `${n >= 0 ? "+" : ""}${n}`;
        const unknownWeapon=player.equippedWeapon?.equipmentKnown===false;
        const unknownArmour=Object.values(player.equippedArmorSlots).some(i=>i?.equipmentKnown===false);
        const stats: [string, string, number?][] = [
            ["Avg. damage / hit*", unknownGear?"?":summary.averageDamage.toFixed(1)],
            ["Attacks / sec*", unknownGear?"?":summary.attacksPerSecond.toFixed(2)],
            ["Melee to-hit bonus", unknownWeapon||unknownArmour?"?":signed(summary.meleeToHit), summary.temporaryToHit],
            ["Armour class", unknownGear?"?":String(summary.armorClass), summary.temporaryArmor],
            ["Maximum HP", String(summary.maxHealth), summary.temporaryMaxHealth],
            ["Hit chance (AC 10)*", unknownWeapon||unknownArmour?"?":`${(summary.hitChance * 100).toFixed(1)}%`],
            ["Movement actions / sec*", summary.movementRate.toFixed(2)],
            ["Saving throw", `${summary.savingThrow}%`]
        ];
        stats.forEach(([label, value, temporary = 0], index) => {
            const x = 378 + (index % 2) * 194;
            const y = 123 + Math.floor(index / 2) * 44;
            this.inventoryWindow.addChild(new Graphics().roundRect(x, y, 186, 40, 4).fill(0x243037));
            this.invText(label, x + 8, y + 3, 12, muted);
            this.invText(value, x + 8, y + 18, 16, light);
            if (temporary !== 0) {
                this.invText(`(${signed(temporary)})`, x + 145, y + 18, 15, temporary > 0 ? 0x9de1a3 : red, true);
            }
        });
        this.invText("ACTIVE EFFECTS", 379, 299, 15, gold);
        if (!summary.effects.length) this.invText("No temporary effects", 379, 323, 14, muted);
        summary.effects.forEach((effect, index) => {
            this.invText(effect.label, 379 + (index % 2) * 194, 321 + Math.floor(index / 2) * 18,
                13, effect.harmful ? red : 0x9de1a3);
        });
        const properties=summary.equipmentEffects;
        const propertyLine=properties.join(", ");
        this.invText(properties.length ? `Gear: ${propertyLine.length>85?propertyLine.slice(0,82)+"…":propertyLine}` : "Gear: no known magical properties",34,410,12,muted);
        this.invText(`Health: ${player.health} / ${player.maxHealth}     XP: ${player.experience} / ${player.experienceToNextLevel}     Gold: ${player.gold}`, 34, 441, 16, light);
        this.invText("* Base damage excludes criticals and brands/slays; hit chance uses AC 10.", 34, 470, 13, muted);
        this.invText(`Weight ${(burden.weight/10).toFixed(1)} lb · Slow at ${(burden.firstPenaltyWeight/10).toFixed(1)} lb · Speed ${burden.speed-110 >= 0 ? "+" : ""}${burden.speed-110} · Weight penalty ${burden.penalty}`, 34, 487, 13, burden.penalty ? red : muted);
    }

    public get isShopOpen(): boolean {
        return this.shopWindow.visible;
    }

    public resizeShop(screenWidth: number, screenHeight: number): void {
        this.shopScreenWidth = screenWidth;
        this.shopScreenHeight = screenHeight;
        this.resizePlayerBar();
        if (this.isInventoryOpen) this.updateInventory(this.lastInventoryItems, this.lastInventoryWeapon, this.lastInventoryArmor, this.lastArmorSlots);
        if (this.shopWindow.visible && this.currentShop) {
            this.updateShop(this.currentShop, this.currentGold, this.currentItems, this.currentMode,
                this.currentWeapon, this.currentArmor, this.currentArmorSlots);
        }
    }

    private currentShop: Shop | null = null;
    private currentGold = 0;
    private currentItems: Item[] = [];
    private currentMode: "buy" | "sell" = "buy";
    private currentWeapon?: Item;
    private currentArmor?: Item;
    private currentArmorSlots: Partial<Record<ArmorSlot, Item>> = {};
    private shopNotice = "";
    private shopNoticeError = false;

    public setShopNotice(message: string, isError = false): void {
        this.shopNotice = message;
        this.shopNoticeError = isError;
    }


    public showShop(shop: Shop, gold: number, playerItems: Item[], mode: "buy" | "sell", equippedWeapon?: Item, equippedArmor?: Item, armorSlots: Partial<Record<ArmorSlot, Item>> = {}): void {
        this.inventoryText.visible = false;
        this.shopWindow.visible = true;
        this.refreshInventoryButton();
        this.shopPage = 0;
        this.shopNotice = "";
        this.selectedShopIndex = 0;
        this.updateShop(shop, gold, playerItems, mode, equippedWeapon, equippedArmor, armorSlots);
    }

    public changeShopPage(change: number, shop: Shop, gold: number, playerItems: Item[], mode: "buy" | "sell", equippedWeapon?: Item, equippedArmor?: Item, armorSlots: Partial<Record<ArmorSlot, Item>> = {}): void {
        const items = mode === "buy" ? shopListings(shop.inventory,shop.usesOriginalPricing) : shopListings(playerItems.filter(item => shop.accepts(item)),shop.usesOriginalPricing);
        this.shopPage = Math.max(0, Math.min(Math.max(0, Math.ceil(items.length / 5) - 1), this.shopPage + change));
        this.selectedShopIndex = this.shopPage * 5;
        this.updateShop(shop, gold, playerItems, mode, equippedWeapon, equippedArmor, armorSlots);
    }

    public resetShopSelection(): void { this.selectedShopIndex = 0; }

    public get selectedShopItemIndex(): number { return this.selectedShopIndex; }

    public selectShopItem(index: number): void {
        this.selectedShopIndex = index;
        if (this.currentShop) this.updateShop(this.currentShop, this.currentGold, this.currentItems, this.currentMode, this.currentWeapon, this.currentArmor, this.currentArmorSlots);
    }

    public updateShop(shop: Shop, gold: number, playerItems: Item[], mode: "buy" | "sell", equippedWeapon?: Item, equippedArmor?: Item, armorSlots: Partial<Record<ArmorSlot, Item>> = {}): void {
        const shopArtNames: Record<string, string> = {
    "General Store": "general-store",
    "GeneralStore": "general-store",
    "Weaponsmith": "weaponsmith",
    "Armoury": "armoury",
    "Alchemist": "alchemist"
};
const artName = shopArtNames[shop.name] ?? shop.name.toLowerCase().replace(/\s+/g, "-");
        const artPath = `/assets/shops/${artName}.png`;
        if (this.shopArtwork) this.shopArtwork.visible = false;
        const cached = this.shopArtCache.get(artPath);
        if (cached) {
            this.setShopArtwork(cached);
        } else {
            void Assets.load<Texture>(artPath).then(texture => {
                this.shopArtCache.set(artPath, texture);
                if (this.shopWindow.visible && this.currentShop?.name === shop.name) {
                    this.setShopArtwork(texture);
                }
            }).catch(error => console.warn("[UTUMNO][WARN][SHOP_ARTWORK] Unavailable:", artPath, error));
        }
        this.currentShop = shop;
        this.currentGold = gold;
        this.currentItems = playerItems;
        this.currentMode = mode;
        this.currentWeapon = equippedWeapon;
        this.currentArmor = equippedArmor;
        this.currentArmorSlots = armorSlots;
        const items = mode === "buy" ? shopListings(shop.inventory,shop.usesOriginalPricing) : shopListings(playerItems.filter(item => shop.accepts(item)),shop.usesOriginalPricing);
        const pages = Math.max(1, Math.ceil(items.length / 5));
        this.shopPage = Math.min(this.shopPage, pages - 1);
        const pageItems = items.slice(this.shopPage * 5, this.shopPage * 5 + 5).map(entry => "item" in entry ? entry.item : entry);
        if (this.selectedShopIndex >= items.length || this.selectedShopIndex < this.shopPage * 5 || this.selectedShopIndex >= (this.shopPage + 1) * 5) {
            this.selectedShopIndex = this.shopPage * 5;
        }
        const w = 780, h = 670;
        const scale = Math.min(1, (this.shopScreenWidth - 20) / w, (this.shopScreenHeight - 20) / h);
        this.shopWindow.position.set((this.shopScreenWidth - w * scale) / 2, (this.shopScreenHeight - h * scale) / 2);
        this.shopWindow.scale.set(scale);
        const retainedChildren = this.shopArtwork ? 3 : 2;
        if (this.shopWindow.children.length > retainedChildren) {
            this.shopWindow.removeChildren(retainedChildren).forEach(child => child.destroy({ children: true }));
        }
        this.shopBackdrop.clear().rect(-2000, -2000, 5000, 5000).fill({ color: 0x000000, alpha: 0.62 });
        this.shopPanel.clear()
            .roundRect(0, 0, w, h, 9).fill(0x352115)
            .roundRect(7, 7, w - 14, h - 14, 5).fill(0x9b6634)
            .roundRect(15, 15, w - 30, h - 30, 3).fill(0x1c1512)
            .roundRect(22, 22, w - 44, 256, 4).fill(0x4d2d19)
            .roundRect(22, 252, w - 44, 26, 0).fill(0x3a231a)
            .rect(22, 251, w - 44, 2).fill(0x8b5b31)
            .roundRect(22, 278, w - 44, 360, 4).fill(0x241b18)
            .roundRect(22, 642, w - 44, 14, 3).fill(0x382519);
        // The illustrated header is a real asset; inventory and controls remain live PixiJS elements.
        this.button("BUY", 42, 288, 102, 31, mode === "buy", () => this.onShopAction?.("b"));
        this.button("SELL", 151, 288, 102, 31, mode === "sell", () => this.onShopAction?.("s"));
        if(shop.ownerName)this.drawLabel(shop.ownerName,390,256,14,0xffe6bf,true);
        this.drawLabel(`GOLD  ${gold}`, 675, 295, 18, 0xffd55c, true);
        // Shop UI v3: tall cards with large item artwork, readable stats, and no detail panel.
        const cols = 5, tileW = 133, tileH = 226, gap = 8;
        pageItems.forEach((item, i) => {
            const x = 43 + (i % cols) * (tileW + gap);
            const y = 320;
            const equipped = mode === "sell" && (item === equippedWeapon || item === equippedArmor || Object.values(armorSlots).includes(item));
            const g = new Graphics().roundRect(0, 0, tileW, tileH, 5).fill(0x382c26)
                .roundRect(2, 2, tileW - 4, tileH - 4, 4).fill(0x111d23)
                .roundRect(4, 4, tileW - 8, tileH - 8, 3).stroke({ color: equipped ? 0x8d4d4d : 0x977042, width: 1 });
            g.position.set(x, y);
            g.eventMode = "static";
            g.cursor = "pointer";
            g.on("pointertap", () => this.onShopAction?.(`select:${this.shopPage * 5 + i}`));
            if (this.selectedShopIndex === this.shopPage * 5 + i) {
                g.roundRect(3, 3, tileW - 6, tileH - 6, 4).stroke({ color: 0xffdc7a, width: 3 });
            }
            this.shopWindow.addChild(g);
            const iconTexture = this.iconTextureFor(item);
            if (iconTexture) {
                const iconSprite = new Sprite(iconTexture);
                iconSprite.anchor.set(0.5);
                iconSprite.position.set(Math.round(x + tileW / 2), y + 72);
                const iconSize = 118;
                iconSprite.scale.set(Math.min(iconSize / iconTexture.width, iconSize / iconTexture.height));
                iconSprite.eventMode = "none";
                this.shopWindow.addChild(iconSprite);
            } else {
                const fallback = lightKind(item)?"♨":item.originalKindId===OIL_KIND_ID?"◆":isJewellerySlot(item.equipmentSlot)?(isRingSlot(item.equipmentSlot)?"◉":"◇"):item.type === ItemType.Weapon ? "⚔" : item.type === ItemType.Armor ? "▣"
                    : item.effect === ConsumableEffect.Heal ? "♥" : "✦";
                this.drawLabel(fallback, x + tileW / 2, y + 42, 48, 0xf5c776, true);
            }
            // Reserve two lines for longer names; fixed positions prevent border overlap.
            const words = this.displayItemName(item, mode === "buy").split(" ");
            const nameLines: string[] = [];
            for (const word of words) {
                const last = nameLines.length - 1;
                if (last >= 0 && (nameLines[last] + " " + word).length <= 15) {
                    nameLines[last] += " " + word;
                } else {
                    nameLines.push(word);
                }
            }
            const visibleName = nameLines.length > 2
                ? [nameLines[0], nameLines.slice(1).join(" ").slice(0, 15) + "…"]
                : nameLines;
            this.drawLabel(visibleName.join("\n"), x + tileW / 2, y + 125, 15, 0xffe6bf, true);
            const stat = item.type===ItemType.Device ? (!item.equipmentKnown ? "UNKNOWN" : deviceDescription(item)?.replace(/^Charging: (\d+) turns$/, "$1 turns left") ?? "DEVICE") : mode === "sell" && this.itemKnowledge && !this.itemKnowledge.isKnown(item) ? "UNKNOWN"
                : lightKind(item) ? (isPermanentLight(item)?"PERMANENT LIGHT":`FUEL ${item.fuel??0}`) : item.originalKindId===OIL_KIND_ID?"LANTERN FUEL" : isJewellerySlot(item.equipmentSlot) ? "JEWELLERY" : item.type === ItemType.Armor ? `DEF ${item.defense}`
                : item.type === ItemType.Weapon && item.damage
                    ? `DMG ${item.damage.count}d${item.damage.sides}${item.equipmentKnown && item.damage.bonus ? `${item.damage.bonus>0?"+":""}${item.damage.bonus}` : ""}`
                    : item.effect === ConsumableEffect.Heal ? `HEAL ${item.strength}` : "CONSUMABLE";
            // Every equipment card shows its comparison without requiring selection.
            // Compare armour against its own slot, never against an unrelated piece.
            const worn = item.type === ItemType.Weapon ? equippedWeapon
                : item.type === ItemType.Armor ? armorSlots[(item.equipmentSlot ?? EquipmentSlot.Chest) as ArmorSlot] ?? (item.equipmentSlot === EquipmentSlot.Chest ? equippedArmor : undefined) : undefined;
            const comparison = item.type === ItemType.Armor || item.type === ItemType.Weapon
                ? this.compareItem(item, worn) : null;
            const match = comparison?.match(/([+-]?\d+(?:\.\d+)?)\s*(defence|avg damage)$/);
            const delta = match ? Number(match[1]) : null;
            this.drawLabel(stat, x + tileW / 2, y + (delta === null ? 175 : 160), 15, 0xe1d4bf, true);
            if (delta !== null) {
                const value = Number(delta.toFixed(2));
                const sign = value > 0 ? "+" : "";
                this.drawLabel(`${sign}${value} ${item.type === ItemType.Weapon ? "DMG" : "DEF"}`,
                    x + tileW / 2, y + 182, 14, value > 0 ? 0x9de1a3 : value < 0 ? 0xff9e91 : 0xe1d4bf, true);
            }
            const listing = items[this.shopPage * 5 + i];
            if (listing && listing.quantity > 1) this.drawLabel(`×${listing.quantity}`, x + tileW - 20, y + 12, 16, 0xffd55c, true);
            const offer = mode === "sell" ? shop.sellPrice(item, this.itemKnowledge) : shop.buyPrice(item);
            this.drawLabel(equipped ? "EQUIPPED" : mode === "sell" && offer <= 0 ? "NO OFFER" : `${offer} gold`,
                x + tileW / 2, y + 202, 16, equipped || (mode === "sell" && offer <= 0) ? 0xf08e80 : 0xffd35c, true);
        });
        if (!pageItems.length) this.drawLabel("No items available", 390, 420, 20, 0xd5bea4, true);
        this.button(mode === "buy" ? "BUY" : "SELL", 300, 552, 180, 43, false,
            () => this.onShopAction?.("purchase"));
        // Reserved feedback line between the transaction button and pagination.
        if (this.shopNotice) this.drawLabel(this.shopNotice, 390, 603, 13,
            this.shopNoticeError ? 0xff9e91 : 0x9de1a3, true);
        this.drawLabel(`Page ${this.shopPage + 1} / ${pages}`, 390, 632, 16, 0xf0d3a5, true);
        if (this.shopPage > 0) this.button("◀", 264, 628, 45, 30, false, () => this.onShopAction?.("["));
        if (this.shopPage < pages - 1) this.button("▶", 471, 628, 45, 30, false, () => this.onShopAction?.("]"));
        // Single close button anchored to the top-right wooden frame; old embedded icon removed from assets.
        this.button("×", 723, 27, 34, 32, false, () => this.onShopAction?.("Escape"));
        // Mouse wheel scrolls the horizontal inventory, not the dungeon.
        this.shopWindow.eventMode = "static";
    }

    private setShopArtwork(texture: Texture): void {
        if (this.shopArtwork) this.shopArtwork.visible = true;
        if (!this.shopArtwork) {
            this.shopArtwork = new Sprite(texture);
            this.shopArtwork.position.set(22, 22);
            this.shopArtwork.width = 736;
            this.shopArtwork.height = 230;
            this.shopWindow.addChildAt(this.shopArtwork, 2);
        } else {
            this.shopArtwork.texture = texture;
        }
    }

    private drawLabel(value: string, x: number, y: number, fontSize: number, fill: number, centered = false): void {
        const label = new Text({ text: value, resolution: 3, style: { fontSize, fill, fontFamily: "Georgia, serif", align: centered ? "center" : "left" } });
        if (centered) label.anchor.set(0.5, 0);
        label.position.set(x, y);
        label.eventMode = "none";
        this.shopWindow.addChild(label);
    }

    private button(value: string, x: number, y: number, width: number, height: number, active: boolean, action: () => void): void {
        const button = new Graphics().roundRect(0, 0, width, height, 4)
            .fill(active ? 0x744c98 : 0x543824)
            .roundRect(1, 1, width - 2, height - 2, 4)
            .stroke({ color: active ? 0xe7bdff : 0xb68a52, width: 1 });
        button.position.set(x, y);
        button.eventMode = "static";
        button.cursor = "pointer";
        button.on("pointertap", action);
        this.shopWindow.addChild(button);
        const text = new Text({ text: value, style: { fontSize: 17, fill: 0xffe7c4, fontFamily: "Georgia, serif" } });
        text.anchor.set(0.5, 0.5);
        text.position.set(x + width / 2, y + height / 2);
        text.eventMode = "none";
        this.shopWindow.addChild(text);
    }

    public hideShop(): void {
        this.shopWindow.visible = false;
        this.shopPage = 0;
        this.refreshInventoryButton();
        this.shopNotice = "";
    }

    public get isDroppingItem(): boolean {
        return this.droppingItem;
    }

    public toggleDropMode(): void {
        if (!this.isInventoryOpen || this.isCharacterTabActive) return;
        this.droppingItem = !this.droppingItem;
    }

    public cancelDropMode(): void {
        this.droppingItem = false;
        this.dropSelection = undefined;
    }

    public chooseDropQuantity(item: Item, confirm: (quantity: number) => void): void {
        if (!this.isInventoryOpen || this.isCharacterTabActive || this.identifyingTarget || !this.lastInventoryItems.includes(item)) return;
        this.cancelDropMode();
        if (item.quantity === 1) { confirm(1); return; }
        this.dropSelection = {item, quantity: 1, confirm};
        this.updateInventory(this.lastInventoryItems, this.lastInventoryWeapon, this.lastInventoryArmor, this.lastArmorSlots);
    }

    /** Modal keyboard handling takes precedence over ordinary inventory actions. */
    public handleDropQuantityKey(key: string): boolean {
        const selection = this.dropSelection;
        if (!this.isInventoryOpen || !selection) return false;
        if (key === "Escape" || key.toLowerCase() === "i") this.cancelDropMode();
        else if (key === "Enter") {
            this.cancelDropMode();
            selection.confirm(selection.quantity);
        } else if (key === "+" || key === "=" || key === "ArrowRight" || key === "ArrowUp")
            selection.quantity = Math.min(selection.item.quantity, selection.quantity + 1);
        else if (key === "-" || key === "ArrowLeft" || key === "ArrowDown")
            selection.quantity = Math.max(1, selection.quantity - 1);
        else if (key.toLowerCase() === "a") selection.quantity = selection.item.quantity;
        else if (key === "1") selection.quantity = 1;
        else return true;
        this.updateInventory(this.lastInventoryItems, this.lastInventoryWeapon, this.lastInventoryArmor, this.lastArmorSlots);
        return true;
    }

    public showLootNotification(gold: number, items: Item[]): void {
        const lines: string[] = [];
        if (gold > 0) {
            lines.push(`+${gold} Gold`);
        }
        for (const item of items) {
            lines.push(`+${item.quantity} ${this.displayItemName(item)}`);
        }
        if (lines.length === 0) return;
        this.lootNotificationText.text = `LOOT COLLECTED\n${lines.join("\n")}`;
        this.lootNotificationText.visible = true;
        this.lootNotificationRemaining = 3000;
    }

    public showItemNotice(message: string): void {
        this.lootNotificationText.text = message;
        this.lootNotificationText.visible = true;
        this.lootNotificationRemaining = 3200;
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
        this.lootNotificationText.position.set(screenWidth - 16, this.topBarHeight + 48);
    }

    public hideLootNotification(): void {
        this.lootNotificationText.visible = false;
        this.lootNotificationRemaining = 0;
    }
}



