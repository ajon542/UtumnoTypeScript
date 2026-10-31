import { ROOM_CHEST_SPAWN_CHANCE } from "../core/GameConfig";
import { DungeonLevel } from "../dungeon/DungeonLevel";
import { RoomType } from "../dungeon/Room";
import { canWalkAt } from "./StairCollision";
import { TileType } from "../dungeon/Tile";
import { Monster } from "../entities/Monster";
import { Player } from "../entities/Player";
import { TreasureChest } from "../entities/TreasureChest";
import { TreasureChestRendererManager } from "../rendering/TreasureChestRendererManager";
import { LootDrop } from "../items/LootDrop";
import {
    CHEST_MIN_GOLD,
    CHEST_MAX_GOLD,
    CHEST_GOLD_PER_DEPTH,
    CHEST_EQUIPMENT_CHANCE
} from "../core/GameConfig";
import { LootSystem } from "./LootSystem";

export class TreasureChestSystem {
    private chests: TreasureChest[] = [];
    private readonly lootSystem = new LootSystem();

    constructor(private readonly renderers: TreasureChestRendererManager) {}

    public clear(): void {
        this.chests = [];
        this.renderers.clear();
    }

    public spawn(level: DungeonLevel, player: Player, monsters: Monster[]): void {
        if (level.depth === 0) return;

        for (const room of level.rooms) {
            const chance = room.type === RoomType.TreasureChamber ? 1
                : room.type === RoomType.MonsterDen ? 0.05
                : room.type === RoomType.Guardroom ? 0.15
                : ROOM_CHEST_SPAWN_CHANCE;
            if (Math.random() >= chance) continue;

            const positions: { x: number; y: number }[] = [];

            for (let y = room.y; y < room.y + room.height; y++) {
                for (let x = room.x; x < room.x + room.width; x++) {
                    if (level.getTile(x, y)?.type !== TileType.Floor || !canWalkAt(level, x, y)) continue;
                    if (player.x === x && player.y === y) continue;
                    if (monsters.some(monster => monster.x === x && monster.y === y)) continue;
                    if (this.chests.some(chest => chest.x === x && chest.y === y)) continue;
                    positions.push({ x, y });
                }
            }

            if (positions.length === 0) continue;

            const position = positions[Math.floor(Math.random() * positions.length)];
            const chest = new TreasureChest(position.x, position.y);

            this.chests.push(chest);
            this.renderers.add(chest, level);
        }
    }

    public open(chest: TreasureChest, player: Player, depth: number): LootDrop {
        const minGold = CHEST_MIN_GOLD + depth * CHEST_GOLD_PER_DEPTH;
        const maxGold = CHEST_MAX_GOLD + depth * CHEST_GOLD_PER_DEPTH;
        const gold = minGold + Math.floor(Math.random() * (maxGold - minGold + 1));
        const items = [];

        player.addGold(gold);

        if (Math.random() < CHEST_EQUIPMENT_CHANCE) {
            const item = this.lootSystem.generateItem(depth);
            player.addItem(item);
            items.push(item);
        }

        this.chests = this.chests.filter(existing => existing !== chest);
        this.renderers.remove(chest);

        return { gold, items };
    }

    public getChestAt(x: number, y: number): TreasureChest | undefined {
        return this.chests.find(chest => chest.x === x && chest.y === y);
    }

    public updateVisibility(level: DungeonLevel): void {
        this.renderers.updateVisibility(level);
    }
}