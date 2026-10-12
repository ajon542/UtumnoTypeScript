
import { GroundItem } from "../entities/GroundItem";
import { Monster, MonsterType } from "../entities/Monster";
import { Player } from "../entities/Player";
import { GroundItemRendererManager } from "../rendering/GroundItemRendererManager";
import { LootSystem } from "./LootSystem";
import { Item, ItemType } from "../items/Item";
import { LootDrop } from "../items/LootDrop";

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

        console.log(
            `[BALANCE][LOOT][DROP] ${MonsterType[monster.type]} | Gold ${loot.gold} | Items ${loot.items.map(item => item.name).join(", ") || "none"}`
        );
    }

    public pickup(player: Player, depth: number): LootDrop | null {
        const bags = this.groundItems.filter(
            item => item.x === player.x && item.y === player.y
        );

        if (bags.length === 0) return null;

        const collected: LootDrop = {
            gold: 0,
            items: []
        };

        for (const groundItem of bags) {
            player.addGold(groundItem.loot.gold);
            collected.gold += groundItem.loot.gold;

            for (const item of groundItem.loot.items) {
                player.addItem(item);
                collected.items.push(item);
            }

            this.groundItems = this.groundItems.filter(
                item => item !== groundItem
            );

            this.renderers.remove(groundItem);
        }

        return collected;
    }

    public dropItem(player: Player, item: Item): boolean {
        if (!player.inventory.includes(item)) return false;

        if (player.equippedWeapon === item || player.equippedArmor === item) {
            return false;
        }

        const droppedItem = item.type === ItemType.Consumable
            ? new Item(item.name, item.type, {
                effect: item.effect,
                baseValue: item.baseValue,
                damage: item.damage,
                defense: item.defense,
                strength: item.strength
            })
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
