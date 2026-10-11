import { GroundItem } from "../entities/GroundItem";
import { Monster, MonsterType } from "../entities/Monster";
import { Player } from "../entities/Player";
import { GroundItemRendererManager } from "../rendering/GroundItemRendererManager";
import { LootSystem } from "./LootSystem";
import { Item, ItemType } from "../items/Item";

export class GroundItemSystem {
    private readonly lootSystem = new LootSystem();
    private groundItems: GroundItem[] = [];

    constructor(private readonly renderers: GroundItemRendererManager) {}

    public clear(): void {
        this.groundItems = [];
        this.renderers.clear();
    }

    public drop(monster: Monster, depth: number): void {
        const loot = this.lootSystem.generateLoot(depth, monster.type);
        const groundItem = new GroundItem(monster.x, monster.y, loot);
        if (groundItem.isEmpty) return;
        this.groundItems.push(groundItem);
        this.renderers.add(groundItem);
        console.log(`[BALANCE][LOOT][DROP] ${MonsterType[monster.type]} | Gold ${loot.gold} | Items ${loot.items.map(item => item.name).join(", ") || "none"}`);
    }

    public pickup(player: Player, depth: number): boolean {
        // Multiple monsters may leave loot on the same tile.
        const bags = this.groundItems.filter(item => item.x === player.x && item.y === player.y);
        for (const groundItem of bags) {
            const attackBefore = player.attackPower;
            const defenseBefore = player.defensePower;
            player.addGold(groundItem.loot.gold);
            for (const item of groundItem.loot.items) player.addItem(item);
            console.log(`[BALANCE][LOOT][PICKUP] Depth ${depth} | Gold ${groundItem.loot.gold} | Items ${groundItem.loot.items.map(item => item.name).join(", ") || "none"} | ATK ${attackBefore} -> ${player.attackPower} | DEF ${defenseBefore} -> ${player.defensePower}`);
            this.groundItems = this.groundItems.filter(item => item !== groundItem);
            this.renderers.remove(groundItem);
        }
        return bags.length > 0;
    }

    public dropItem(player: Player, item: Item): boolean {
        if (!player.inventory.includes(item)) return false;
        if (player.equippedWeapon === item || player.equippedArmor === item) return false;

        const droppedItem = item.type === ItemType.Consumable
            ? new Item(item.name, item.type, item.rarity, item.power, item.effect, item.baseValue)
            : item;

        if (!player.removeItem(item)) return false;

        const groundItem = new GroundItem(player.x, player.y, {
            gold: 0,
            items: [droppedItem]
        });

        this.groundItems.push(groundItem);
        this.renderers.add(groundItem);

        return true;
    }
}
